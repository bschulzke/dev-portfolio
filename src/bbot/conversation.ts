// One B-Bot conversation: the session, the messages and the phase the chat is
// in. Conversations are stateless on the server, so the browser keeps the
// history and sends it with each question.

import { reactive, readonly } from 'vue'

import { bbot } from '@/data/bbot'

import { BBotError, startSession, streamReply, type ChatMessage, type Fetch } from './api'
import { plainText } from './markdown'
import type { HumanCheck } from './turnstile'

export interface Entry {
  id: number
  role: 'user' | 'assistant'
  content: string
  /** Replies only: streaming, complete, complete but cut short, or failed. */
  state: 'streaming' | 'done' | 'truncated' | 'failed'
  error?: string
}

/**
 * - idle: nothing started yet.
 * - verifying: the human check and session request are running.
 * - blocked: that failed; `notice` says why, and `start` retries.
 * - ready / replying: a session exists; a question can be asked (ready) or is being answered.
 * - ended: the session can take no more questions (turn limit, expiry, daily budget).
 */
export type Phase = 'idle' | 'verifying' | 'blocked' | 'ready' | 'replying' | 'ended'

export interface ConversationState {
  phase: Phase
  entries: Entry[]
  questionsAsked: number
  /** Why the chat is blocked or ended. */
  notice: string
  /** Whether starting a new conversation would help (not after the daily budget runs out). */
  canRestart: boolean
  /** Text for the polite live region: status changes and each finished reply. */
  announcement: string
}

export interface ConversationDeps {
  fetch: Fetch
  humanCheck: HumanCheck
}

const ENDING_CODES = new Set(['turns', 'session', 'budget'])

/**
 * The history to send with a new question: completed exchanges only (a failed
 * reply would break the user/assistant alternation the API requires), oldest
 * dropped first to fit the history cap.
 */
export function historyFor(entries: Entry[], question: string): ChatMessage[] {
  const pairs: ChatMessage[][] = []
  for (let i = 0; i + 1 < entries.length; i++) {
    const user = entries[i]!
    const reply = entries[i + 1]!
    if (user.role !== 'user' || reply.role !== 'assistant') continue
    if ((reply.state === 'done' || reply.state === 'truncated') && reply.content.trim()) {
      pairs.push([
        { role: 'user', content: user.content },
        { role: 'assistant', content: reply.content },
      ])
    }
    i++
  }
  const size = (messages: ChatMessage[]) => messages.reduce((n, m) => n + m.content.length, 0)
  let budget = bbot.limits.maxHistoryChars - question.length
  const kept: ChatMessage[][] = []
  for (const pair of pairs.reverse()) {
    if (size(pair) > budget) break
    budget -= size(pair)
    kept.unshift(pair)
  }
  return [...kept.flat(), { role: 'user', content: question }]
}

export function createConversation(deps: ConversationDeps) {
  const state = reactive<ConversationState>({
    phase: 'idle',
    entries: [],
    questionsAsked: 0,
    notice: '',
    canRestart: true,
    announcement: '',
  })
  let sessionToken: string | undefined
  let nextId = 1
  // Each start gets a number, so a stale one (superseded by a restart) is ignored.
  let attempt = 0

  async function start(container: HTMLElement): Promise<void> {
    if (state.phase === 'verifying' || state.phase === 'replying') return
    const current = ++attempt
    state.phase = 'verifying'
    state.notice = ''
    state.announcement = 'Starting B-Bot.'
    try {
      const token = await deps.humanCheck.token(container)
      const session = await startSession(deps.fetch, token)
      if (current !== attempt) return
      sessionToken = session
      state.phase = 'ready'
      state.announcement = 'B-Bot is ready for your question.'
    } catch (err) {
      if (current !== attempt) return
      state.phase = 'blocked'
      state.notice =
        err instanceof BBotError
          ? err.message
          : 'The human check couldn’t finish. Check your connection, then try again.'
      state.announcement = state.notice
    }
  }

  async function ask(text: string): Promise<boolean> {
    const question = text.trim()
    if (state.phase !== 'ready' || !sessionToken) return false
    if (!question || question.length > bbot.limits.maxQuestionChars) return false

    const history = historyFor(state.entries, question)
    state.entries.push({ id: nextId++, role: 'user', content: question, state: 'done' })
    state.entries.push({ id: nextId++, role: 'assistant', content: '', state: 'streaming' })
    // The reactive proxy of the entry just pushed, so streamed text re-renders.
    const reply = state.entries[state.entries.length - 1]!
    state.questionsAsked++
    state.phase = 'replying'
    state.announcement = 'B-Bot is replying.'

    try {
      const { truncated } = await streamReply(deps.fetch, sessionToken, history, (chunk) => {
        reply.content += chunk
      })
      reply.state = truncated ? 'truncated' : 'done'
      state.announcement = `B-Bot: ${plainText(reply.content)}${truncated ? ' (Reply cut short.)' : ''}`
      if (state.questionsAsked >= bbot.limits.maxTurns) {
        end('This conversation has reached its limit. Start a new one to keep asking.', true)
      } else {
        state.phase = 'ready'
      }
    } catch (err) {
      const error =
        err instanceof BBotError ? err : new BBotError('unavailable', 'Something went wrong.')
      reply.state = 'failed'
      reply.error = error.message
      state.announcement = error.message
      if (ENDING_CODES.has(error.code)) end(error.message, error.code !== 'budget')
      else state.phase = 'ready'
    }
    return true
  }

  function end(notice: string, canRestart: boolean) {
    sessionToken = undefined
    state.phase = 'ended'
    state.notice = notice
    state.canRestart = canRestart
  }

  /** Clears the conversation and runs a new human check. */
  async function restart(container: HTMLElement): Promise<void> {
    if (state.phase === 'replying') return
    attempt++
    sessionToken = undefined
    state.entries = []
    state.questionsAsked = 0
    state.canRestart = true
    state.phase = 'idle'
    await start(container)
  }

  return { state: readonly(state), start, ask, restart }
}

export type Conversation = ReturnType<typeof createConversation>
