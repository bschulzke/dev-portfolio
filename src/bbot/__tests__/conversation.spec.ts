import { describe, expect, it } from 'vitest'

import { bbot } from '@/data/bbot'

import type { Fetch } from '../api'
import { createConversation, historyFor, type Entry } from '../conversation'
import type { HumanCheck } from '../turnstile'

const event = (data: unknown) => `data: ${JSON.stringify(data)}\n\n`

function reply(text: string): Response {
  return new Response(event({ type: 'text', text }) + event({ type: 'done', truncated: false }))
}

/** A fake server: /api/session issues a token; /api/chat answers from `chat`. */
function fakeServer(chat: (messages: unknown[]) => Response) {
  const sent: unknown[][] = []
  const fetchFn: Fetch = async (input, init) => {
    if (input === '/api/session') return Response.json({ token: 'session' })
    const { messages } = JSON.parse(init.body as string) as { messages: unknown[] }
    sent.push(messages)
    return chat(messages)
  }
  return { fetchFn, sent }
}

const passingCheck: HumanCheck = { token: async () => 'turnstile' }
const container = {} as HTMLElement

async function ready(chat: (messages: unknown[]) => Response) {
  const server = fakeServer(chat)
  const conversation = createConversation({ fetch: server.fetchFn, humanCheck: passingCheck })
  await conversation.start(container)
  return { conversation, sent: server.sent }
}

describe('conversation', () => {
  it('starts a session, then streams a reply into the history', async () => {
    const { conversation, sent } = await ready(() => reply('Ben built it.'))
    expect(conversation.state.phase).toBe('ready')

    await conversation.ask('  Who built the timer?  ')
    expect(
      conversation.state.entries.map(({ role, content, state }) => [role, content, state]),
    ).toEqual([
      ['user', 'Who built the timer?', 'done'],
      ['assistant', 'Ben built it.', 'done'],
    ])
    expect(conversation.state.announcement).toBe('B-Bot: Ben built it.')

    await conversation.ask('And the agent?')
    expect(sent[1]).toEqual([
      { role: 'user', content: 'Who built the timer?' },
      { role: 'assistant', content: 'Ben built it.' },
      { role: 'user', content: 'And the agent?' },
    ])
  })

  it('leaves a failed exchange out of later history and stays usable', async () => {
    let calls = 0
    const { conversation, sent } = await ready(() =>
      ++calls === 1
        ? Response.json({ error: 'rateLimited', message: 'Slow down.' }, { status: 429 })
        : reply('Fine.'),
    )
    await conversation.ask('First')
    expect(conversation.state.entries[1]).toMatchObject({ state: 'failed', error: 'Slow down.' })
    expect(conversation.state.phase).toBe('ready')

    await conversation.ask('Second')
    expect(sent[1]).toEqual([{ role: 'user', content: 'Second' }])
  })

  it('ends on the budget without offering a restart', async () => {
    const { conversation } = await ready(() =>
      Response.json({ error: 'budget', message: 'Done for today.' }, { status: 503 }),
    )
    await conversation.ask('Hi')
    expect(conversation.state).toMatchObject({
      phase: 'ended',
      notice: 'Done for today.',
      canRestart: false,
    })
    expect(await conversation.ask('Again?')).toBe(false)
  })

  it('ends after the turn limit, and a restart starts over', async () => {
    const { conversation } = await ready(() => reply('Yes.'))
    for (let i = 0; i < bbot.limits.maxTurns; i++) await conversation.ask(`Question ${i}`)
    expect(conversation.state.phase).toBe('ended')
    expect(conversation.state.canRestart).toBe(true)

    await conversation.restart(container)
    expect(conversation.state).toMatchObject({ phase: 'ready', entries: [], questionsAsked: 0 })
  })

  it('is blocked, with a retry, when the human check fails', async () => {
    let fail = true
    const check: HumanCheck = {
      token: async () => {
        if (fail) throw new Error('Turnstile error')
        return 'turnstile'
      },
    }
    const conversation = createConversation({
      fetch: fakeServer(() => reply('')).fetchFn,
      humanCheck: check,
    })
    await conversation.start(container)
    expect(conversation.state.phase).toBe('blocked')
    expect(conversation.state.notice).toMatch(/human check/)

    fail = false
    await conversation.start(container)
    expect(conversation.state.phase).toBe('ready')
  })

  it('refuses empty and over-long questions without sending them', async () => {
    const { conversation, sent } = await ready(() => reply('x'))
    expect(await conversation.ask('   ')).toBe(false)
    expect(await conversation.ask('x'.repeat(bbot.limits.maxQuestionChars + 1))).toBe(false)
    expect(sent).toEqual([])
  })
})

describe('historyFor', () => {
  const entry = (id: number, role: Entry['role'], content: string): Entry => ({
    id,
    role,
    content,
    state: 'done',
  })

  it('drops the oldest exchanges to fit the history cap', () => {
    const half = 'x'.repeat(bbot.limits.maxHistoryChars / 3)
    const entries = [
      entry(1, 'user', `old ${half}`),
      entry(2, 'assistant', half),
      entry(3, 'user', 'new'),
      entry(4, 'assistant', half),
    ]
    const history = historyFor(entries, 'q'.repeat(bbot.limits.maxQuestionChars))
    expect(history.map((m) => m.content.slice(0, 3))).toEqual(['new', 'xxx', 'qqq'])
    expect(history.reduce((n, m) => n + m.content.length, 0)).toBeLessThanOrEqual(
      bbot.limits.maxHistoryChars,
    )
  })
})
