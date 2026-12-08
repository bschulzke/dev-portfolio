// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'

import { about } from '../about'
import { allProjects, findProject, projects } from '../projects'
import { resume } from '../resume'
import { prerenderPaths, projectPath, sitemapPaths } from '../../router/paths'
import { site } from '../site'
import { collectTodos, filled, filledItems, isFilled, todo } from '../todo'

const unpublished = allProjects.filter((p) => !p.published)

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
  it('are in the agreed order', () => {
    expect(allProjects.map((p) => p.slug)).toEqual([
      'loop-timer',
      'the-clearing',
      'benschulzke-com',
      'b-bot',
      'connect-4',
    ])
  })

  it('have unique, URL-safe slugs', () => {
    const slugs = allProjects.map((p) => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it.each(allProjects.map((p) => [p.slug, p] as const))(
    '%s fills every field a case study cannot render without',
    (_slug, p) => {
      expect(p.name).not.toBe('')
      expect(p.headline).not.toBe('')
      expect(p.summary).not.toBe('')
      expect(p.stack.length).toBeGreaterThan(0)
    },
  )

  it('each say explicitly whether they are published', () => {
    for (const { slug, published } of allProjects) {
      expect({ slug, type: typeof published }).toEqual({ slug, type: 'boolean' })
    }
  })

  it('keep each “AI was wrong” story on its own project: B-Bot’s is still Ben’s to write', () => {
    // A bulk edit once copied Connect 4’s story into B-Bot’s page.
    const bbot = allProjects.find((p) => p.slug === 'b-bot')!
    expect(collectTodos(bbot).map((t) => t.path)).toContain('howIBuiltIt.aiWasWrong')
  })

  it('feature the timer, B-Bot and Connect 4 on the home page, in that order', () => {
    // B-Bot replaced The Clearing: one LLM project on Home, and the one visitors can try.
    expect(projects.filter((p) => p.featured).map((p) => p.slug)).toEqual([
      'loop-timer',
      'b-bot',
      'connect-4',
    ])
  })

  describe('Connect 4', () => {
    const c4 = allProjects.find((p) => p.slug === 'connect-4')!

    it('is published and featured on the home page; the acting site no longer is', () => {
      expect(c4.published).toBe(true)
      expect(c4.featured).toBe(true)
      expect(allProjects.find((p) => p.slug === 'benschulzke-com')?.featured).toBe(false)
    })

    it('embeds the deployed game in its Minimalist theme, with a full-screen link', () => {
      expect(filled(c4.media)).toEqual(
        expect.objectContaining({
          kind: 'embed',
          src: 'https://bschulzke.github.io/connect-4-vue/?theme=minimal',
          fullScreenHref: 'https://bschulzke.github.io/connect-4-vue/?theme=minimal',
        }),
      )
    })

    it('embeds only a page that the Content-Security-Policy lets this site frame', () => {
      const headers = readFileSync(
        fileURLToPath(new URL('../../../public/_headers', import.meta.url)),
        'utf8',
      )
      const csp = /Content-Security-Policy: (.*)/.exec(headers)![1]!
      const frameSrc = /(?:^|;\s*)frame-src ([^;]*)/.exec(csp)![1]!.split(/\s+/)
      const media = filled(c4.media)!
      expect(frameSrc.some((source) => media.src.startsWith(source))).toBe(true)
    })

    it('has every section written, “AI was wrong” included', () => {
      expect(collectTodos(c4).map((t) => t.path)).toEqual([])
    })
  })

  describe.each(unpublished.map((p) => [p.slug, p] as const))('unpublished %s', (slug, p) => {
    const path = projectPath(slug)

    it('is left out of the listed projects and has no case-study page', () => {
      expect(projects.map((q) => q.slug)).not.toContain(slug)
      expect(findProject(slug)).toBeUndefined()
    })

    it('is not prerendered or in the sitemap', () => {
      expect(prerenderPaths).not.toContain(path)
      expect(sitemapPaths).not.toContain(path)
    })

    it('is not named in the Projects page description', () => {
      expect(site.pages.projects.description).not.toContain(p.name)
    })
  })

  it('never embed the live timer app', () => {
    const timer = allProjects.find((p) => p.slug === 'loop-timer')
    const media = filled(timer?.media)
    expect(media?.kind).not.toBe('embed')
  })

  it('shows the timer’s sync recording under Real-time sync, not as page-level media', () => {
    const timer = allProjects.find((p) => p.slug === 'loop-timer')!
    expect(timer.media).toBeUndefined()
    const sync = timer.stories.find((s) => s.title === 'Real-time sync')
    expect(sync?.excerpts).toEqual([
      expect.objectContaining({ type: 'video', src: '/videos/loop-timer-sync.mp4' }),
    ])
  })
})

describe('about', () => {
  it('has its bio and acting line filled in', () => {
    expect(filled(about.bio)?.length).toBe(4)
    expect(filled(about.acting)).toBeDefined()
  })

  it('sends readers on to a published case study, then the resume and email', () => {
    expect(about.nextSteps.primary.href).toBe(projectPath('the-clearing'))
    expect(findProject('the-clearing')).toBeDefined()
    expect(prerenderPaths).toContain(about.nextSteps.primary.href)
    expect(about.nextSteps.secondary.map((l) => l.href)).toEqual([
      '/resume',
      `mailto:${filled(site.email)}`,
    ])
  })

  // The bio names these employers; the resume must list them too.
  it.each(['Beast Code', 'Gadzoom'])('names %s, which the resume lists', (organization) => {
    expect((filled(about.bio) ?? []).join(' ')).toContain(organization)
    const resumeOrgs = (filled(resume.experience) ?? []).map((e) => e.organization)
    expect(resumeOrgs).toContain(organization)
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
    const clearing = allProjects.find((p) => p.slug === 'the-clearing')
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

  it('nothing on The Clearing page is sourced from a private file', () => {
    // Private, but quotable: what an excerpt's, story's or deep dive's source
    // path must never be (the kernel, the data directory, env files and the
    // consolidation prompt).
    const privatePaths = [
      /(^|\/)kernel\.ts$/,
      /^(\.\/)?data\//,
      /(^|\/)\.env/,
      /(^|\/)consolidation\.ts$/,
    ]
    const clearing = allProjects.find((p) => p.slug === 'the-clearing')
    const dive = filled(clearing?.deepDive)
    const stories = [
      ...(dive ? [dive] : []),
      ...(clearing?.stories ?? []),
      ...(clearing?.features ?? []),
    ]
    const blocks = [...(filled(dive?.body) ?? []), ...stories.flatMap((s) => s.excerpts ?? [])]
    const paths = [
      ...stories.flatMap((s) => (s.source ? [s.source.path] : [])),
      ...blocks.flatMap((b) => (b.type === 'code' && b.source ? [b.source.path] : [])),
    ]
    expect(paths.length).toBeGreaterThan(0)
    for (const path of paths) {
      for (const pattern of privatePaths) expect(path, `sourced from ${path}`).not.toMatch(pattern)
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
