import type { BBot } from './types.ts'

const limits = { maxQuestionChars: 500, maxTurns: 10, maxHistoryChars: 12_000 }

// B-Bot shows on the site only when status is 'live' and the Turnstile site key
// is filled in. Set status back to 'planned' to hide it: the launcher, the
// footer link and its project page (src/data/projects.ts) all go.
export const bbot: BBot = {
  status: 'live',
  label:
    'B-Bot is an AI assistant that answers questions about Ben. It can be wrong — check the pages or email Ben.',
  grounding: [
    'It answers only from a knowledge document generated at build time from the same data files that render this site’s pages, so every fact it can give also exists on a normal page.',
    'If the answer isn’t in that document, it says so and points to the relevant page or to Ben’s email. It does not guess about Ben.',
    'It stays on topic, politely declines anything else, and has no tools.',
    'It uses a small, inexpensive Claude model with prompt caching for the knowledge document, and streams its replies.',
  ],
  privacy:
    'Questions asked to B-Bot are logged for review and kept for 30 days, without IP addresses or other identifiers.',
  limits,
  // Public by design: Turnstile site keys are sent to every browser.
  turnstileSiteKey: '0x4AAAAAAGfFNWVDwJ39-CwQ',
}
