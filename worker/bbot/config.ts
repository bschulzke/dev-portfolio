// B-Bot's limits and prices, in one place. Money is counted in nanodollars
// (1e-9 USD) so every per-token price is a whole number. The visitor-facing
// caps live in src/data/bbot.ts, so the page and the chat UI state the same numbers.

import { bbot } from '../../src/data/bbot.ts'

export const MODEL = 'claude-haiku-5-5'
/** Short answers need little thinking; low effort keeps them cheap and quick. */
export const EFFORT = 'low'

/** Output cap per reply. Thinking tokens count toward it too. */
export const MAX_TOKENS = 1024
/** Longest single question, in characters. */
export const MAX_MESSAGE_CHARS = bbot.limits.maxQuestionChars
/** Most questions per session (one session per Turnstile check). */
export const MAX_TURNS = bbot.limits.maxTurns
/** Longest conversation history a request may carry, in characters. */
export const MAX_HISTORY_CHARS = bbot.limits.maxHistoryChars
/** Largest request body accepted, in bytes. */
export const MAX_BODY_BYTES = 32_768
export const SESSION_TTL_SECONDS = 60 * 60

/** Ben's monthly cap. The Console workspace limit is the backstop for this. */
export const MONTHLY_CAP_USD = 5
/**
 * The daily budget: the monthly cap divided by 30, rounded down to the cent
 * ($0.16), so 31 days of full use ($4.96) still stays under the monthly cap.
 */
export const DAILY_BUDGET_NANO = Math.floor((MONTHLY_CAP_USD / 30) * 100) * 10_000_000
/** A second daily ceiling, on requests, independent of price. */
export const DAILY_REQUEST_LIMIT = 400

/**
 * Claude Haiku 5.5 prices for prompts up to 100,000 tokens, per token, in
 * nanodollars ($0.10, $0.125, $0.01 and $0.50 per million tokens). Every
 * request stays far below 100,000 tokens: a test checks the worst case.
 */
export const PRICE_NANO = {
  input: 100,
  cacheWrite: 125,
  cacheRead: 10,
  output: 500,
} as const
export const PRICE_TIER_LIMIT_TOKENS = 100_000

export const LOG_RETENTION_DAYS = 30

export const MESSAGES = {
  budget: 'B-Bot is done for today. Email Ben at dev@benschulzke.com, or try again tomorrow.',
  unavailable: 'B-Bot is unavailable right now. Email Ben at dev@benschulzke.com.',
  turns: 'This conversation has reached its limit. Start a new one to keep asking.',
  rateLimited: 'That was a lot of questions at once. Wait a minute and try again.',
  session: 'Your B-Bot session has expired. Start a new conversation to keep asking.',
  refusal: 'B-Bot can’t help with that one. Ask about Ben and his work instead.',
  invalid: 'B-Bot couldn’t read that request.',
} as const
