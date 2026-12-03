// The ledger Durable Object: one instance ("global") holds B-Bot's daily
// budget, per-session turn counts and the 30-day question log.

import { DurableObject } from 'cloudflare:workers'

import {
  LedgerCore,
  type ReserveResult,
  type SettleInput,
  type LoggedQuestion,
} from './ledger-core.ts'

const PRUNE_INTERVAL_MS = 6 * 60 * 60 * 1000

export const LEDGER_NAME = 'global'

export class BBotLedger extends DurableObject<Env> {
  private readonly core: LedgerCore

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.core = new LedgerCore(ctx.storage.sql)
    void ctx.blockConcurrencyWhile(async () => {
      if ((await ctx.storage.getAlarm()) === null) {
        await ctx.storage.setAlarm(Date.now() + PRUNE_INTERVAL_MS)
      }
    })
  }

  reserve(input: {
    sessionId: string
    sessionExpiresMs: number
    estimateNano: number
  }): ReserveResult {
    return this.core.reserve({ ...input, nowMs: Date.now() })
  }

  settle(input: Omit<SettleInput, 'nowMs'>): void {
    this.core.settle({ ...input, nowMs: Date.now() })
  }

  questionsSince(sinceMs: number): LoggedQuestion[] {
    return this.core.questionsSince(sinceMs)
  }

  async alarm(): Promise<void> {
    try {
      this.core.prune(Date.now())
    } finally {
      await this.ctx.storage.setAlarm(Date.now() + PRUNE_INTERVAL_MS)
    }
  }
}
