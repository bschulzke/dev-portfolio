import { describe, it, expect } from 'vitest'
import { createHead } from '@unhead/vue/client'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '../App.vue'
import { projects } from '../data/projects'
import { routes } from '../router'
import { prerenderPaths } from '../router/paths'

async function render(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const head = createHead()
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router, head] } })
  await flushPromises()
  return { wrapper, head }
}

describe('App', () => {
  it.each(prerenderPaths)('renders %s with one h1 and no placeholders', async (path) => {
    const { wrapper } = await render(path)
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.html()).not.toContain('__todo__')
    expect(wrapper.find('main#main').exists()).toBe(true)
  })

  it('renders each case study from its data', async () => {
    for (const project of projects) {
      const { wrapper } = await render(`/projects/${project.slug}`)
      expect(wrapper.find('h1').text()).toBe(project.headline)
    }
  })

  it('shows the not-found page for an unknown project slug', async () => {
    const { wrapper } = await render('/projects/no-such-project')
    expect(wrapper.find('h1').text()).toBe('Page not found')
  })

  it('shows the not-found page for an unknown path', async () => {
    const { wrapper } = await render('/nope')
    expect(wrapper.find('h1').text()).toBe('Page not found')
  })

  it('always links to the acting site in the footer', async () => {
    const { wrapper } = await render('/')
    const link = wrapper.find('footer a[href="https://benschulzke.com"]')
    expect(link.text()).toBe('Also: acting →')
  })
})
