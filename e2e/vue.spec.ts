import { test, expect, type Page } from '@playwright/test'

// Runs against the built site served by wrangler dev (see playwright.config.ts).

/** Collects console errors and warnings (hydration mismatches, CSP violations). */
function watchConsole(page: Page): string[] {
  const messages: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') messages.push(msg.text())
  })
  page.on('pageerror', (err) => messages.push(err.message))
  return messages
}

/** Vue sets __vue_app__ on the container once the app has mounted (hydrated). */
async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const el = document.querySelector('#app')
    return el !== null && '__vue_app__' in el
  })
}

test('home page hydrates without console errors or CSP violations', async ({ page }) => {
  const messages = watchConsole(page)
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('Ben Schulzke')
  await waitForHydration(page)
  expect(messages).toEqual([])
})

test('client-side navigation updates content and title', async ({ page }) => {
  const messages = watchConsole(page)
  await page.goto('/')
  await waitForHydration(page)
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Projects' })
    .click()
  await expect(page).toHaveURL(/\/projects$/)
  await expect(page).toHaveTitle('Projects — Ben Schulzke')
  await page.getByRole('link', { name: 'The Clearing' }).click()
  await expect(page).toHaveTitle('The Clearing — Ben Schulzke')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://dev.benschulzke.com/projects/the-clearing',
  )
  expect(messages).toEqual([])
})

test('the skip link moves focus to the main content', async ({ page }) => {
  await page.goto('/about')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main#main')).toBeFocused()
})

test('unknown paths get the 404 page with a 404 status', async ({ page }) => {
  const response = await page.goto('/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('Page not found')
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('pages render and links navigate', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1')).toHaveText('Ben Schulzke')
    await page.getByRole('link', { name: 'The Clearing' }).click()
    await expect(page.locator('h1')).toHaveText(
      'A stateful service that has run unattended since June 2026 on a fixed budget',
    )
  })
})
