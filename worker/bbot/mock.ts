// Mock mode: a ModelClient that streams a fixed placeholder reply and never
// touches the network. On only when BBOT_MOCK is exactly "true" (set in
// .dev.vars and the browser tests' e2e/worker.env, never in wrangler.jsonc)
// and the request came to a loopback host, which only wrangler dev serves. So
// a BBOT_MOCK set on the deployed Worker, as a secret or a dashboard variable,
// is ignored and logged rather than putting B-Bot into mock mode.

import type { ModelClient } from './model.ts'

const MOCK_CHUNKS = ['This is a mock reply. ', 'Mock mode is on, ', 'so Anthropic was not called.']
export const MOCK_REPLY = MOCK_CHUNKS.join('')

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** True only for BBOT_MOCK set to exactly "true", on a loopback host. */
export function isMockMode(env: { BBOT_MOCK?: string }, request: Request): boolean {
  if (env.BBOT_MOCK !== 'true') return false
  if (LOOPBACK_HOSTS.has(new URL(request.url).hostname)) return true
  console.error('B-Bot: BBOT_MOCK is set outside local development; ignoring it')
  return false
}

export const mockClient: ModelClient = {
  stream() {
    return {
      async *text() {
        for (const chunk of MOCK_CHUNKS) yield chunk
      },
      final: async () => ({
        stopReason: 'end_turn',
        usage: { input_tokens: 0, output_tokens: 0 },
      }),
      started: () => false,
    }
  },
}
