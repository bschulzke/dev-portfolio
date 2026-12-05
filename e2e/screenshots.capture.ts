import { mkdirSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import {
  caseStudyRoutes,
  horizontalOverflow,
  routes,
  seriousAxeViolations,
  themes,
  waitForHydration,
  widths,
} from './support/site'

// Run by `npm run screenshots` (playwright.screenshots.config.ts), not by the
// end-to-end suite. Output: screenshots/<route>.<width>.<theme>.png, plus
// focus-link and focus-button shots at 1280 px in each theme, and at each
// width and theme the compact header (header-compact.*) and an open B-Bot
// conversation (bbot-chat.*).
//
// The chat shots answer /api/* in the browser with a canned reply, so they
// never use up the Worker's session limit (3 a minute per visitor).

const TURNSTILE_STUB = `window.turnstile = {
  render(container, options) { setTimeout(() => options.callback('XXXX.DUMMY.TOKEN.XXXX'), 0); return 'w' },
  reset() {},
}`
const sse = (data: unknown) => `data: ${JSON.stringify(data)}

`
const CANNED_REPLY =
  'Ben built **Shenan-Again Loop Timer**, a live web app, and B-Bot itself. ' +
  'Each has a case study: https://dev.benschulzke.com/projects'

const outDir = 'screenshots'
mkdirSync(outDir, { recursive: true })
const fileName = (route: string) => (route === '/' ? 'home' : route.slice(1).replace(/\//g, '-'))

for (const theme of themes) {
  for (const [label, width] of Object.entries(widths)) {
    test.describe(`${theme}, ${width} px`, () => {
      test.use({ colorScheme: theme, viewport: { width, height: 900 } })

      for (const route of routes) {
        test(route, async ({ page }) => {
          await page.goto(route)
          await waitForHydration(page)
          await page.screenshot({
            path: `${outDir}/${fileName(route)}.${width}.${theme}.png`,
            fullPage: true,
            // The fixed launcher would be drawn mid-page in a full-page capture.
            style: '.bbot { display: none }',
          })
          expect.soft(await seriousAxeViolations(page), 'axe serious/critical').toEqual([])
          if (label === 'phone') {
            expect.soft(await horizontalOverflow(page), 'sideways scroll (px)').toBe(0)
          }
        })
      }

      test('compact header', async ({ page }) => {
        await page.goto(caseStudyRoutes[0]!)
        await waitForHydration(page)
        await page.evaluate(() => window.scrollTo(0, 600))
        await expect(page.locator('.site-header')).toHaveClass(/site-header--compact/)
        await page.screenshot({
          path: `${outDir}/header-compact.${width}.${theme}.png`,
          style: '.bbot { display: none }',
        })
      })

      test('B-Bot conversation', async ({ page }) => {
        await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', (route) =>
          route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB }),
        )
        await page.route('**/api/session', (route) => route.fulfill({ json: { token: 'shot' } }))
        await page.route('**/api/chat', (route) =>
          route.fulfill({
            contentType: 'text/event-stream',
            body:
              sse({ type: 'text', text: CANNED_REPLY }) + sse({ type: 'done', truncated: false }),
          }),
        )
        await page.goto('/')
        await waitForHydration(page)
        await page.getByRole('button', { name: 'Ask B-Bot' }).click()
        const question = page.getByLabel('Your question')
        await question.fill('What has Ben built?')
        await page.getByRole('button', { name: 'Send' }).click()
        await expect(page.locator('.bbot-entry--assistant')).toContainText('Shenan-Again')
        await question.fill('Does he write tests?')
        await page.screenshot({ path: `${outDir}/bbot-chat.${width}.${theme}.png` })
        expect.soft(await seriousAxeViolations(page), 'axe serious/critical').toEqual([])
      })
    })
  }

  test.describe(`${theme}, keyboard focus`, () => {
    test.use({ colorScheme: theme, viewport: { width: widths.desktop, height: 900 } })

    test('focused link and button', async ({ page }) => {
      await page.goto('/')
      await waitForHydration(page)
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.screenshot({ path: `${outDir}/focus-link.${theme}.png` })
      // A fresh page: nothing focused yet, so Shift+Tab wraps to the last control.
      await page.goto('/')
      await waitForHydration(page)
      await page.keyboard.press('Shift+Tab')
      await expect(page.getByRole('button', { name: 'Ask B-Bot' })).toBeFocused()
      await page.screenshot({ path: `${outDir}/focus-button.${theme}.png` })
    })
  })
}
