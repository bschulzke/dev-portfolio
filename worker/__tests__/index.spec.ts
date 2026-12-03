// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, it, expect, vi } from 'vitest'

import worker, { type Env } from '../index'
import { securityHeaders } from '../security-headers'

function makeEnv() {
  const fetch = vi.fn<Env['ASSETS']['fetch']>(async () => new Response('asset', { status: 200 }))
  const env: Env = { ASSETS: { fetch } }
  return { env, fetch }
}

describe('worker', () => {
  it.each(['/api/chat', '/api', '/api/anything/else'])(
    'returns 501 JSON for %s without touching assets',
    async (path) => {
      const { env, fetch } = makeEnv()
      const res = await worker.fetch(new Request(`https://example.test${path}`), env)
      expect(res.status).toBe(501)
      expect(res.headers.get('Content-Type')).toContain('application/json')
      expect(res.headers.get('Cache-Control')).toBe('no-store')
      expect(await res.json()).toEqual({ error: 'not_implemented' })
      expect(fetch).not.toHaveBeenCalled()
    },
  )

  it('sets the security headers on API responses', async () => {
    const { env } = makeEnv()
    const res = await worker.fetch(new Request('https://example.test/api/chat'), env)
    for (const [name, value] of Object.entries(securityHeaders)) {
      expect(res.headers.get(name)).toBe(value)
    }
  })

  it('passes non-API paths to the assets binding', async () => {
    const { env, fetch } = makeEnv()
    const res = await worker.fetch(new Request('https://example.test/apiary'), env)
    expect(fetch).toHaveBeenCalledOnce()
    expect(await res.text()).toBe('asset')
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

  it('caches hashed assets immutably', () => {
    expect(block('/assets/*')['Cache-Control']).toBe('public, max-age=31536000, immutable')
  })
})
