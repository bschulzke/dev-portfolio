// B-Bot's two endpoints. Order of checks on /api/chat, cheapest first:
// configuration, session token, rate limit, request caps, then the ledger
// (daily budget and turns). Only a reserved request reaches Anthropic.

import { json, readBody } from '../http.ts'
import { securityHeaders } from '../security-headers.ts'
import { MAX_BODY_BYTES, MESSAGES, SESSION_TTL_SECONDS } from './config.ts'
import { knowledgeDocument, SYSTEM_INSTRUCTIONS } from './knowledge.ts'
import type { Outcome, ReserveResult, SettleInput } from './ledger-core.ts'
import { isMockMode, mockClient } from './mock.ts'
import type { ModelClient, ReplyStream } from './model.ts'
import {
  costNano,
  inputTokenUpperBound,
  parseChatBody,
  worstCaseNano,
  type Usage,
} from './request.ts'
import { issueSession, verifySession } from './session.ts'

/** The ledger as the Worker sees it: a Durable Object stub, or a fake in tests. */
export interface LedgerApi {
  reserve(input: {
    sessionId: string
    sessionExpiresMs: number
    estimateNano: number
  }): Promise<ReserveResult>
  settle(input: Omit<SettleInput, 'nowMs'>): Promise<void>
}

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>
}

export interface BBotEnv {
  CHAT_LIMITER: RateLimiter
  SESSION_LIMITER: RateLimiter
  ANTHROPIC_API_KEY?: string
  /** "true" turns on mock mode, on a loopback host only (worker/bbot/mock.ts). */
  BBOT_MOCK?: string
  TURNSTILE_SECRET_KEY?: string
  SESSION_SIGNING_KEY?: string
}

export interface BBotDeps {
  nowMs(): number
  ledger(): LedgerApi
  model(apiKey: string): ModelClient
  verifyTurnstile(secret: string, token: string): Promise<boolean>
}

const SYSTEM = { instructions: SYSTEM_INSTRUCTIONS, knowledge: knowledgeDocument() }
const ZERO_USAGE: Usage = { input_tokens: 0, output_tokens: 0 }

function error(code: keyof typeof MESSAGES | 'method', status: number): Response {
  const message = code === 'method' ? 'Method not allowed.' : MESSAGES[code]
  return json({ error: code, message }, status, code === 'method' ? { Allow: 'POST' } : {})
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export async function handleSession(
  request: Request,
  env: BBotEnv,
  deps: BBotDeps,
): Promise<Response> {
  if (request.method !== 'POST') return error('method', 405)
  if (!env.TURNSTILE_SECRET_KEY || !env.SESSION_SIGNING_KEY) return error('unavailable', 503)

  // The IP is a rate-limit key only: it is never stored or logged.
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  if (!(await env.SESSION_LIMITER.limit({ key: ip })).success) return error('rateLimited', 429)

  const text = await readBody(request, 4096)
  const body = text === undefined ? undefined : parseJson(text)
  const token = (body as { token?: unknown } | undefined)?.token
  if (typeof token !== 'string') return error('invalid', 400)
  if (!(await deps.verifyTurnstile(env.TURNSTILE_SECRET_KEY, token))) {
    return json(
      { error: 'turnstile', message: 'The human check didn’t pass. Reload and try again.' },
      403,
    )
  }

  const nowSeconds = Math.floor(deps.nowMs() / 1000)
  const { token: sessionToken, session } = await issueSession(
    env.SESSION_SIGNING_KEY,
    nowSeconds,
    SESSION_TTL_SECONDS,
  )
  return json({ token: sessionToken, expiresAt: session.exp }, 200)
}

function sse(data: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`)
}

export async function handleChat(
  request: Request,
  env: BBotEnv,
  ctx: { waitUntil(promise: Promise<unknown>): void },
  deps: BBotDeps,
): Promise<Response> {
  if (request.method !== 'POST') return error('method', 405)
  // Mock mode needs no API key: it never calls Anthropic.
  const mock = isMockMode(env, request)
  if ((!mock && !env.ANTHROPIC_API_KEY) || !env.SESSION_SIGNING_KEY) {
    return error('unavailable', 503)
  }

  const auth = request.headers.get('Authorization') ?? ''
  const session = auth.startsWith('Bearer ')
    ? await verifySession(env.SESSION_SIGNING_KEY, auth.slice(7), Math.floor(deps.nowMs() / 1000))
    : undefined
  if (!session) return error('session', 401)

  if (!(await env.CHAT_LIMITER.limit({ key: `session:${session.sid}` })).success) {
    return error('rateLimited', 429)
  }

  const text = await readBody(request, MAX_BODY_BYTES)
  const parsed = parseChatBody(text === undefined ? undefined : parseJson(text))
  if (!parsed.ok) return error('invalid', 400)
  const { messages } = parsed
  const question = messages[messages.length - 1]!.content

  const estimateNano = worstCaseNano(
    inputTokenUpperBound(SYSTEM.instructions + SYSTEM.knowledge, messages),
  )
  let reservation: ReserveResult
  let ledger: LedgerApi
  try {
    ledger = deps.ledger()
    reservation = await ledger.reserve({
      sessionId: session.sid,
      sessionExpiresMs: session.exp * 1000,
      estimateNano,
    })
  } catch (err) {
    // Fail closed: if the budget can't be checked, nothing is spent.
    console.error('B-Bot ledger unavailable', err)
    return error('unavailable', 503)
  }
  if (!reservation.ok) {
    return reservation.reason === 'budget' ? error('budget', 503) : error('turns', 429)
  }
  const { reservationId } = reservation

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  // A visitor who closes the tab mid-reply must not stop the accounting.
  const write = (data: unknown) => writer.write(sse(data)).catch(() => {})

  const run = async () => {
    let reply: ReplyStream | undefined
    let settle: Omit<SettleInput, 'nowMs'>
    try {
      const model = mock ? mockClient : deps.model(env.ANTHROPIC_API_KEY!)
      reply = model.stream(SYSTEM, messages)
      for await (const chunk of reply.text()) await write({ type: 'text', text: chunk })
      const { stopReason, usage } = await reply.final()
      // Mock replies get their own outcome, so the question log and digest
      // never count them as real answers.
      const outcome: Outcome = mock
        ? 'mock'
        : stopReason === 'refusal'
          ? 'refusal'
          : stopReason === 'max_tokens'
            ? 'truncated'
            : 'answered'
      if (outcome === 'refusal') await write({ type: 'error', message: MESSAGES.refusal })
      await write({ type: 'done', truncated: outcome === 'truncated' })
      settle = { reservationId, costNano: costNano(usage), usage, question, outcome }
    } catch (err) {
      console.error('B-Bot reply failed', err)
      await write({ type: 'error', message: MESSAGES.unavailable })
      // If the API started a message, the real cost is unknown: count the
      // whole reservation as spent.
      settle = {
        reservationId,
        costNano: reply?.started() ? estimateNano : 0,
        usage: ZERO_USAGE,
        question,
        outcome: 'error',
      }
    }
    try {
      await ledger.settle(settle)
    } catch (err) {
      // The reservation stays counted for the day: unknown spending is assumed spent.
      console.error('B-Bot settle failed', err)
    }
    await writer.close().catch(() => {})
  }
  ctx.waitUntil(run())

  return new Response(readable, {
    status: 200,
    headers: {
      ...securityHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
