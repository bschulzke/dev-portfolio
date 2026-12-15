import { describe, it, expect } from 'vitest'
import { createHead } from '@unhead/vue/client'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { allProjects, projects } from '@/data/projects'
import { routes } from '@/router'
import ProjectsView from '@/views/ProjectsView.vue'

describe('Projects tech filter with the real data', () => {
  it('[TECH-1] the tags are exactly the distinct stack entries of the published projects', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/projects')
    await router.isReady()
    const w = mount(ProjectsView, { global: { plugins: [router, createHead()] } })
    await flushPromises()
    const expected = [...new Set(allProjects.filter((p) => p.published).flatMap((p) => p.stack))]
    const tags = w
      .find('[role="group"][aria-label="Filter by technology"]')
      .findAll('button')
      .map((b) => b.text().trim())
    expect(expected.length).toBeGreaterThan(0)
    expect(tags.sort()).toEqual(expected.sort())
    expect(w.findAll('article')).toHaveLength(projects.length)
  })
})
