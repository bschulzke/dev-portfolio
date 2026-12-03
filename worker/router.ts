// Request routing and the weekly digest, against small interfaces so tests
// can drive them without the Workers runtime. index.ts wires in the real
// bindings.

import { handleChat, handleSession, type BBotDeps, type BBotEnv } from './bbot/chat.ts'
import { buildDigest, DIGEST_DAYS } from './bbot/digest.ts'
import type { LoggedQuestion } from './bbot/ledger-core.ts'
import { json } from './http.ts'

const DAY_MS = 24 * 60 * 60 * 1000

export interface RouterEnv extends BBotEnv {
  ASSETS: { fetch(request: Request): Promise<Response> }
}

function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/')
}

export async function route(
  request: Request,
  env: RouterEnv,
  ctx: { waitUntil(promise: Promise<unknown>): void },
  deps: BBotDeps,
): Promise<Response> {
  const { pathname } = new URL(request.url)

  if (pathname === '/api/session') return handleSession(request, env, deps)
  if (pathname === '/api/chat') return handleChat(request, env, ctx, deps)
  if (isApiPath(pathname)) return json({ error: 'not_found' }, 404)

  // run_worker_first only routes /api/* here, so this is a safety net.
  return env.ASSETS.fetch(request)
}

export interface DigestEnv {
  DIGEST_TO?: string
  DIGEST_FROM: string
  EMAIL: {
    send(message: {
      to: string
      from: { email: string; name: string }
      subject: string
      text: string
    }): Promise<unknown>
  }
}

export async function sendDigest(
  env: DigestEnv,
  questionsSince: (sinceMs: number) => Promise<LoggedQuestion[]>,
  nowMs: number,
): Promise<void> {
  if (!env.DIGEST_TO) {
    console.error('B-Bot digest skipped: DIGEST_TO is not set')
    return
  }
  const sinceMs = nowMs - DIGEST_DAYS * DAY_MS
  const { subject, text } = buildDigest(await questionsSince(sinceMs), sinceMs, nowMs)
  await env.EMAIL.send({
    to: env.DIGEST_TO,
    from: { email: env.DIGEST_FROM, name: 'B-Bot' },
    subject,
    text,
  })
}
