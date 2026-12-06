import { test, expect, type Page } from '@playwright/test'

// The Connect 4 case study embeds the game from GitHub Pages. These tests serve
// a stand-in page at the game's URL, so they don't depend on GitHub Pages, while
// the browser still applies this site's real Content-Security-Policy (served by
// wrangler dev from public/_headers).

const GAME = 'https://bschulzke.github.io/connect-4-vue/'
const STAND_IN = '<!doctype html><title>Stand-in game</title><p id="stand-in">Stand-in game</p>'

async function serveStandIn(page: Page) {
  const requested: string[] = []
  await page.route('https://bschulzke.github.io/**', async (route) => {
    requested.push(route.request().url())
    await route.fulfill({ status: 200, contentType: 'text/html', body: STAND_IN })
  })
  return requested
}

test('the case study embeds the game in a sandbox, and the policy lets it load', async ({
  page,
}) => {
  await serveStandIn(page)
  await page.goto('/projects/connect-4')
  const frame = page.locator('iframe.case-study__embed')
  await expect(frame).toHaveAttribute('src', `${GAME}?theme=minimal`)
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts')
  await expect(frame).toHaveAttribute('title', /Connect 4/)
  await frame.scrollIntoViewIfNeeded()
  await expect(page.frameLocator('iframe.case-study__embed').locator('#stand-in')).toHaveText(
    'Stand-in game',
  )
})

test('the policy blocks framing any other page, on github.io or elsewhere', async ({ page }) => {
  const requested = await serveStandIn(page)
  await page.route('https://example.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: STAND_IN }),
  )
  await page.goto('/projects/connect-4')
  const blocked = await page.evaluate(async () => {
    const urls = [
      'https://bschulzke.github.io/',
      'https://bschulzke.github.io/connect-4-vue-other/',
      'https://example.com/',
    ]
    const violations: string[] = []
    document.addEventListener('securitypolicyviolation', (e) => {
      if (e.violatedDirective.startsWith('frame-src')) violations.push(e.blockedURI)
    })
    for (const url of urls) {
      const iframe = document.createElement('iframe')
      iframe.src = url
      document.body.append(iframe)
    }
    await new Promise((resolve) => setTimeout(resolve, 1500))
    return violations
  })
  expect(blocked).toHaveLength(3)
  // None of them reached the network.
  expect(requested.filter((url) => !url.startsWith(GAME))).toEqual([])
})

test('“Open full screen” is a keyboard-reachable link to the game', async ({ page }) => {
  await serveStandIn(page)
  await page.goto('/projects/connect-4')
  const link = page.getByRole('link', { name: 'Open full screen' })
  await expect(link).toHaveAttribute('href', `${GAME}?theme=minimal`)
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab')
    if (await link.evaluate((el) => el === document.activeElement)) break
  }
  await expect(link).toBeFocused()
})

test('the embed is tall enough for the game’s phone layout', async ({ page }) => {
  await serveStandIn(page)
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/projects/connect-4')
    const box = await page.locator('iframe.case-study__embed').boundingBox()
    // Tall enough for the game's one-screen phone layout, never taller than the screen.
    expect(box!.height, `at ${width} px`).toBeGreaterThanOrEqual(560)
    expect(box!.height, `at ${width} px`).toBeLessThanOrEqual(900)
  }
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the case study still reads in full: story, before and after, links', async ({ page }) => {
    await page.route('https://bschulzke.github.io/**', (route) => route.abort())
    await page.goto('/projects/connect-4')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('modernized')
    await expect(page.getByText('The AI never counted its own threats in a column')).toBeVisible()
    await expect(page.locator('img[src="/images/connect-4-2023.webp"]')).toHaveCount(1)
    await expect(page.locator('img[src="/images/connect-4-2026.webp"]')).toHaveCount(1)
    await expect(page.locator(`a[href="${GAME}"]`).first()).toBeVisible()
  })
})

test('the home page features Connect 4 and no longer the acting site', async ({ page }) => {
  await page.goto('/')
  const featured = page.locator('section[aria-labelledby="featured-title"]')
  await expect(featured.locator('a[href="/projects/connect-4"]').first()).toBeVisible()
  await expect(featured.locator('a[href="/projects/benschulzke-com"]')).toHaveCount(0)
})
