// Validating chat requests and pricing them. Conversations are stateless: the
// browser sends the history each time, so every limit is checked here.

import {
  MAX_HISTORY_CHARS,
  MAX_MESSAGE_CHARS,
  MAX_TOKENS,
  MAX_TURNS,
  PRICE_NANO,
} from './config.ts'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export type ParseResult = { ok: true; messages: ChatMessage[] } | { ok: false; reason: string }

/**
 * Accepts { messages: [{ role, content }] } that alternate user/assistant,
 * start and end with a user message, and stay inside the caps.
 */
export function parseChatBody(body: unknown): ParseResult {
  if (typeof body !== 'object' || body === null) return { ok: false, reason: 'body' }
  const raw = (body as { messages?: unknown }).messages
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, reason: 'messages' }
  if (raw.length > MAX_TURNS * 2 - 1) return { ok: false, reason: 'too_many_messages' }

  const messages: ChatMessage[] = []
  let total = 0
  for (const [i, item] of raw.entries()) {
    if (typeof item !== 'object' || item === null) return { ok: false, reason: 'message' }
    const { role, content } = item as { role?: unknown; content?: unknown }
    const expected = i % 2 === 0 ? 'user' : 'assistant'
    if (role !== expected) return { ok: false, reason: 'roles' }
    if (typeof content !== 'string' || content.trim() === '')
      return { ok: false, reason: 'content' }
    if (role === 'user' && content.length > MAX_MESSAGE_CHARS)
      return { ok: false, reason: 'too_long' }
    total += content.length
    messages.push({ role: expected, content })
  }
  if (messages[messages.length - 1]!.role !== 'user') return { ok: false, reason: 'roles' }
  if (total > MAX_HISTORY_CHARS) return { ok: false, reason: 'history_too_long' }
  return { ok: true, messages }
}

const encoder = new TextEncoder()

/**
 * An upper bound on a request's input tokens, without calling the API: a
 * token is never shorter than one byte of UTF-8, plus generous per-message
 * and per-request overhead.
 */
export function inputTokenUpperBound(system: string, messages: ChatMessage[]): number {
  let bytes = encoder.encode(system).length + 200
  for (const message of messages) bytes += encoder.encode(message.content).length + 20
  return bytes
}

/** The worst case a request can cost: every input token written to the cache, full output. */
export function worstCaseNano(inputUpperBound: number): number {
  return inputUpperBound * PRICE_NANO.cacheWrite + MAX_TOKENS * PRICE_NANO.output
}

export interface Usage {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

export function costNano(usage: Usage): number {
  return (
    usage.input_tokens * PRICE_NANO.input +
    (usage.cache_creation_input_tokens ?? 0) * PRICE_NANO.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * PRICE_NANO.cacheRead +
    usage.output_tokens * PRICE_NANO.output
  )
}
