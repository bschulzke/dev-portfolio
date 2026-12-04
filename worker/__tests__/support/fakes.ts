// Fakes for driving the Worker without the runtime or the network. The
// ledger is the real LedgerCore on in-memory SQLite.
import { vi } from 'vitest'

import type { BBotDeps, LedgerApi } from '../../bbot/chat'
import { LedgerCore } from '../../bbot/ledger-core'
import type { ModelClient, ReplyResult } from '../../bbot/model'
import type { RouterEnv } from '../../router'
import { memorySql } from './sqlite'

export const SIGNING_KEY = 'test-signing-key-that-is-long-enough-123'
export const NOW_MS = Date.UTC(2026, 11, 2, 18, 0, 0)

export interface FakeReply {
  chunks?: string[]
  result?: ReplyResult
  /** Throw after this many chunks. */
  failAfter?: number
  /** Whether the API had started a message when it failed. */
  started?: boolean
}

export function fakeModel(reply: FakeReply = {}) {
  const stream = vi.fn<ModelClient['stream']>(() => {
    const chunks = reply.chunks ?? ['Ben ', 'built it.']
    return {
      async *text() {
        for (const [i, chunk] of chunks.entries()) {
          if (reply.failAfter === i) throw new Error('stream failed')
          yield chunk
        }
        if (reply.failAfter === chunks.length) throw new Error('stream failed')
      },
      final: async () =>
        reply.result ?? {
          stopReason: 'end_turn',
          usage: {
            input_tokens: 40,
            output_tokens: 20,
            cache_creation_input_tokens: 0,
            cache_read_input_tokens: 6000,
          },
        },
      started: () => reply.started ?? true,
    }
  })
  return { client: { stream } satisfies ModelClient, stream }
}

export function setup(
  options: { reply?: FakeReply; ledgerThrows?: boolean; limited?: boolean } = {},
) {
  const core = new LedgerCore(memorySql())
  let now = NOW_MS
  const waits: Promise<unknown>[] = []
  const ledger: LedgerApi = {
    reserve: vi.fn<LedgerApi['reserve']>(async (input) => {
      if (options.ledgerThrows) throw new Error('ledger down')
      return core.reserve({ ...input, nowMs: now })
    }),
    settle: vi.fn<LedgerApi['settle']>(async (input) => core.settle({ ...input, nowMs: now })),
  }
  const model = fakeModel(options.reply)
  const verifyTurnstile = vi.fn<BBotDeps['verifyTurnstile']>(
    async (_secret, token) => token === 'good',
  )
  /** Creates the Anthropic client; mock mode must never call it. */
  const modelFactory = vi.fn<BBotDeps['model']>(() => model.client)
  const deps: BBotDeps = {
    nowMs: () => now,
    ledger: () => ledger,
    model: modelFactory,
    verifyTurnstile,
  }
  const limiter = {
    limit: vi.fn<RouterEnv['CHAT_LIMITER']['limit']>(async () => ({ success: !options.limited })),
  }
  const assets = vi.fn<RouterEnv['ASSETS']['fetch']>(async () => new Response('asset'))
  const env: RouterEnv = {
    ASSETS: { fetch: assets },
    CHAT_LIMITER: limiter,
    SESSION_LIMITER: limiter,
    ANTHROPIC_API_KEY: 'sk-test',
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    SESSION_SIGNING_KEY: SIGNING_KEY,
  }
  const ctx = { waitUntil: (p: Promise<unknown>) => void waits.push(p) }
  return {
    core,
    ledger,
    model,
    modelFactory,
    verifyTurnstile,
    limiter,
    assets,
    env,
    ctx,
    deps,
    setNow: (ms: number) => (now = ms),
    settled: () => Promise.all(waits),
  }
}
