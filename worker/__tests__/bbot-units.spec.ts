// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'

import {
  DAILY_BUDGET_NANO,
  MAX_HISTORY_CHARS,
  MONTHLY_CAP_USD,
  PRICE_TIER_LIMIT_TOKENS,
} from '../bbot/config'
import { buildDigest } from '../bbot/digest'
import { allProjects } from '../../src/data/projects'
import { knowledgeDocument, knowledgeLines, SYSTEM_INSTRUCTIONS } from '../bbot/knowledge'
import { costNano, inputTokenUpperBound, worstCaseNano } from '../bbot/request'
import { issueSession, verifySession } from '../bbot/session'
import { SITEVERIFY_URL, verifyTurnstile } from '../bbot/turnstile'

const KEY = 'k'.repeat(32)

describe('budget arithmetic', () => {
  it('keeps 31 days at the daily budget under the monthly cap', () => {
    expect(DAILY_BUDGET_NANO).toBe(160_000_000)
    expect(DAILY_BUDGET_NANO * 31).toBeLessThan(MONTHLY_CAP_USD * 1e9)
  })

  it('prices usage per token class', () => {
    // 1M of each class: $0.10 + $0.125 + $0.01 + $0.50.
    const m = 1_000_000
    expect(
      costNano({
        input_tokens: m,
        cache_creation_input_tokens: m,
        cache_read_input_tokens: m,
        output_tokens: m,
      }),
    ).toBe(735_000_000)
  })

  it('keeps the largest possible request inside the cheaper price tier', () => {
    const longest = [{ role: 'user' as const, content: '\u{1F600}'.repeat(MAX_HISTORY_CHARS / 2) }]
    const bound = inputTokenUpperBound(SYSTEM_INSTRUCTIONS + knowledgeDocument(), longest)
    expect(bound).toBeLessThan(PRICE_TIER_LIMIT_TOKENS)
    // And one worst-case request is a small share of a day's budget.
    expect(worstCaseNano(bound)).toBeLessThan(DAILY_BUDGET_NANO / 10)
  })
})

describe('knowledge document', () => {
  const doc = knowledgeDocument()

  it('is large enough to cache (512 tokens minimum) and deterministic', () => {
    expect(doc.length).toBeGreaterThan(4 * 512)
    expect(knowledgeDocument()).toBe(doc)
  })

  it.each(allProjects.filter((p) => !p.published).map((p) => [p.slug, p] as const))(
    'leaves out unpublished %s, which has no page to point visitors to',
    (slug, p) => {
      expect(doc).not.toContain(`/projects/${slug}`)
      expect(doc).not.toContain(p.headline)
    },
  )

  it('contains no placeholders', () => {
    expect(doc).not.toContain('__todo__')
    for (const { text } of knowledgeLines()) expect(text.trim()).not.toBe('')
  })

  it.each(['kernel.ts', 'consolidation.ts', 'agent/consolidation', '.env', 'discord-state'])(
    'never mentions %s',
    (term) => {
      expect(doc).not.toContain(term)
    },
  )

  it('carries the instructions that keep B-Bot grounded', () => {
    expect(SYSTEM_INSTRUCTIONS).toContain('third person')
    expect(SYSTEM_INSTRUCTIONS).toContain('Answer only from the knowledge document')
  })
})

describe('session tokens', () => {
  it('round-trips an unexpired token', async () => {
    const { token, session } = await issueSession(KEY, 1000, 60)
    expect(await verifySession(KEY, token, 1059)).toEqual(session)
    expect(await verifySession(KEY, token, 1060)).toBeUndefined()
  })

  it('rejects another key, garbage and extra segments', async () => {
    const { token } = await issueSession(KEY, 1000, 60)
    expect(await verifySession('x'.repeat(32), token, 1000)).toBeUndefined()
    expect(await verifySession(KEY, 'garbage', 1000)).toBeUndefined()
    expect(await verifySession(KEY, `${token}.extra`, 1000)).toBeUndefined()
  })

  it('refuses a short signing key', async () => {
    await expect(issueSession('short', 0, 60)).rejects.toThrow(/at least 32/)
  })
})

describe('verifyTurnstile', () => {
  it('posts the secret and token, not the IP, and trusts only success: true', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ success: true }))
    expect(await verifyTurnstile('secret', 'tok', fetcher)).toBe(true)
    const [url, init] = fetcher.mock.calls[0]!
    expect(url).toBe(SITEVERIFY_URL)
    expect(JSON.parse(init!.body as string)).toEqual({ secret: 'secret', response: 'tok' })
  })

  it.each([
    ['a failure', async () => Response.json({ success: false })],
    ['an HTTP error', async () => new Response('', { status: 500 })],
    ['a network error', async () => Promise.reject(new Error('down'))],
  ])('fails closed on %s', async (_name, impl) => {
    expect(await verifyTurnstile('secret', 'tok', vi.fn<typeof fetch>(impl))).toBe(false)
  })

  it('rejects empty and oversized tokens without a request', async () => {
    const fetcher = vi.fn<typeof fetch>()
    expect(await verifyTurnstile('s', '', fetcher)).toBe(false)
    expect(await verifyTurnstile('s', 'x'.repeat(2049), fetcher)).toBe(false)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

describe('buildDigest', () => {
  it('lists each question with its cost and a total', () => {
    const now = Date.UTC(2026, 11, 7, 15)
    const { subject, text } = buildDigest(
      [
        {
          ts_ms: Date.UTC(2026, 11, 3, 9, 30),
          question: 'What   is\nthe timer?',
          turn: 1,
          outcome: 'answered',
          input_tokens: 40,
          cache_write_tokens: 0,
          cache_read_tokens: 6000,
          output_tokens: 80,
          cost_nano: 104_000,
        },
      ],
      now - 7 * 86_400_000,
      now,
    )
    expect(subject).toBe('B-Bot weekly: 1 question, $0.00')
    expect(text).toContain('2026-12-03 09:30 UTC · turn 1 · answered · $0.0001')
    expect(text).toContain('  What is the timer?')
    expect(text).toContain('1 question, $0.0001 in total')
  })
})

describe('B-Bot knowledge privacy', () => {
  // The Clearing's identity kernel, data directory, consolidation prompt and env
  // files never reach B-Bot. The data files are checked in src/data; this checks
  // what B-Bot is actually given, in case the knowledge builder adds anything.
  it('names none of The Clearing’s private files', () => {
    const given = `${SYSTEM_INSTRUCTIONS}\n${knowledgeDocument()}`
    for (const word of ['kernel.ts', 'consolidation.ts', '.env']) expect(given).not.toContain(word)
    // A path into The Clearing's data/ directory, however it's quoted (the
    // site's own src/data isn't one).
    expect(given).not.toMatch(/(?<!src\/)\bdata\//)
  })
})
