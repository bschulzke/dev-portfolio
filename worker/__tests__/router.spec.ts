// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, it, expect, vi } from 'vitest'

import type { LoggedQuestion } from '../bbot/ledger-core'
import { route, sendDigest, type DigestEnv } from '../router'
import { securityHeaders } from '../security-headers'
import { NOW_MS, setup } from './support/fakes'

describe('router', () => {
  it.each(['/api', '/api/anything/else', '/api/chat/extra'])(
    'returns 404 JSON for unknown API path %s without touching assets',
    async (path) => {
      const t = setup()
      const res = await route(new Request(`https://example.test${path}`), t.env, t.ctx, t.deps)
      expect(res.status).toBe(404)
      expect(res.headers.get('Content-Type')).toContain('application/json')
      expect(res.headers.get('Cache-Control')).toBe('no-store')
      expect(await res.json()).toEqual({ error: 'not_found' })
      expect(t.assets).not.toHaveBeenCalled()
    },
  )

  it('sets the security headers on API responses', async () => {
    const t = setup()
    const res = await route(new Request('https://example.test/api/chat'), t.env, t.ctx, t.deps)
    expect(res.status).toBe(405)
    for (const [name, value] of Object.entries(securityHeaders)) {
      expect(res.headers.get(name)).toBe(value)
    }
  })

  it('passes non-API paths to the assets binding', async () => {
    const t = setup()
    const res = await route(new Request('https://example.test/apiary'), t.env, t.ctx, t.deps)
    expect(t.assets).toHaveBeenCalledOnce()
    expect(await res.text()).toBe('asset')
  })
})

describe('sendDigest', () => {
  function digestEnv(to?: string) {
    const send = vi.fn<DigestEnv['EMAIL']['send']>(async () => ({}))
    const env: DigestEnv = { DIGEST_TO: to, DIGEST_FROM: 'b-bot@benschulzke.com', EMAIL: { send } }
    return { env, send }
  }

  it('emails the past week of questions to DIGEST_TO', async () => {
    const { env, send } = digestEnv('ben@example.test')
    const since = vi.fn<(sinceMs: number) => Promise<LoggedQuestion[]>>(async () => [])
    await sendDigest(env, since, NOW_MS)
    expect(since).toHaveBeenCalledWith(NOW_MS - 7 * 24 * 60 * 60 * 1000)
    expect(send).toHaveBeenCalledOnce()
    const message = send.mock.calls[0]![0]
    expect(message.to).toBe('ben@example.test')
    expect(message.from).toEqual({ email: 'b-bot@benschulzke.com', name: 'B-Bot' })
    expect(message.subject).toBe('B-Bot weekly: 0 questions, $0.00')
  })

  it('sends nothing when DIGEST_TO is not set', async () => {
    const { env, send } = digestEnv(undefined)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await sendDigest(env, async () => [], NOW_MS)
    expect(send).not.toHaveBeenCalled()
  })
})

describe('public/_headers', () => {
  const file = readFileSync(
    fileURLToPath(new URL('../../public/_headers', import.meta.url)),
    'utf8',
  )

  function block(pattern: string): Record<string, string> {
    const lines = file.split(/\r?\n/)
    const start = lines.indexOf(pattern)
    expect(start, `no ${pattern} block`).toBeGreaterThanOrEqual(0)
    const headers: Record<string, string> = {}
    for (const line of lines.slice(start + 1)) {
      if (!/^\s+\S/.test(line)) break
      const i = line.indexOf(':')
      headers[line.slice(0, i).trim()] = line.slice(i + 1).trim()
    }
    return headers
  }

  it('matches the headers the Worker sets on API responses', () => {
    expect(block('/*')).toEqual(securityHeaders)
  })

  it('uses HSTS for one year, without preload', () => {
    expect(block('/*')['Strict-Transport-Security']).toBe('max-age=31536000')
  })

  describe('Content-Security-Policy', () => {
    const directives = (): Map<string, string[]> =>
      new Map(
        block('/*')
          ['Content-Security-Policy']!.split(';')
          .map((d) => d.trim().split(/\s+/))
          .filter((parts) => parts[0])
          .map(([name, ...sources]) => [name!, sources]),
      )

    it('frames only Cloudflare’s human check and the Connect 4 game', () => {
      expect(directives().get('frame-src')).toEqual([
        'https://challenges.cloudflare.com',
        'https://bschulzke.github.io/connect-4-vue/',
      ])
    })

    it('allows the game’s path only, never all of github.io, any host or a scheme', () => {
      const frameSrc = directives().get('frame-src')!
      for (const broad of [
        '*',
        'https:',
        'http:',
        'data:',
        'blob:',
        "'self'",
        'https://bschulzke.github.io',
        'https://bschulzke.github.io/',
        'https://*.github.io',
      ]) {
        expect(frameSrc).not.toContain(broad)
      }
      // Apart from Turnstile's own origin, every source must be a host plus a non-empty path ending
      // in "/": that matches only the directory, not a sibling like /connect-4-vue-evil/ or the
      // whole host.
      for (const source of frameSrc) {
        if (source === 'https://challenges.cloudflare.com') continue
        expect(source).toMatch(/^https:\/\/[a-z0-9.-]+\/[^*\s/][^*\s]*\/$/)
      }
    })

    it('still lets no other site frame this one', () => {
      expect(directives().get('frame-ancestors')).toEqual(["'none'"])
      expect(block('/*')['X-Frame-Options']).toBe('DENY')
    })

    it('loads scripts only from this site and Cloudflare’s human check', () => {
      expect(directives().get('script-src')).toEqual([
        "'self'",
        'https://challenges.cloudflare.com',
      ])
      expect(directives().get('default-src')).toEqual(["'self'"])
    })
  })

  it('caches hashed assets immutably', () => {
    expect(block('/assets/*')['Cache-Control']).toBe('public, max-age=31536000, immutable')
  })
})
