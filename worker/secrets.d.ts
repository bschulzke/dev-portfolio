// Secrets set with `wrangler secret put` (or .dev.vars locally), plus the
// local-only BBOT_MOCK flag, merged into the generated Env. Optional, because
// every handler checks for the ones it needs and refuses to run without them.
interface Env {
  ANTHROPIC_API_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  SESSION_SIGNING_KEY?: string
  /** Where the weekly digest goes. A secret, so no personal address is in the repo. */
  DIGEST_TO?: string
  /**
   * Not a secret: "true" turns on mock mode (worker/bbot/mock.ts), on a
   * loopback host only. Set it in .dev.vars or e2e/worker.env, never in
   * wrangler.jsonc; on the deployed Worker it is ignored and logged.
   */
  BBOT_MOCK?: string
}
