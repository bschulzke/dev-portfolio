import { describe, it, expect, vi } from 'vitest'
import { createHead } from '@unhead/vue/client'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import type { Project } from '@/data/types'

vi.mock('@/data/projects', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/data/projects')>()
  const make = (slug: string, published: boolean, stack: string[]) =>
    ({
      slug,
      name: `Project ${slug}`,
      featured: false,
      published,
      headline: `Headline ${slug}`,
      summary: `Summary ${slug}`,
      stack,
    }) as unknown as Project
  const allProjects = [
    make('alpha', true, ['Vue 3', 'TypeScript', 'Docker']),
    make('bravo', true, ['TypeScript', 'Node 22']),
    make('charlie', true, ['Vue 3', 'Node 22', 'TypeScript']),
    make('delta', true, ['Vue']),
    make('hidden', false, ['Rust', 'Docker']),
  ]
  return {
    ...original,
    allProjects,
    projects: allProjects.filter((p) => p.published),
    findProject: (slug: string) => allProjects.find((p) => p.slug === slug),
  }
})

import ProjectsView from '@/views/ProjectsView.vue'
import { routes } from '@/router'

async function mountView() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/projects')
  await router.isReady()
  const wrapper = mount(ProjectsView, { global: { plugins: [router, createHead()] } })
  await flushPromises()
  return wrapper
}

const tagGroup = (w: VueWrapper) => w.find('[role="group"][aria-label="Filter by technology"]')
const activeGroup = (w: VueWrapper) => w.find('[role="group"][aria-label="Active filters"]')
const tagNames = (w: VueWrapper) =>
  tagGroup(w)
    .findAll('button')
    .map((b) => b.text().trim())
const tag = (w: VueWrapper, name: string) => {
  const b = tagGroup(w)
    .findAll('button')
    .find((x) => x.text().trim() === name)
  if (!b) throw new Error(`no tag button "${name}"`)
  return b
}
const removeButtons = (w: VueWrapper) =>
  w.findAll('button').filter((b) => /^remove\b/i.test(b.text().trim()))
const removeFor = (w: VueWrapper, name: string) => {
  const b = activeGroup(w)
    .findAll('button')
    .find((x) => x.text().trim() === `Remove ${name}`)
  if (!b) throw new Error(`no remove button for "${name}"`)
  return b
}
const resetButton = (w: VueWrapper) =>
  w.findAll('button').find((b) => b.text().trim() === 'Reset filters')
const shown = (w: VueWrapper) =>
  w
    .findAll('article')
    .map((a) => a.text())
    .map((t) => /Project (\w+)/.exec(t)?.[1])
    .sort()
const status = (w: VueWrapper) => w.find('[role="status"]').text()

describe('Projects tech filter', () => {
  it('[TECH-1] shows one tag per distinct tech of published projects, none selected, all projects listed', async () => {
    const w = await mountView()
    expect(tagNames(w).sort()).toEqual(['Docker', 'Node 22', 'TypeScript', 'Vue', 'Vue 3'])
    expect(tagNames(w)).not.toContain('Rust')
    for (const b of tagGroup(w).findAll('button'))
      expect(b.attributes('aria-pressed')).toBe('false')
    expect(shown(w)).toEqual(['alpha', 'bravo', 'charlie', 'delta'])
    expect(removeButtons(w)).toHaveLength(0)
  })

  it('[TECH-2] clicking a tag shows only projects whose stack has it, and marks it pressed', async () => {
    const w = await mountView()
    await tag(w, 'TypeScript').trigger('click')
    expect(shown(w)).toEqual(['alpha', 'bravo', 'charlie'])
    expect(tag(w, 'TypeScript').attributes('aria-pressed')).toBe('true')
    expect(tag(w, 'Docker').attributes('aria-pressed')).toBe('false')
  })

  it('[TECH-2] matches whole technology names, not substrings', async () => {
    const w = await mountView()
    await tag(w, 'Vue').trigger('click')
    expect(shown(w)).toEqual(['delta'])
    await tag(w, 'Vue').trigger('click')
    await tag(w, 'Vue 3').trigger('click')
    expect(shown(w)).toEqual(['alpha', 'charlie'])
  })

  it('[TECH-3] several tags require all of them', async () => {
    const w = await mountView()
    await tag(w, 'Vue 3').trigger('click')
    expect(shown(w)).toEqual(['alpha', 'charlie'])
    await tag(w, 'TypeScript').trigger('click')
    expect(shown(w)).toEqual(['alpha', 'charlie'])
    await tag(w, 'Docker').trigger('click')
    expect(shown(w)).toEqual(['alpha'])
  })

  it('[TECH-3] tags that no single project shares together match nothing', async () => {
    const w = await mountView()
    await tag(w, 'Node 22').trigger('click')
    await tag(w, 'Docker').trigger('click')
    expect(shown(w)).toEqual([])
  })

  it('[TECH-4] the Remove button drops just that tag and widens the list', async () => {
    const w = await mountView()
    await tag(w, 'Vue 3').trigger('click')
    await tag(w, 'Docker').trigger('click')
    expect(shown(w)).toEqual(['alpha'])
    expect(removeButtons(w)).toHaveLength(2)
    await removeFor(w, 'Docker').trigger('click')
    expect(tag(w, 'Docker').attributes('aria-pressed')).toBe('false')
    expect(tag(w, 'Vue 3').attributes('aria-pressed')).toBe('true')
    expect(shown(w)).toEqual(['alpha', 'charlie'])
    expect(removeButtons(w)).toHaveLength(1)
  })

  it('[TECH-4] clicking a pressed tag again removes it, keeping the others', async () => {
    const w = await mountView()
    await tag(w, 'Vue 3').trigger('click')
    await tag(w, 'Node 22').trigger('click')
    expect(shown(w)).toEqual(['charlie'])
    await tag(w, 'Node 22').trigger('click')
    expect(tag(w, 'Node 22').attributes('aria-pressed')).toBe('false')
    expect(tag(w, 'Vue 3').attributes('aria-pressed')).toBe('true')
    expect(shown(w)).toEqual(['alpha', 'charlie'])
  })

  it('[TECH-5] Reset filters clears everything and then disappears', async () => {
    const w = await mountView()
    expect(resetButton(w)).toBeUndefined()
    await tag(w, 'Vue 3').trigger('click')
    await tag(w, 'Docker').trigger('click')
    await resetButton(w)!.trigger('click')
    for (const b of tagGroup(w).findAll('button'))
      expect(b.attributes('aria-pressed')).toBe('false')
    expect(shown(w)).toEqual(['alpha', 'bravo', 'charlie', 'delta'])
    expect(resetButton(w)).toBeUndefined()
    expect(removeButtons(w)).toHaveLength(0)
  })

  it('[TECH-6] the status announces counts, and says so when nothing matches', async () => {
    const w = await mountView()
    expect(status(w)).toMatch(/Showing 4 of 4 projects/)
    await tag(w, 'Vue 3').trigger('click')
    expect(status(w)).toMatch(/Showing 2 of 4 projects/)
    await tag(w, 'Node 22').trigger('click')
    await tag(w, 'Docker').trigger('click')
    expect(shown(w)).toEqual([])
    expect(status(w)).toMatch(/no projects/i)
    expect(resetButton(w)).toBeDefined()
  })

  it('[TECH-7] every control is a native button with a text name, in labelled groups', async () => {
    const w = await mountView()
    expect(tagGroup(w).exists()).toBe(true)
    await tag(w, 'Vue 3').trigger('click')
    expect(activeGroup(w).exists()).toBe(true)
    const controls = [
      ...tagGroup(w).findAll('button'),
      ...activeGroup(w).findAll('button'),
      resetButton(w)!,
    ]
    expect(controls.length).toBeGreaterThan(5)
    for (const c of controls) {
      expect(c.element.tagName).toBe('BUTTON')
      expect(c.text().trim().length).toBeGreaterThan(0)
      expect(c.attributes('type')).toBe('button')
    }
  })
})
