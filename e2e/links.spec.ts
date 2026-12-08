import { test, expect } from '@playwright/test'

// Links readers need early: a project's live site at the top of its case
// study, and from the home page, the projects it doesn't feature.

test('the timer case study links to the live site in its header', async ({ page }) => {
  await page.goto('/projects/loop-timer')
  const live = page.locator('.case-study__header a[href="https://timer.tinytabletops.com"]')
  await expect(live).toHaveCount(1)
  await expect(live).toContainText('timer.tinytabletops.com')
})

test('the home page links to the full project list', async ({ page }) => {
  await page.goto('/')
  const projects = page.locator('section[aria-labelledby="featured-title"]')
  const all = projects.getByRole('link', { name: /All projects/ })
  await expect(all).toHaveAttribute('href', '/projects')
  await all.click()
  await expect(page).toHaveURL(/\/projects$/)
  // The Clearing, a project the home page doesn't feature, is one click away.
  await expect(page.locator('main a[href="/projects/the-clearing"]').first()).toBeVisible()
})
