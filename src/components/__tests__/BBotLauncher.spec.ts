import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import BBotLauncher from '../BBotLauncher.vue'
import { routes } from '@/router'

// The real Turnstile script can't load here: an always-passing check stands in.
vi.mock('@/bbot/turnstile', () => ({
  siteKey: () => 'test-key',
  turnstileCheck: () => ({ token: async () => 'turnstile' }),
}))

const event = (data: unknown) => `data: ${JSON.stringify(data)}\n\n`

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) =>
      input === '/api/session'
        ? Response.json({ token: 'session' })
        : new Response(
            event({ type: 'text', text: 'See https://dev.benschulzke.com/projects/timer.' }) +
              event({ type: 'done', truncated: false }),
          ),
    ),
  )
})
afterEach(() => vi.unstubAllGlobals())

async function mountLauncher() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  const wrapper = mount(BBotLauncher, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

describe('BBotLauncher', () => {
  it('opens a labelled panel, answers, and returns focus on Escape', async () => {
    const wrapper = await mountLauncher()
    const launcher = wrapper.get('button.bbot-launcher')
    expect(launcher.attributes('aria-expanded')).toBe('false')

    await launcher.trigger('click')
    await flushPromises()
    expect(launcher.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.bbot-label').text()).toContain('It can be wrong')

    const textarea = wrapper.get('textarea')
    expect(document.activeElement).toBe(textarea.element)
    expect(textarea.attributes('maxlength')).toBe('500')

    await textarea.setValue('What did Ben build?')
    await textarea.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    const reply = wrapper.findAll('.bbot-entries li')[1]!
    expect(reply.text()).toContain('B-Bot')
    expect(reply.get('a').attributes('href')).toBe('/projects/timer')
    expect(wrapper.get('[aria-live="polite"]').text()).toContain('B-Bot: See')
    expect(wrapper.get('#bbot-hint').text()).toContain('9 questions left')

    await wrapper.get('#bbot-panel').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(launcher.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(launcher.element)
    wrapper.unmount()
  })

  it('on a phone, fits the chat to the visible area above the keyboard', async () => {
    // A phone-width screen, and a visual viewport like iOS Safari's with the
    // keyboard open: shorter than the layout viewport and scrolled down within it.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 30rem)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    const viewport = Object.assign(new EventTarget(), { height: 400, offsetTop: 300 })
    vi.stubGlobal('visualViewport', viewport)

    const wrapper = await mountLauncher()
    await wrapper.get('button.bbot-launcher').trigger('click')
    await flushPromises()
    const modal = wrapper.get('.bbot--modal').element as HTMLElement
    expect(modal.style.top).toBe('300px')
    expect(modal.style.height).toBe('400px')

    // Scrolling or resizing the visual viewport moves the chat with it.
    viewport.offsetTop = 120
    viewport.dispatchEvent(new Event('scroll'))
    viewport.height = 520
    viewport.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(modal.style.top).toBe('120px')
    expect(modal.style.height).toBe('520px')

    // Closed, the launcher goes back to its corner with no inline geometry.
    await wrapper.get('#bbot-panel').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    const root = wrapper.get('.bbot').element as HTMLElement
    expect(root.style.top).toBe('')
    expect(root.style.height).toBe('')
    wrapper.unmount()
  })

  it('links the email address in an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) =>
        input === '/api/session'
          ? Response.json({ token: 'session' })
          : Response.json(
              { error: 'unavailable', message: 'Email Ben at dev@benschulzke.com.' },
              { status: 503 },
            ),
      ),
    )
    const wrapper = await mountLauncher()
    await wrapper.get('button.bbot-launcher').trigger('click')
    await flushPromises()
    await wrapper.get('textarea').setValue('Hi')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.bbot-error a').attributes('href')).toBe('mailto:dev@benschulzke.com')
    expect(wrapper.get('textarea').element.disabled).toBe(false)
    wrapper.unmount()
  })
})
