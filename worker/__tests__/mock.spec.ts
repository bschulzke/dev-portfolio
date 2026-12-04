// @vitest-environment node
// Mock mode (BBOT_MOCK=true): placeholder replies without calling Anthropic,
// with every other protection still in force.
import { readFileSync } from 'node:fs'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DAILY_BUDGET_NANO, MAX_MESSAGE_CHARS, MAX_TURNS, MESSAGES } from '../bbot/config'
import { utcDay } from '../bbot/ledger-core'
import { MOCK_REPLY } from '../bbot/mock'
import { issueSession } from '../bbot/session'
import { route } from '../router'
import { NOW_MS, setup, SIGNING_KEY } from './support/fakes'

type T = ReturnType<typeof setup>

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

function mockSetup(options: Parameters<typeof setup>[0] = {}) {
  const t = setup(options)
  t.env.BBOT_MOCK = 'true'
  return t
}

async function token(nowMs = NOW_MS) {
  return (await issueSession(SIGNING_KEY, Math.floor(nowMs / 1000), 3600)).token
}

/** Where wrangler dev serves the Worker; mock mode works only on a loopback host. */
const LOCAL_URL = 'http://127.0.0.1:8787/api/chat'

async function chat(t: T, body: unknown, bearer?: string | null, url = LOCAL_URL) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (bearer !== null) headers.Authorization = `Bearer ${bearer ?? (await token())}`
  const request = new Request(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  return route(request, t.env, t.ctx, t.deps)
}

const ask = (content = 'What did Ben build?') => ({ messages: [{ role: 'user', content }] })

/** The streamed reply's text and final event. */
async function reply(res: Response) {
  const events = (await res.text())
    .split('\n\n')
    .filter(Boolean)
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as { type: string; text?: string })
  return {
    text: events
      .filter((e) => e.type === 'text')
      .map((e) => e.text)
      .join(''),
    last: events[events.length - 1],
  }
}

function expectNoAnthropic(t: T) {
  expect(t.modelFactory).not.toHaveBeenCalled()
  expect(t.model.stream).not.toHaveBeenCalled()
}

describe('mock mode', () => {
  it('streams the placeholder reply without creating an Anthropic client', async () => {
    const t = mockSetup()
    const res = await chat(t, ask())
    expect(res.status).toBe(200)
    expect(await reply(res)).toEqual({
      text: MOCK_REPLY,
      last: { type: 'done', truncated: false },
    })
    await t.settled()
    expectNoAnthropic(t)
  })

  it('works without an API key', async () => {
    const t = mockSetup()
    delete t.env.ANTHROPIC_API_KEY
    const res = await chat(t, ask())
    expect(res.status).toBe(200)
    expect((await reply(res)).text).toBe(MOCK_REPLY)
    await t.settled()
    expectNoAnthropic(t)
  })

  it.each(['http://localhost:8787/api/chat', 'http://[::1]:8787/api/chat'])(
    'works on the loopback host of %s',
    async (url) => {
      const t = mockSetup()
      expect((await reply(await chat(t, ask(), undefined, url))).text).toBe(MOCK_REPLY)
      await t.settled()
      expectNoAnthropic(t)
    },
  )

  it('records the reply in the ledger at no cost, as outcome "mock"', async () => {
    const t = mockSetup()
    await (await chat(t, ask())).text()
    await t.settled()
    expect(t.core.totals(utcDay(NOW_MS))).toEqual({
      spent_nano: 0,
      reserved_nano: 0,
      requests: 1,
    })
    expect(t.core.questionsSince(0)).toMatchObject([
      { question: 'What did Ben build?', outcome: 'mock' },
    ])
  })

  it.each([
    ['unset', undefined],
    ['"false"', 'false'],
    ['"1"', '1'],
    ['"TRUE"', 'TRUE'],
    ['" true"', ' true'],
  ])('is off when BBOT_MOCK is %s', async (_name, value) => {
    const t = setup()
    if (value === undefined) delete t.env.BBOT_MOCK
    else t.env.BBOT_MOCK = value
    const res = await chat(t, ask())
    expect((await reply(res)).text).toBe('Ben built it.')
    await t.settled()
    expect(t.modelFactory).toHaveBeenCalledWith('sk-test')
    expect(t.model.stream).toHaveBeenCalledOnce()
  })
})

describe('mock mode outside a loopback host', () => {
  // A BBOT_MOCK set as a Worker secret or dashboard variable must not put the
  // deployed Worker into mock mode.
  const DEPLOYED = [
    'https://dev.benschulzke.com/api/chat',
    'https://dev-portfolio.example.workers.dev/api/chat',
    'http://127.0.0.1.example.test/api/chat',
    'http://localhost.example.test/api/chat',
  ]

  it.each(DEPLOYED)('is ignored on %s: the real model answers', async (url) => {
    const t = mockSetup()
    const res = await chat(t, ask(), undefined, url)
    expect((await reply(res)).text).toBe('Ben built it.')
    await t.settled()
    expect(t.modelFactory).toHaveBeenCalledWith('sk-test')
    expect(t.core.questionsSince(0)).toMatchObject([{ outcome: 'answered' }])
  })

  it('logs that the flag was ignored', async () => {
    const t = mockSetup()
    await (await chat(t, ask(), undefined, DEPLOYED[0])).text()
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('BBOT_MOCK'))
  })

  it('does not hide a missing API key', async () => {
    const t = mockSetup()
    delete t.env.ANTHROPIC_API_KEY
    const res = await chat(t, ask(), undefined, DEPLOYED[0])
    expect(res.status).toBe(503)
    expect(await res.json()).toMatchObject({ error: 'unavailable' })
    expectNoAnthropic(t)
  })
})

describe('mock mode keeps every protection', () => {
  async function expectRefused(t: T, res: Response, status: number, error: string) {
    expect(res.status).toBe(status)
    expect(await res.json()).toMatchObject({ error })
    await t.settled()
    expectNoAnthropic(t)
  }

  it('refuses a missing session', async () => {
    const t = mockSetup()
    await expectRefused(t, await chat(t, ask(), null), 401, 'session')
  })

  it('refuses a forged session', async () => {
    const t = mockSetup()
    const [payload, sig] = (await token()).split('.')
    await expectRefused(
      t,
      await chat(t, ask(), `${payload!.slice(0, -2)}xx.${sig}`),
      401,
      'session',
    )
  })

  it('refuses a question over the length cap', async () => {
    const t = mockSetup()
    await expectRefused(t, await chat(t, ask('x'.repeat(MAX_MESSAGE_CHARS + 1))), 400, 'invalid')
  })

  it('refuses past the turn limit', async () => {
    const t = mockSetup()
    const session = await token()
    for (let i = 0; i < MAX_TURNS; i++) await (await chat(t, ask(), session)).text()
    await t.settled()
    await expectRefused(t, await chat(t, ask(), session), 429, 'turns')
  })

  it('refuses past the daily budget, with the friendly message', async () => {
    const t = mockSetup()
    t.core.reserve({
      sessionId: 'other',
      sessionExpiresMs: NOW_MS + 1e6,
      estimateNano: DAILY_BUDGET_NANO,
      nowMs: NOW_MS,
    })
    const res = await chat(t, ask())
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: 'budget', message: MESSAGES.budget })
    expectNoAnthropic(t)
  })

  it('fails closed when the ledger is unreachable', async () => {
    const t = mockSetup({ ledgerThrows: true })
    await expectRefused(t, await chat(t, ask()), 503, 'unavailable')
  })

  it('is rate limited', async () => {
    const t = mockSetup({ limited: true })
    await expectRefused(t, await chat(t, ask()), 429, 'rateLimited')
  })
})

describe('the deployed configuration', () => {
  it('never turns mock mode on', () => {
    // Vitest runs from the repository root.
    expect(readFileSync('wrangler.jsonc', 'utf8')).not.toContain('BBOT_MOCK')
  })
})
