import { describe, it, expect } from 'vitest'

import { bbot } from '../../data/bbot'
import {
  canonicalUrl,
  htmlFileFor,
  noindexPaths,
  prerenderPaths,
  projectPath,
  sitemapPaths,
} from '../paths'

describe('paths', () => {
  it('maps paths to flat HTML files', () => {
    expect(htmlFileFor('/')).toBe('index.html')
    expect(htmlFileFor('/about')).toBe('about.html')
    expect(htmlFileFor('/projects/connect-4')).toBe('projects/connect-4.html')
    expect(htmlFileFor('/404')).toBe('404.html')
  })

  it('builds canonical URLs without a trailing slash', () => {
    expect(canonicalUrl('https://x.test', '/')).toBe('https://x.test/')
    expect(canonicalUrl('https://x.test', '/about/')).toBe('https://x.test/about')
  })

  it('keeps noindex pages out of the sitemap', () => {
    for (const p of noindexPaths) {
      expect(prerenderPaths).toContain(p)
      expect(sitemapPaths).not.toContain(p)
    }
    expect(sitemapPaths).toContain('/')
  })

  it('has no separate /b-bot page: B-Bot is a project', () => {
    expect(prerenderPaths).not.toContain('/b-bot')
  })

  it('lists the B-Bot project in the sitemap only when B-Bot is live', () => {
    expect(sitemapPaths.includes(projectPath('b-bot'))).toBe(bbot.status === 'live')
  })
})
