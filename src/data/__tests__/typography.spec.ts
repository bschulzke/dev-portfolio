// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { about } from '../about'
import { bbot } from '../bbot'
import { allProjects } from '../projects'
import { resume } from '../resume'
import { site } from '../site'

// Site copy uses curly apostrophes and quotes (’ ‘ “ ”), whatever the source
// used. Straight quotes belong only to code: code blocks, inline `code` spans,
// and non-prose fields such as URLs, paths and language names.
const NON_PROSE_KEYS = new Set(['code', 'lang', 'href', 'src', 'path', 'repo', 'sha', 'slug', 'to'])

function prose(value: unknown, path: string, out: { path: string; text: string }[]) {
  if (typeof value === 'string') out.push({ path, text: value })
  else if (Array.isArray(value)) value.forEach((v, i) => prose(v, `${path}[${i}]`, out))
  else if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value)) {
      if (!NON_PROSE_KEYS.has(key)) prose(v, path ? `${path}.${key}` : key, out)
    }
  }
  return out
}

/** The text with inline `code` spans removed. */
const withoutCode = (text: string) => text.replace(/`[^`]*`/g, '')

const strings = prose({ about, bbot, projects: allProjects, resume, site }, '', [])

describe('typography', () => {
  it('finds copy to check', () => {
    expect(strings.length).toBeGreaterThan(100)
  })

  it('uses curly apostrophes and quotes in copy, never straight ones', () => {
    const straight = strings
      .filter(({ text }) => /['"]/.test(withoutCode(text)))
      .map(({ path, text }) => `${path}: ${text.slice(0, 80)}`)
    expect(straight).toEqual([])
  })
})
