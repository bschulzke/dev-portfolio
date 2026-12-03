import { mkdirSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import {
  horizontalOverflow,
  routes,
  seriousAxeViolations,
  themes,
  waitForHydration,
  widths,
} from './support/site'

// Run by `npm run screenshots` (playwright.screenshots.config.ts), not by the
// end-to-end suite. Output: screenshots/<route>.<width>.<theme>.png, plus
// focus-link and focus-button shots at 1280 px in each theme.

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
