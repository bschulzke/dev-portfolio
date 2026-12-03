// The Worker entry point: wires the real bindings into the router. Logic
// lives in router.ts and bbot/, which tests drive without the runtime.

import type { BBotDeps, LedgerApi } from './bbot/chat.ts'
import type { LoggedQuestion } from './bbot/ledger-core.ts'
import { LEDGER_NAME } from './bbot/ledger.ts'
import { anthropicClient } from './bbot/model.ts'
import { verifyTurnstile } from './bbot/turnstile.ts'
import { route, sendDigest } from './router.ts'

export { BBotLedger } from './bbot/ledger.ts'

type LedgerStub = LedgerApi & { questionsSince(sinceMs: number): Promise<LoggedQuestion[]> }

/** The ledger's Durable Object stub; its RPC methods match LedgerApi. */
function ledger(env: Env): LedgerStub {
  return env.LEDGER.getByName(LEDGER_NAME) as unknown as LedgerStub
}

function deps(env: Env): BBotDeps {
  return {
    nowMs: () => Date.now(),
    ledger: () => ledger(env),
    model: anthropicClient,
    verifyTurnstile: (secret, token) => verifyTurnstile(secret, token),
  }
}

export default {
  fetch(request, env, ctx) {
    return route(request, env, ctx, deps(env))
  },

  scheduled(controller, env, ctx) {
    ctx.waitUntil(
      sendDigest(env, (since) => ledger(env).questionsSince(since), controller.scheduledTime),
    )
  },
} satisfies ExportedHandler<Env>
