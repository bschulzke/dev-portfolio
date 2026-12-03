// Shared by the end-to-end checks and the screenshot script: the routes, and
// the page measurements both use.

import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { projects } from '../../src/data/projects.ts'
import { prerenderPaths, projectPath } from '../../src/router/paths.ts'

/** Every prerendered route, the 404 page included. */
export const routes: string[] = prerenderPaths
export const caseStudyRoutes: string[] = projects.map((p) => projectPath(p.slug))

export const themes = ['light', 'dark'] as const
export const widths = { phone: 390, desktop: 1280 } as const

/** Vue sets __vue_app__ on the container once the app has mounted (hydrated). */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const el = document.querySelector('#app')
    return el !== null && '__vue_app__' in el
  })
}

export interface AxeProblem {
  id: string
  impact: string
  help: string
  targets: string[]
}

/** Serious and critical axe violations (WCAG 2.x A and AA rules) on the current page. */
export async function seriousAxeViolations(page: Page): Promise<AxeProblem[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => ({
      id: v.id,
      impact: v.impact!,
      help: v.help,
      targets: v.nodes.map((n) => n.target.join(' ')),
    }))
}

/** How far the page scrolls sideways, in CSS pixels (0 means it doesn't). */
export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
}

/**
 * The measure of the main column's running text: how many characters of each
 * paragraph's own text fit across its width, averaged over paragraphs of at
 * least 80 characters. Works for short paragraphs too, so a page whose lines
 * are too long can't escape by having few of them. NaN if nothing qualifies.
 */
export async function charactersPerLine(page: Page): Promise<number> {
  return page.evaluate(() => {
    const measures: number[] = []
    for (const p of document.querySelectorAll<HTMLElement>('main p')) {
      const text = (p.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (text.length < 80) continue
      // Lay the same text out on one line to get its average character width.
      const probe = p.cloneNode(true) as HTMLElement
      probe.style.cssText =
        'position:absolute;visibility:hidden;white-space:nowrap;width:auto;max-width:none'
      p.parentElement!.append(probe)
      const averageWidth = probe.getBoundingClientRect().width / text.length
      probe.remove()
      measures.push(p.clientWidth / averageWidth)
    }
    return measures.length ? measures.reduce((a, b) => a + b) / measures.length : NaN
  })
}
