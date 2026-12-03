// Secrets set with `wrangler secret put` (or .dev.vars locally), merged into
// the generated Env. Optional, because every handler checks for them and
// refuses to run without them.
interface Env {
  ANTHROPIC_API_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  SESSION_SIGNING_KEY?: string
  /** Where the weekly digest goes. A secret, so no personal address is in the repo. */
  DIGEST_TO?: string
}
