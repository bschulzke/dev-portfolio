// The ledger's logic over a SQLite connection. The Durable Object wraps this;
// tests run it against Node's built-in SQLite. Every method is synchronous:
// a Durable Object applies the writes of one synchronous block atomically,
// and no other request runs in between, so a check and its update can't race.

import { DAILY_BUDGET_NANO, DAILY_REQUEST_LIMIT, LOG_RETENTION_DAYS, MAX_TURNS } from './config.ts'
import type { Usage } from './request.ts'

type SqlValue = string | number | null | ArrayBuffer

/** The subset of Durable Object SQLite storage (`ctx.storage.sql`) the ledger uses. */
export interface SqlLike {
  exec<T extends Record<string, SqlValue>>(
    query: string,
    ...bindings: SqlValue[]
  ): {
    toArray(): T[]
  }
}

const DAY_MS = 24 * 60 * 60 * 1000

export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export type ReserveResult =
  { ok: true; reservationId: string; turn: number } | { ok: false; reason: 'budget' | 'turns' }

export type Outcome = 'answered' | 'truncated' | 'refusal' | 'error' | 'mock'

export interface SettleInput {
  reservationId: string
  /** What the request really cost; for an error mid-reply, the full reservation. */
  costNano: number
  usage: Usage
  question: string
  outcome: Outcome
  nowMs: number
}

export interface LoggedQuestion {
  ts_ms: number
  question: string
  turn: number
  outcome: string
  input_tokens: number
  cache_write_tokens: number
  cache_read_tokens: number
  output_tokens: number
  cost_nano: number
}

export class LedgerCore {
  constructor(private readonly sql: SqlLike) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS days (
        day TEXT PRIMARY KEY,
        spent_nano INTEGER NOT NULL DEFAULT 0,
        reserved_nano INTEGER NOT NULL DEFAULT 0,
        requests INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS reservations (
        id TEXT PRIMARY KEY,
        day TEXT NOT NULL,
        nano INTEGER NOT NULL,
        turn INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        turns INTEGER NOT NULL,
        expires_ms INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        question TEXT NOT NULL,
        turn INTEGER NOT NULL,
        outcome TEXT NOT NULL,
        input_tokens INTEGER NOT NULL,
        cache_write_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        cost_nano INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS questions_ts ON questions (ts_ms);
    `)
  }

  private day(day: string): { spent_nano: number; reserved_nano: number; requests: number } {
    const rows = this.sql
      .exec<{ spent_nano: number; reserved_nano: number; requests: number }>(
        'SELECT spent_nano, reserved_nano, requests FROM days WHERE day = ?',
        day,
      )
      .toArray()
    return rows[0] ?? { spent_nano: 0, reserved_nano: 0, requests: 0 }
  }

  /**
   * Holds the worst-case cost against today's budget and takes one turn from
   * the session, or refuses. Only an approved request may call Anthropic.
   */
  reserve(input: {
    sessionId: string
    sessionExpiresMs: number
    estimateNano: number
    nowMs: number
  }): ReserveResult {
    const turns =
      this.sql
        .exec<{ turns: number }>('SELECT turns FROM sessions WHERE id = ?', input.sessionId)
        .toArray()[0]?.turns ?? 0
    if (turns >= MAX_TURNS) return { ok: false, reason: 'turns' }

    const day = utcDay(input.nowMs)
    const totals = this.day(day)
    if (
      totals.requests >= DAILY_REQUEST_LIMIT ||
      totals.spent_nano + totals.reserved_nano + input.estimateNano > DAILY_BUDGET_NANO
    ) {
      return { ok: false, reason: 'budget' }
    }

    const reservationId = crypto.randomUUID()
    const turn = turns + 1
    this.sql.exec(
      `INSERT INTO days (day, reserved_nano, requests) VALUES (?, ?, 1)
       ON CONFLICT (day) DO UPDATE SET reserved_nano = reserved_nano + excluded.reserved_nano,
                                       requests = requests + 1`,
      day,
      input.estimateNano,
    )
    this.sql.exec(
      'INSERT INTO reservations (id, day, nano, turn) VALUES (?, ?, ?, ?)',
      reservationId,
      day,
      input.estimateNano,
      turn,
    )
    this.sql.exec(
      `INSERT INTO sessions (id, turns, expires_ms) VALUES (?, 1, ?)
       ON CONFLICT (id) DO UPDATE SET turns = turns + 1`,
      input.sessionId,
      input.sessionExpiresMs,
    )
    return { ok: true, reservationId, turn }
  }

  /** Replaces a reservation with what the request really cost, and logs the question. */
  settle(input: SettleInput): void {
    const reservation = this.sql
      .exec<{ day: string; nano: number; turn: number }>(
        'SELECT day, nano, turn FROM reservations WHERE id = ?',
        input.reservationId,
      )
      .toArray()[0]
    if (!reservation) return // Already settled.

    const cost = Math.max(0, Math.round(input.costNano))
    this.sql.exec('DELETE FROM reservations WHERE id = ?', input.reservationId)
    this.sql.exec(
      'UPDATE days SET reserved_nano = reserved_nano - ?, spent_nano = spent_nano + ? WHERE day = ?',
      reservation.nano,
      cost,
      reservation.day,
    )
    this.sql.exec(
      `INSERT INTO questions (ts_ms, question, turn, outcome, input_tokens, cache_write_tokens,
                              cache_read_tokens, output_tokens, cost_nano)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.nowMs,
      input.question,
      reservation.turn,
      input.outcome,
      input.usage.input_tokens,
      input.usage.cache_creation_input_tokens ?? 0,
      input.usage.cache_read_input_tokens ?? 0,
      input.usage.output_tokens,
      cost,
    )
  }

  /**
   * Deletes the question log past its retention, expired sessions and old day
   * totals. A reservation that was never settled (a crash mid-reply) stays
   * counted as reserved for its day: unknown spending is assumed spent.
   */
  prune(nowMs: number): void {
    this.sql.exec('DELETE FROM questions WHERE ts_ms < ?', nowMs - LOG_RETENTION_DAYS * DAY_MS)
    this.sql.exec('DELETE FROM sessions WHERE expires_ms < ?', nowMs)
    const cutoff = utcDay(nowMs - (LOG_RETENTION_DAYS + 10) * DAY_MS)
    this.sql.exec('DELETE FROM reservations WHERE day < ?', cutoff)
    this.sql.exec('DELETE FROM days WHERE day < ?', cutoff)
  }

  questionsSince(sinceMs: number): LoggedQuestion[] {
    return this.sql
      .exec<LoggedQuestion & Record<string, SqlValue>>(
        `SELECT ts_ms, question, turn, outcome, input_tokens, cache_write_tokens, cache_read_tokens,
                output_tokens, cost_nano
         FROM questions WHERE ts_ms >= ? ORDER BY ts_ms`,
        sinceMs,
      )
      .toArray()
  }

  totals(day: string): { spent_nano: number; reserved_nano: number; requests: number } {
    return this.day(day)
  }
}
