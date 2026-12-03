// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'

import { projects } from '../projects'
import { site } from '../site'
import { collectTodos, filled, filledItems, isFilled, todo } from '../todo'

describe('todo helpers', () => {
  it('treats placeholders as unfilled', () => {
    expect(isFilled(todo('x'))).toBe(false)
    expect(isFilled('value')).toBe(true)
    expect(isFilled('')).toBe(true)
    expect(filled(todo('x'))).toBeUndefined()
    expect(filledItems(['a', todo('x'), 'b'])).toEqual(['a', 'b'])
  })

  it('collects placeholders with their paths', () => {
    const data = { a: todo('one'), b: [{ c: todo('two') }, 'ok'], d: 'ok' }
    expect(collectTodos(data)).toEqual([
      { path: 'a', note: 'one' },
      { path: 'b[0].c', note: 'two' },
    ])
  })
})

describe('projects', () => {
  it('are in the order CLAUDE.md specifies', () => {
    expect(projects.map((p) => p.slug)).toEqual([
      'loop-timer',
      'the-clearing',
      'benschulzke-com',
      'connect-4',
    ])
  })

  it('have unique, URL-safe slugs', () => {
    const slugs = projects.map((p) => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it.each(projects.map((p) => [p.slug, p] as const))(
    '%s fills every field a case study cannot render without',
    (_slug, p) => {
      expect(p.name).not.toBe('')
      expect(p.headline).not.toBe('')
      expect(p.summary).not.toBe('')
      expect(p.stack.length).toBeGreaterThan(0)
    },
  )

  it('never embed the live timer app', () => {
    const timer = projects.find((p) => p.slug === 'loop-timer')
    const media = filled(timer?.media)
    expect(media?.kind).not.toBe('embed')
  })
})

describe('site', () => {
  it('uses the positioning line from CLAUDE.md as the home meta description', () => {
    expect(site.positioning).toBe(
      'Full-stack engineer building reliable web apps and LLM-powered systems.',
    )
    expect(site.pages.home.description).toBe(site.positioning)
  })

  it('has a unique title for every page', () => {
    const titles = Object.values(site.pages).map((p) => p.title)
    expect(new Set(titles).size).toBe(titles.length)
  })
})

describe('privacy', () => {
  // The Clearing's identity kernel, its data directory, consolidation prompt and
  // env files must never be referenced from site content.
  const forbidden = ['kernel.ts', 'consolidation.ts', '.env']
  const dataDir = fileURLToPath(new URL('..', import.meta.url))

  it('every source reference on The Clearing page is marked private, so none is linked', () => {
    const clearing = projects.find((p) => p.slug === 'the-clearing')
    const dive = filled(clearing?.deepDive)
    const blocks = [
      ...(filled(dive?.body) ?? []),
      ...[...(clearing?.stories ?? []), ...(clearing?.features ?? [])].flatMap(
        (s) => s.excerpts ?? [],
      ),
    ]
    const sources = blocks.flatMap((b) => (b.type === 'code' && b.source ? [b.source] : []))
    expect(sources.length).toBeGreaterThan(0)
    // Path included so a failure names the excerpt.
    for (const { path, private: isPrivate } of sources) {
      expect({ path, isPrivate }).toEqual({ path, isPrivate: true })
    }
  })

  it('no data file names a private file of The Clearing', () => {
    const files = readdirSync(dataDir).filter((f) => f.endsWith('.ts'))
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = readFileSync(join(dataDir, file), 'utf8')
      for (const word of forbidden) expect(text, `${file} contains ${word}`).not.toContain(word)
    }
  })
})
