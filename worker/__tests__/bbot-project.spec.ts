// The B-Bot project page states numbers that live in the Worker's config and
// in wrangler.jsonc. These checks keep the page in step with the code.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { bbot } from '../../src/data/bbot.ts'
import { allProjects } from '../../src/data/projects.ts'
import { filled } from '../../src/data/todo.ts'
import {
  DAILY_BUDGET_NANO,
  DAILY_REQUEST_LIMIT,
  LOG_RETENTION_DAYS,
  MAX_TOKENS,
  MESSAGES,
  MODEL,
  MONTHLY_CAP_USD,
  SESSION_TTL_SECONDS,
} from '../bbot/config.ts'

const project = allProjects.find((p) => p.slug === 'b-bot')!
const story = (title: string) => project.stories.find((s) => s.title === title)?.summary ?? ''
const pageText = [
  project.summary,
  ...(project.howItWorks ?? []),
  ...project.facts,
  ...project.stories.map((s) => s.summary),
].join('\n')

/** A rate limiter's per-minute limit, read from wrangler.jsonc. */
function configuredLimit(name: string): number {
  // Vitest runs from the repository root.
  const config = readFileSync('wrangler.jsonc', 'utf8')
  const line = config.split('\n').find((l) => l.includes(`"name": "${name}"`)) ?? ''
  const match = /"limit": (\d+), "period": 60/.exec(line)
  return Number(match?.[1])
}

describe('B-Bot project page', () => {
  it('exists and is published exactly when B-Bot is live', () => {
    expect(project).toBeDefined()
    expect(project.published).toBe(bbot.status === 'live')
  })

  it('says up top that it is grounded in the site and can be wrong', () => {
    expect(project.summary).toContain('It can be wrong')
    expect(project.howItWorks).toEqual(bbot.grounding)
  })

  it('covers each protection', () => {
    expect(project.stories.map((s) => s.title)).toEqual(
      expect.arrayContaining([
        'The key stays server-side',
        'Turnstile before a session starts',
        'Per-visitor rate limiting',
        'A daily budget breaker that fails closed',
        'A graceful offline mode',
      ]),
    )
  })

  it('has no deep dive yet', () => {
    expect(filled(project.deepDive)).toBeUndefined()
  })

  it('states the model, output cap and budgets the Worker uses', () => {
    expect(MODEL).toBe('claude-haiku-5-5')
    expect(pageText).toContain('Claude Haiku 5.5')
    expect(pageText).toContain(`at most ${MAX_TOKENS.toLocaleString('en-US')} output tokens`)
    expect(pageText).toContain(`$${MONTHLY_CAP_USD} a month`)
    expect(pageText).toContain(`$${(DAILY_BUDGET_NANO / 1e9).toFixed(2)} a day`)
    expect(pageText).toContain(`${DAILY_REQUEST_LIMIT} requests a day`)
    expect(story('A spend limit as the final backstop')).toContain(`$${MONTHLY_CAP_USD}`)
  })

  it('states the session length and log retention the Worker uses', () => {
    expect(SESSION_TTL_SECONDS).toBe(60 * 60)
    expect(pageText).toContain('A session lasts an hour')
    expect(pageText).toContain(`kept for ${LOG_RETENTION_DAYS} days`)
  })

  it('quotes the offline message visitors actually see', () => {
    expect(story('A graceful offline mode')).toContain(`“${MESSAGES.unavailable}”`)
  })

  it('states the rate limits configured in wrangler.jsonc', () => {
    const rate = story('Per-visitor rate limiting')
    expect(rate).toContain(`${configuredLimit('SESSION_LIMITER')} new sessions a minute`)
    expect(rate).toContain(`${configuredLimit('CHAT_LIMITER')} questions a minute`)
  })
})
