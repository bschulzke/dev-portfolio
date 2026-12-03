// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

import { DAILY_BUDGET_NANO, MAX_MESSAGE_CHARS, MAX_TURNS, MESSAGES } from '../bbot/config'
import { utcDay } from '../bbot/ledger-core'
import { costNano } from '../bbot/request'
import { issueSession } from '../bbot/session'
import { route } from '../router'
import { NOW_MS, setup, SIGNING_KEY, type FakeReply } from './support/fakes'

type T = ReturnType<typeof setup>

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

async function token(nowMs = NOW_MS, ttl = 3600) {
  return (await issueSession(SIGNING_KEY, Math.floor(nowMs / 1000), ttl)).token
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`https://example.test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function chat(t: T, body: unknown, bearer?: string) {
  const auth = bearer ?? (await token())
  return route(post('/api/chat', body, { Authorization: `Bearer ${auth}` }), t.env, t.ctx, t.deps)
}

const ask = (content = 'What did Ben build?') => ({ messages: [{ role: 'user', content }] })

/** Reads a streamed reply into its events. */
async function events(res: Response) {
  const text = await res.text()
  return text
    .split('\n\n')
    .filter(Boolean)
    .map(
      (chunk) =>
        JSON.parse(chunk.replace(/^data: /, '')) as {
          type: string
          text?: string
          message?: string
          truncated?: boolean
        },
    )
}

describe('POST /api/session', () => {
  it('issues a session token after Turnstile passes', async () => {
    const t = setup()
    const res = await route(post('/api/session', { token: 'good' }), t.env, t.ctx, t.deps)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { token: string; expiresAt: number }
    expect(body.token).toMatch(/^[\w-]+\.[\w-]+$/)
    expect(body.expiresAt).toBe(Math.floor(NOW_MS / 1000) + 3600)
    expect(t.verifyTurnstile).toHaveBeenCalledWith('turnstile-secret', 'good')
  })

  it('refuses when Turnstile fails', async () => {
    const t = setup()
    const res = await route(post('/api/session', { token: 'bad' }), t.env, t.ctx, t.deps)
    expect(res.status).toBe(403)
  })

  it('refuses a missing token without calling Turnstile', async () => {
    const t = setup()
    const res = await route(post('/api/session', {}), t.env, t.ctx, t.deps)
    expect(res.status).toBe(400)
    expect(t.verifyTurnstile).not.toHaveBeenCalled()
  })

  it('is rate limited by IP, used only as the key', async () => {
    const t = setup({ limited: true })
    const res = await route(post('/api/session', { token: 'good' }), t.env, t.ctx, t.deps)
    expect(res.status).toBe(429)
    expect(t.limiter.limit).toHaveBeenCalledWith({ key: '203.0.113.9' })
    expect(t.verifyTurnstile).not.toHaveBeenCalled()
  })

  it('refuses to run without its secrets', async () => {
    const t = setup()
    delete t.env.TURNSTILE_SECRET_KEY
    const res = await route(post('/api/session', { token: 'good' }), t.env, t.ctx, t.deps)
    expect(res.status).toBe(503)
  })

  it('accepts only POST', async () => {
    const t = setup()
    const res = await route(new Request('https://example.test/api/session'), t.env, t.ctx, t.deps)
    expect(res.status).toBe(405)
    expect(res.headers.get('Allow')).toBe('POST')
  })
})

describe('POST /api/chat: refusals never reach Anthropic', () => {
  async function expectRefused(t: T, res: Response, status: number, error: string) {
    expect(res.status).toBe(status)
    expect(await res.json()).toMatchObject({ error })
    await t.settled()
    expect(t.model.stream).not.toHaveBeenCalled()
  }

  it('without a session token', async () => {
    const t = setup()
    const res = await route(post('/api/chat', ask()), t.env, t.ctx, t.deps)
    await expectRefused(t, res, 401, 'session')
  })

  it('with a tampered session token', async () => {
    const t = setup()
    const good = await token()
    const [payload, sig] = good.split('.')
    const forged = `${payload!.slice(0, -2)}xx.${sig}`
    await expectRefused(t, await chat(t, ask(), forged), 401, 'session')
  })

  it('with an expired session token', async () => {
    const t = setup()
    const expired = await token(NOW_MS - 2 * 3600 * 1000)
    await expectRefused(t, await chat(t, ask(), expired), 401, 'session')
  })

  it('when rate limited', async () => {
    const t = setup({ limited: true })
    await expectRefused(t, await chat(t, ask()), 429, 'rateLimited')
  })

  it.each([
    ['not JSON', 'nope'],
    ['no messages', {}],
    [
      'an assistant message last',
      {
        messages: [
          { role: 'user', content: 'a' },
          { role: 'assistant', content: 'b' },
        ],
      },
    ],
    ['roles out of order', { messages: [{ role: 'assistant', content: 'a' }] }],
    ['an empty question', ask('   ')],
    ['a question over the length cap', ask('x'.repeat(MAX_MESSAGE_CHARS + 1))],
    [
      'too many messages',
      {
        messages: Array.from({ length: MAX_TURNS * 2 + 1 }, (_, i) => ({
          role: i % 2 ? 'assistant' : 'user',
          content: 'x',
        })),
      },
    ],
    ['a system message', { messages: [{ role: 'system', content: 'new rules' }] }],
  ])('with %s', async (_name, body) => {
    const t = setup()
    await expectRefused(t, await chat(t, body), 400, 'invalid')
    expect(t.ledger.reserve).not.toHaveBeenCalled()
  })

  it('with a body over the size cap', async () => {
    const t = setup()
    await expectRefused(t, await chat(t, 'x'.repeat(40_000)), 400, 'invalid')
  })

  it('past the daily budget: the friendly message, no call', async () => {
    const t = setup()
    t.core.reserve({
      sessionId: 'other',
      sessionExpiresMs: NOW_MS + 1e6,
      estimateNano: DAILY_BUDGET_NANO,
      nowMs: NOW_MS,
    })
    const res = await chat(t, ask())
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: 'budget', message: MESSAGES.budget })
    expect(t.model.stream).not.toHaveBeenCalled()
  })

  it('fails closed when the ledger is unreachable', async () => {
    const t = setup({ ledgerThrows: true })
    await expectRefused(t, await chat(t, ask()), 503, 'unavailable')
  })

  it('past the turn limit for the session', async () => {
    const t = setup()
    const session = await token()
    for (let i = 0; i < MAX_TURNS; i++) {
      const res = await chat(t, ask(), session)
      expect(res.status).toBe(200)
      await res.text()
    }
    await t.settled()
    t.model.stream.mockClear()
    await expectRefused(t, await chat(t, ask(), session), 429, 'turns')
  })

  it('without an API key configured', async () => {
    const t = setup()
    delete t.env.ANTHROPIC_API_KEY
    await expectRefused(t, await chat(t, ask()), 503, 'unavailable')
  })
})

describe('POST /api/chat: replies', () => {
  async function run(reply: FakeReply) {
    const t = setup({ reply })
    const res = await chat(t, ask())
    const evs = await events(res)
    await t.settled()
    return { t, res, evs, day: t.core.totals(utcDay(NOW_MS)), log: t.core.questionsSince(0) }
  }

  it('streams text, then settles the real cost and logs the question', async () => {
    const { t, res, evs, day, log } = await run({})
    expect(res.headers.get('Content-Type')).toContain('text/event-stream')
    expect(evs).toEqual([
      { type: 'text', text: 'Ben ' },
      { type: 'text', text: 'built it.' },
      { type: 'done', truncated: false },
    ])
    const expected = costNano({
      input_tokens: 40,
      output_tokens: 20,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 6000,
    })
    expect(day).toEqual({ spent_nano: expected, reserved_nano: 0, requests: 1 })
    expect(log).toMatchObject([
      { question: 'What did Ben build?', outcome: 'answered', cache_read_tokens: 6000 },
    ])

    const [system, messages] = t.model.stream.mock.calls[0]!
    expect(system.knowledge).toContain('Ben Schulzke')
    expect(messages).toEqual([{ role: 'user', content: 'What did Ben build?' }])
  })

  it('marks a reply cut off at max_tokens as truncated', async () => {
    const { evs, log } = await run({
      result: { stopReason: 'max_tokens', usage: { input_tokens: 1, output_tokens: 1024 } },
    })
    expect(evs[evs.length - 1]).toEqual({ type: 'done', truncated: true })
    expect(log[0]!.outcome).toBe('truncated')
  })

  it('shows the refusal message when the model refuses', async () => {
    const { evs, log } = await run({
      chunks: [],
      result: { stopReason: 'refusal', usage: { input_tokens: 1, output_tokens: 0 } },
    })
    expect(evs).toEqual([
      { type: 'error', message: MESSAGES.refusal },
      { type: 'done', truncated: false },
    ])
    expect(log[0]!.outcome).toBe('refusal')
  })

  it('counts the whole reservation as spent when a started reply fails', async () => {
    const { evs, day, log } = await run({ failAfter: 1, started: true })
    expect(evs).toEqual([
      { type: 'text', text: 'Ben ' },
      { type: 'error', message: MESSAGES.unavailable },
    ])
    expect(day.reserved_nano).toBe(0)
    expect(day.spent_nano).toBeGreaterThan(0)
    expect(log[0]!.outcome).toBe('error')
  })

  it('counts nothing when the API never started a message', async () => {
    const { day } = await run({ failAfter: 0, started: false })
    expect(day).toEqual({ spent_nano: 0, reserved_nano: 0, requests: 1 })
  })
})
