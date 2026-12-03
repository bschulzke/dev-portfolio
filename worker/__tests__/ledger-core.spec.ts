// @vitest-environment node
import { describe, it, expect } from 'vitest'

import { DAILY_BUDGET_NANO, DAILY_REQUEST_LIMIT, MAX_TURNS } from '../bbot/config'
import { LedgerCore, utcDay } from '../bbot/ledger-core'
import { memorySql } from './support/sqlite'

const NOW = Date.UTC(2026, 11, 2, 18)
const DAY = 24 * 60 * 60 * 1000
const usage = { input_tokens: 10, output_tokens: 5 }

function reserve(core: LedgerCore, estimateNano: number, sessionId = 's1', nowMs = NOW) {
  return core.reserve({ sessionId, sessionExpiresMs: nowMs + 3_600_000, estimateNano, nowMs })
}

describe('LedgerCore', () => {
  it('reserves, then settles to the real cost and logs the question', () => {
    const core = new LedgerCore(memorySql())
    const r = reserve(core, 5_000_000)
    expect(r).toMatchObject({ ok: true, turn: 1 })
    expect(core.totals(utcDay(NOW))).toEqual({
      spent_nano: 0,
      reserved_nano: 5_000_000,
      requests: 1,
    })

    if (!r.ok) throw new Error('expected a reservation')
    core.settle({
      reservationId: r.reservationId,
      costNano: 70_000,
      usage,
      question: 'Hi?',
      outcome: 'answered',
      nowMs: NOW,
    })
    expect(core.totals(utcDay(NOW))).toEqual({ spent_nano: 70_000, reserved_nano: 0, requests: 1 })
    expect(core.questionsSince(NOW - DAY)).toMatchObject([
      {
        question: 'Hi?',
        turn: 1,
        outcome: 'answered',
        input_tokens: 10,
        output_tokens: 5,
        cost_nano: 70_000,
      },
    ])
  })

  it('refuses a reservation that would pass the daily budget', () => {
    const core = new LedgerCore(memorySql())
    expect(reserve(core, DAILY_BUDGET_NANO - 1).ok).toBe(true)
    expect(reserve(core, 2, 's2')).toEqual({ ok: false, reason: 'budget' })
  })

  it('counts unsettled reservations against the budget (a crash mid-reply is assumed spent)', () => {
    const core = new LedgerCore(memorySql())
    reserve(core, DAILY_BUDGET_NANO / 2)
    reserve(core, DAILY_BUDGET_NANO / 2, 's2')
    expect(reserve(core, 1, 's3')).toEqual({ ok: false, reason: 'budget' })
    core.prune(NOW + 2 * DAY)
    expect(core.totals(utcDay(NOW)).reserved_nano).toBe(DAILY_BUDGET_NANO)
  })

  it('starts each UTC day with a fresh budget', () => {
    const core = new LedgerCore(memorySql())
    expect(reserve(core, DAILY_BUDGET_NANO).ok).toBe(true)
    expect(reserve(core, 1, 's2').ok).toBe(false)
    expect(reserve(core, 1, 's2', NOW + DAY).ok).toBe(true)
  })

  it('caps requests per day regardless of price', () => {
    const core = new LedgerCore(memorySql())
    for (let i = 0; i < DAILY_REQUEST_LIMIT; i++) expect(reserve(core, 0, `s${i}`).ok).toBe(true)
    expect(reserve(core, 0, 'one-more')).toEqual({ ok: false, reason: 'budget' })
  })

  it('caps turns per session', () => {
    const core = new LedgerCore(memorySql())
    for (let i = 1; i <= MAX_TURNS; i++)
      expect(reserve(core, 0)).toMatchObject({ ok: true, turn: i })
    expect(reserve(core, 0)).toEqual({ ok: false, reason: 'turns' })
    expect(reserve(core, 0, 'another').ok).toBe(true)
  })

  it('settles a reservation only once', () => {
    const core = new LedgerCore(memorySql())
    const r = reserve(core, 1000)
    if (!r.ok) throw new Error('expected a reservation')
    const settle = {
      reservationId: r.reservationId,
      costNano: 400,
      usage,
      question: 'q',
      outcome: 'answered' as const,
      nowMs: NOW,
    }
    core.settle(settle)
    core.settle(settle)
    expect(core.totals(utcDay(NOW))).toEqual({ spent_nano: 400, reserved_nano: 0, requests: 1 })
    expect(core.questionsSince(0)).toHaveLength(1)
  })

  it('deletes questions after 30 days and expired sessions', () => {
    const core = new LedgerCore(memorySql())
    const r = reserve(core, 10)
    if (!r.ok) throw new Error('expected a reservation')
    core.settle({
      reservationId: r.reservationId,
      costNano: 10,
      usage,
      question: 'old',
      outcome: 'answered',
      nowMs: NOW,
    })
    core.prune(NOW + 29 * DAY)
    expect(core.questionsSince(0)).toHaveLength(1)
    core.prune(NOW + 31 * DAY)
    expect(core.questionsSince(0)).toHaveLength(0)
    // The session expired, so its turn count is gone.
    expect(reserve(core, 0, 's1', NOW + 31 * DAY)).toMatchObject({ ok: true, turn: 1 })
  })
})
