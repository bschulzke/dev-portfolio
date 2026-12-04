import type { BBot } from './types.ts'

const limits = { maxQuestionChars: 500, maxTurns: 10, maxHistoryChars: 12_000 }

// B-Bot shows on the site only when status is 'live' and the Turnstile site key
// is filled in. Set status back to 'planned' to hide it: the launcher goes, and
// the page becomes noindex and leaves the sitemap.
export const bbot: BBot = {
  status: 'live',
  label:
    'B-Bot is an AI assistant that answers questions about Ben. It can be wrong — check the pages or email Ben.',
  intro:
    'B-Bot is a small chat assistant that answers questions about Ben and his work, in the third person. This page describes how it works.',
  grounding: [
    'It answers only from a knowledge document generated at build time from the same data files that render this site’s pages, so every fact it can give also exists on a normal page.',
    'If the answer isn’t in that document, it says so and points to the relevant page or to Ben’s email. It does not guess about Ben.',
    'It stays on topic, politely declines anything else, and has no tools.',
    'It uses a small, inexpensive Claude model with prompt caching for the knowledge document, and streams its replies.',
  ],
  protections: [
    {
      title: 'No key in the browser',
      detail:
        'The browser calls this site’s own /api/chat endpoint, never Anthropic. The API key exists only as a Cloudflare Worker secret.',
    },
    {
      title: 'Turnstile before a session starts',
      detail:
        'A Cloudflare Turnstile check runs before a chat session starts, and its token is verified on the server.',
    },
    {
      title: 'Per-visitor rate limiting',
      detail:
        'The Workers Rate Limiting binding slows down any one visitor. It is approximate and per-location: a speed bump, not a cap.',
    },
    {
      title: 'A global daily budget that fails closed',
      detail:
        'A Durable Object counts tokens and requests per day. Past the limit, /api/chat replies that B-Bot is done for today without calling Anthropic, and if the counter cannot be checked, the request is refused.',
    },
    {
      title: 'Per-request caps',
      detail: `Questions of at most ${limits.maxQuestionChars} characters, a low output token limit, and at most ${limits.maxTurns} questions per conversation.`,
    },
    {
      title: 'A spend limit as the final backstop',
      detail: 'B-Bot runs in its own Anthropic Console workspace with a monthly spend limit.',
    },
  ],
  privacy:
    'Questions asked to B-Bot are logged for review and kept for 30 days, without IP addresses or other identifiers.',
  limits,
  // Public by design: Turnstile site keys are sent to every browser.
  turnstileSiteKey: '0x4AAAAAAGfFNWVDwJ39-CwQ',
}
