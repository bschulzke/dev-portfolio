import { readFileSync } from 'node:fs'

import { expect, test, type Page } from '@playwright/test'

import { parseTokens, resolve, type Theme } from '../src/styles/token-css.ts'

// The favicon's B is the theme's text colour: dark ink in light mode, light in
// dark mode. The dark-mode switch is a <style> media query inside favicon.svg,
// the one <style> check:dist allows in an SVG. This test is the evidence that
// the site's CSP doesn't block it where a favicon is used: as an image.

const tokens = parseTokens(readFileSync('src/styles/tokens.css', 'utf8'))
const ink = (theme: Theme) => resolve(tokens[theme], '--color-text')!.toLowerCase()

/** The colour of the pixel furthest from the top-left (background) pixel. */
async function inkColour(page: Page, png: Buffer): Promise<string> {
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    const bg = [data[0]!, data[1]!, data[2]!]
    let best = bg
    let bestDistance = -1
    for (let i = 0; i < data.length; i += 4) {
      const p = [data[i]!, data[i + 1]!, data[i + 2]!]
      const distance = p.reduce((sum, v, k) => sum + (v - bg[k]!) ** 2, 0)
      if (distance > bestDistance) [best, bestDistance] = [p, distance]
    }
    return '#' + best.map((v) => v.toString(16).padStart(2, '0')).join('')
  }, png.toString('base64'))
}

for (const theme of ['light', 'dark'] as const) {
  test(`favicon B is the ${theme} theme's text colour, with no CSP violation`, async ({
    browser,
  }) => {
    const page = await browser.newPage({ colorScheme: theme })
    const problems: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') problems.push(msg.text())
    })

    // Every page links the SVG favicon (check:dist enforces it); load it as an image.
    await page.goto('/about')
    await page.evaluate(() => {
      const img = document.createElement('img')
      img.src = '/favicon.svg'
      img.alt = ''
      img.id = 'favicon-probe'
      img.width = 128
      img.height = 128
      document.querySelector('main')!.prepend(img)
      return img.decode()
    })
    const shot = await page.locator('#favicon-probe').screenshot()

    // Decode on a blank page, outside the site's CSP.
    const blank = await browser.newPage()
    expect(await inkColour(blank, shot)).toBe(ink(theme))
    expect(problems).toEqual([])
    await blank.close()
    await page.close()
  })
}
