import { test, expect, type Page } from '@playwright/test'

import { MOCK_REPLY } from '../worker/bbot/mock.ts'
import { caseStudyRoutes, waitForHydration, widths } from './support/site.ts'

// The compact sticky header and the B-Bot chat layout: full screen with chat
// bubbles on phones, a corner panel with chat bubbles on desktop.
//
// The Turnstile script is stubbed, as in bbot.spec.ts. Only the phone chat test
// goes through the real Worker (mock mode); the others answer /api/* in the
// browser, because the Worker allows 3 sessions a minute per visitor and these
// tests only check layout.

const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js*'
const TURNSTILE_STUB = `window.turnstile = {
  render(container, options) {
    setTimeout(() => options.callback('XXXX.DUMMY.TOKEN.XXXX'), 0)
    return 'stub-widget'
  },
  reset() {},
}`

const PHONE = { width: widths.phone, height: 844 }
const DESKTOP = { width: widths.desktop, height: 900 }
const longPage = caseStudyRoutes[0]!

const FAKE_REPLY = 'Ben built a loop timer, his acting site and B-Bot. See the Projects page.'
const sse = (data: unknown) => `data: ${JSON.stringify(data)}

`

async function load(page: Page, route = '/', { realWorker = false, reply = FAKE_REPLY } = {}) {
  await page.route(TURNSTILE_SCRIPT, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB }),
  )
  if (!realWorker) {
    await page.route('**/api/session', (route) => route.fulfill({ json: { token: 'layout' } }))
    await page.route('**/api/chat', (route) =>
      route.fulfill({
        contentType: 'text/event-stream',
        body: sse({ type: 'text', text: reply }) + sse({ type: 'done', truncated: false }),
      }),
    )
  }
  await page.goto(route)
  await waitForHydration(page)
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY)
const mainTop = (page: Page) =>
  page.evaluate(() => document.querySelector('main')!.getBoundingClientRect().top + window.scrollY)

async function askAndWait(page: Page, reply: string) {
  const question = page.getByLabel('Your question')
  await expect(question).toBeFocused()
  await question.fill('What did Ben build?')
  const send = page.getByRole('button', { name: 'Send' })
  await expect(send).toBeEnabled({ timeout: 15_000 })
  await send.click()
  await expect(page.locator('.bbot-entry--user')).toHaveText(/What did Ben build\?/)
  await expect(page.locator('.bbot-entry--assistant')).toContainText(reply, {
    timeout: 15_000,
  })
  await expect(page.locator('.bbot-error')).toHaveCount(0)
}

test.use({ contextOptions: { reducedMotion: 'reduce' } })

for (const [label, viewport] of [
  ['desktop', DESKTOP],
  ['phone', PHONE],
  ['small phone', { width: 360, height: 740 }],
] as const) {
  test.describe(`header, ${label}`, () => {
    test.use({ viewport })

    test('collapses into a compact sticky bar on scroll, without shifting the page', async ({
      page,
    }) => {
      await load(page, longPage)
      const header = page.locator('.site-header')
      await expect(header).not.toHaveClass(/site-header--compact/)
      const full = (await header.boundingBox())!
      const before = await mainTop(page)

      await page.evaluate(() => window.scrollTo(0, 400))
      await expect(header).toHaveClass(/site-header--compact/)
      const compact = (await header.boundingBox())!
      expect(compact.y).toBe(0)
      expect(compact.height).toBeLessThan(full.height)
      expect(await mainTop(page), 'main moved when the header collapsed').toBe(before)

      // The site name and every nav link sit inside the bar, wholly on screen, and work.
      const links = await header.getByRole('link').all()
      expect(links.length).toBeGreaterThan(1)
      for (const link of links) {
        await expect(link).toBeInViewport({ ratio: 1 })
        const box = (await link.boundingBox())!
        expect(box.y + box.height).toBeLessThanOrEqual(compact.height)
      }
      await header
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: 'About' })
        .click()
      await expect(page).toHaveURL(/\/about$/)
    })

    test('returns to full size at the top of the page', async ({ page }) => {
      await load(page, longPage)
      const header = page.locator('.site-header')
      await page.evaluate(() => window.scrollTo(0, 400))
      await expect(header).toHaveClass(/site-header--compact/)
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect(header).not.toHaveClass(/site-header--compact/)
    })
  })
}

test.describe('header, after a resize', () => {
  test.use({ viewport: DESKTOP })

  test('reserves the full header’s new height, so returning to the top doesn’t jump', async ({
    page,
  }) => {
    await load(page, longPage)
    await page.evaluate(() => window.scrollTo(0, 600))
    await expect(page.locator('.site-header')).toHaveClass(/site-header--compact/)
    // At 390 px the full header wraps onto two lines: taller than at 1280 px.
    await page.setViewportSize(PHONE)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    const compactTop = await mainTop(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.locator('.site-header')).not.toHaveClass(/site-header--compact/)
    expect(await mainTop(page)).toBe(compactTop)
  })
})

const HASH_TARGET = '#weaknesses-title'

/** Two ways to reach an in-page target: in the URL as the page loads, or scrolled to on the page. */
const reachTarget = {
  'link in the URL': async (page: Page, rootSize: string) => {
    await page.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = size
      })
    }, rootSize)
    await load(page, longPage + HASH_TARGET)
  },
  'scrolled into view': async (page: Page, rootSize: string) => {
    await load(page, longPage)
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), rootSize)
    await page.locator(HASH_TARGET).evaluate((el) => el.scrollIntoView())
  },
}

for (const [label, rootSize] of [
  ['default text size', '112.5%'],
  ['text at 200%', '225%'],
] as const) {
  test.describe(`header and in-page links, ${label}`, () => {
    test.use({ viewport: DESKTOP })

    for (const [how, reach] of Object.entries(reachTarget)) {
      test(`a ${how} lands below the compact bar`, async ({ page }) => {
        await reach(page, rootSize)
        const header = page.locator('.site-header')
        await expect(header).toHaveClass(/site-header--compact/)
        const bar = (await header.boundingBox())!
        await expect
          .poll(async () => (await page.locator(HASH_TARGET).boundingBox())!.y)
          .toBeGreaterThanOrEqual(bar.y + bar.height)
      })
    }
  })
}

test.describe('B-Bot on a phone', () => {
  test.use({ viewport: PHONE })

  test('fills the screen as a modal dialog and hides the launcher', async ({ page }) => {
    await load(page)
    await page.getByRole('button', { name: 'Ask B-Bot' }).click()
    const dialog = page.getByRole('dialog', { name: 'B-Bot' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
    await expect(page.locator('.bbot-launcher')).toBeHidden()
    await expect(page.locator('.bbot-label')).toContainText('It can be wrong')
  })

  test('locks page scrolling while open and returns focus on close', async ({ page }) => {
    await load(page, longPage)
    await page.evaluate(() => window.scrollTo(0, 300))
    // Where the page sits on screen. While the chat is open the lock pins the
    // body in place (iOS ignores overflow: hidden), so window.scrollY reads 0
    // then: the page not moving is what counts.
    const mainTop = () =>
      page.evaluate(() => document.querySelector('main')!.getBoundingClientRect().top)
    const before = await mainTop()
    await page.getByRole('button', { name: 'Ask B-Bot' }).click()
    await expect(page.getByRole('dialog', { name: 'B-Bot' })).toBeVisible()
    expect(await mainTop()).toBe(before)

    await page.mouse.move(195, 40)
    await page.mouse.wheel(0, 600)
    await page.mouse.move(195, 420)
    await page.mouse.wheel(0, 600)
    expect(await mainTop()).toBe(before)

    await page.locator('.bbot-close').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Ask B-Bot' })).toBeFocused()
    expect(await scrollY(page)).toBe(300)
    await page.mouse.wheel(0, 300)
    await expect.poll(() => scrollY(page)).toBeGreaterThan(300)
  })

  test('sends focus that escapes past either end (as from the Turnstile iframe) back round', async ({
    page,
  }) => {
    await load(page)
    await page.getByRole('button', { name: 'Ask B-Bot' }).click()
    await expect(page.getByLabel('Your question')).toBeFocused()
    await page.locator('.bbot-focus-guard').last().focus()
    await expect(page.locator('.bbot-close')).toBeFocused()
    await page.locator('.bbot-focus-guard').first().focus()
    // Send is disabled with an empty question, so the last control is the question field.
    await expect(page.getByLabel('Your question')).toBeFocused()
  })

  test('closes when a link in a reply opens another page', async ({ page }) => {
    await load(page, '/', {
      reply: 'Each project has a case study: https://dev.benschulzke.com/projects',
    })
    await page.getByRole('button', { name: 'Ask B-Bot' }).click()
    await askAndWait(page, 'Each project has a case study')
    await page.locator('.bbot-reply').getByRole('link').click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
    // The page behind is usable again.
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'About' })
      .click()
    await expect(page).toHaveURL(/\/about$/)
  })

  test('keeps keyboard focus inside the chat', async ({ page }) => {
    await load(page)
    await page.getByRole('button', { name: 'Ask B-Bot' }).click()
    await expect(page.getByLabel('Your question')).toBeFocused()
    await page.getByLabel('Your question').fill('Hi')
    const inside = () => page.evaluate(() => !!document.activeElement?.closest('#bbot-panel'))
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press(key)
        expect(await inside(), `${key} #${i + 1} left the chat`).toBe(true)
      }
    }
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Ask B-Bot' })).toBeFocused()
  })
})

test.describe('B-Bot on desktop', () => {
  test.use({ viewport: DESKTOP })

  test('stays a corner panel, not a modal', async ({ page }) => {
    await load(page)
    await page.getByRole('button', { name: 'Ask B-Bot' }).click()
    const panel = page.locator('#bbot-panel')
    await expect(panel).toBeVisible()
    await expect(panel).not.toHaveAttribute('role', 'dialog')
    const box = (await panel.boundingBox())!
    // Today's size: 24rem plus 1rem padding each side and a 1 px border, at the 18 px root size.
    expect(box.width).toBeLessThanOrEqual(26 * 18 + 2)
    expect(box.x).toBeGreaterThan(DESKTOP.width / 2)
    await expect(page.locator('.bbot-launcher')).toBeVisible()
  })
})

for (const [label, viewport, realWorker] of [
  ['phone, end to end through the Worker', PHONE, true],
  ['desktop', DESKTOP, false],
] as const) {
  test.describe(`B-Bot chat bubbles, ${label}`, () => {
    test.use({ viewport })

    test('answers, with your messages right and B-Bot’s left', async ({ page }) => {
      await load(page, '/', { realWorker })
      await page.getByRole('button', { name: 'Ask B-Bot' }).click()
      await askAndWait(page, realWorker ? MOCK_REPLY : FAKE_REPLY)

      const log = (await page.locator('.bbot-log').boundingBox())!
      const mine = (await page.locator('.bbot-entry--user .bbot-bubble').boundingBox())!
      const reply = (await page.locator('.bbot-entry--assistant .bbot-bubble').boundingBox())!
      const logRight = log.x + log.width
      expect(logRight - (mine.x + mine.width), 'your bubble hugs the right').toBeLessThan(24)
      expect(mine.x - log.x, 'your bubble leaves room on the left').toBeGreaterThan(40)
      expect(reply.x - log.x, 'B-Bot’s bubble hugs the left').toBeLessThan(24)
      // Speaker names stay available to screen readers.
      await expect(page.locator('.bbot-entry--user .bbot-who')).toHaveText('You')
      await expect(page.locator('.bbot-entry--assistant .bbot-who')).toHaveText('B-Bot')
    })
  })
}
