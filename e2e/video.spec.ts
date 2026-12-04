import { test, expect } from '@playwright/test'

// The timer's screen recording: under the Real-time sync story, served from
// this site as video/mp4, loaded under the site's CSP, and never autoplaying.

test('the timer page shows the sync recording under Real-time sync', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(msg.text())
  })
  await page.goto('/projects/loop-timer')

  const video = page.locator('video')
  await expect(video).toHaveCount(1)
  await expect(video).toHaveAttribute('src', '/videos/loop-timer-sync.mp4')
  await expect(video).toHaveAttribute('controls', '')
  await expect(video).toHaveAttribute('preload', 'metadata')
  await expect(video).toHaveAttribute('poster', '/videos/loop-timer-sync.jpg')
  await expect(video).toHaveAttribute('width', /^\d+$/)
  await expect(video).toHaveAttribute('height', /^\d+$/)
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
  expect(await video.evaluate((v: HTMLVideoElement) => v.autoplay)).toBe(false)

  // Placed after the Real-time sync heading and before the next story.
  const order = await page.evaluate(() => {
    const headings = [...document.querySelectorAll('h3')]
    const sync = headings.find((h) => h.textContent === 'Real-time sync')!
    const next = headings[headings.indexOf(sync) + 1]!
    const v = document.querySelector('video')!
    const after = (a: Node, b: Node) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    return { afterSync: after(sync, v), beforeNext: after(v, next) }
  })
  expect(order).toEqual({ afterSync: true, beforeNext: true })

  // The caption says what the clip shows, for anyone who can't play it.
  await expect(page.locator('figure:has(video) figcaption')).toContainText('Waiting for the GM')

  // The browser can load its metadata: same-origin, so the CSP allows it.
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(1)
  expect(problems).toEqual([])
})

test('the recording and its poster are served with the right types', async ({ request }) => {
  const res = await request.get('/videos/loop-timer-sync.mp4')
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toBe('video/mp4')
  const poster = await request.get('/videos/loop-timer-sync.jpg')
  expect(poster.status()).toBe(200)
  expect(poster.headers()['content-type']).toBe('image/jpeg')
})
