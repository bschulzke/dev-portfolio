import { expect, test, type Locator, type Page } from '@playwright/test'

import { contrast } from '../src/styles/token-css.ts'
import {
  caseStudyRoutes,
  charactersPerLine,
  horizontalOverflow,
  routes,
  seriousAxeViolations,
  themes,
  waitForHydration,
  widths,
} from './support/site'

// Lasting design checks, run in CI against whichever design is active.
// Runs against the build from `npm run build:e2e` (B-Bot's launcher shown).

for (const theme of themes) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })

    for (const route of routes) {
      test(`axe: no serious or critical violations on ${route}`, async ({ page }) => {
        await page.goto(route)
        await waitForHydration(page)
        expect(await seriousAxeViolations(page)).toEqual([])
      })
    }
  })
}

test.describe(`${widths.phone} px wide`, () => {
  test.use({ viewport: { width: widths.phone, height: 844 } })

  for (const route of routes) {
    test(`no horizontal scrolling on ${route}`, async ({ page }) => {
      await page.goto(route)
      await waitForHydration(page)
      expect(await horizontalOverflow(page), 'pixels of sideways scroll').toBe(0)
    })
  }
})

test.describe(`case studies at ${widths.desktop} px`, () => {
  test.use({ viewport: { width: widths.desktop, height: 900 } })

  for (const route of caseStudyRoutes) {
    test(`comfortable line length on ${route}`, async ({ page }) => {
      await page.goto(route)
      const perLine = await charactersPerLine(page)
      test.info().annotations.push({ type: 'characters per line', description: perLine.toFixed(1) })
      expect(Number.isFinite(perLine), 'a paragraph of 80+ characters to measure').toBe(true)
      // The target is about 60–75; the bounds leave room for different typefaces.
      expect(perLine).toBeGreaterThanOrEqual(55)
      expect(perLine).toBeLessThanOrEqual(80)
    })
  }
})

/** The focused element's outline, and the colour of the background around it. */
async function focusRing(locator: Locator) {
  return locator.evaluate((el) => {
    const toHex = (rgb: string) => {
      const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).map(Number)
      return `#${[r, g, b]
        .map((c) =>
          Math.round(c ?? 0)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`
    }
    const style = getComputedStyle(el)
    // The first ancestor with an opaque background is what the ring sits on.
    let node: Element | null = el.parentElement
    let background = 'rgb(255, 255, 255)'
    while (node) {
      const bg = getComputedStyle(node).backgroundColor
      if (!/rgba\(.*,\s*0\)$/.test(bg) && bg !== 'transparent') {
        background = bg
        break
      }
      node = node.parentElement
    }
    return {
      focusVisible: el.matches(':focus-visible'),
      style: style.outlineStyle,
      width: parseFloat(style.outlineWidth),
      color: toHex(style.outlineColor),
      background: toHex(background),
    }
  })
}

async function expectVisibleFocus(page: Page, locator: Locator) {
  await expect(locator).toBeFocused()
  const ring = await focusRing(locator)
  expect(ring.focusVisible, ':focus-visible matches').toBe(true)
  expect(ring.style, 'outline style').not.toBe('none')
  expect(ring.width, 'outline width in px').toBeGreaterThanOrEqual(2)
  expect(
    contrast(ring.color, ring.background),
    `outline ${ring.color} on ${ring.background}`,
  ).toBeGreaterThanOrEqual(3)
}

for (const theme of themes) {
  test.describe(`keyboard focus, ${theme} theme`, () => {
    test.use({ colorScheme: theme, viewport: { width: widths.desktop, height: 900 } })

    test('a focused link shows a visible ring', async ({ page }) => {
      await page.goto('/')
      await waitForHydration(page)
      await page.keyboard.press('Tab') // the skip link
      await page.keyboard.press('Tab') // the site name in the header
      await expectVisibleFocus(page, page.locator('header a').first())
    })

    test('a focused button shows a visible ring', async ({ page }) => {
      await page.goto('/')
      await waitForHydration(page)
      const launcher = page.getByRole('button', { name: 'Ask B-Bot' })
      // Nothing focused yet on a fresh page, so Shift+Tab wraps to the last control.
      await page.keyboard.press('Shift+Tab')
      await expectVisibleFocus(page, launcher)
    })
  })
}
