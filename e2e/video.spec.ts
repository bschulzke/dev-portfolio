import { test, expect, type Page } from '@playwright/test'

import { waitForHydration } from './support/site'

// The timer's screen recording: under the Real-time sync story, served from
// this site as video/mp4 and loaded under the site's CSP. It loops while on
// screen, except for visitors who ask for reduced motion or who paused it.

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
  await expect(video).toHaveAttribute('loop', '')
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)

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

test('the prerendered HTML loops the video but never autoplays it', async ({ request }) => {
  const html = await (await request.get('/projects/loop-timer')).text()
  const tag = /<video[^>]*>/.exec(html)?.[0] ?? ''
  expect(tag).toMatch(/\sloop[\s>=]/)
  expect(tag).toMatch(/\scontrols[\s>=]/)
  expect(tag).toMatch(/\sposter="/)
  expect(tag).toMatch(/\spreload="metadata"/)
  expect(tag).not.toMatch(/\sautoplay/)
})

const isPlaying = (v: HTMLVideoElement) => !v.paused && !v.ended

// Checking that the video does NOT start needs a fixed wait: there is no
// event for "didn't play". 1.5 s is several IntersectionObserver callbacks.
async function holdFor(page: Page, ms: number) {
  // eslint-disable-next-line playwright/no-wait-for-timeout -- proving a negative; see above
  await page.waitForTimeout(ms)
}

async function openTimerPage(page: Page) {
  // A short viewport, so the video starts well out of view.
  await page.setViewportSize({ width: 1280, height: 700 })
  await page.goto('/projects/loop-timer')
  await waitForHydration(page)
  return page.locator('video')
}

test('plays on loop while in view and pauses out of view', async ({ page }) => {
  const video = await openTimerPage(page)
  await holdFor(page, 500)
  expect(await video.evaluate(isPlaying), 'playing before it is on screen').toBe(false)

  await video.scrollIntoViewIfNeeded()
  await expect.poll(() => video.evaluate(isPlaying)).toBe(true)
  const t0 = await video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(t0)

  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(() => video.evaluate(isPlaying)).toBe(false)
})

test('stays paused for visitors who ask for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const video = await openTimerPage(page)
  await video.scrollIntoViewIfNeeded()
  await holdFor(page, 1500)
  expect(await video.evaluate(isPlaying)).toBe(false)
})

test('stays paused once the visitor pauses it, even after scrolling away and back', async ({
  page,
}) => {
  const video = await openTimerPage(page)
  await video.scrollIntoViewIfNeeded()
  await expect.poll(() => video.evaluate(isPlaying)).toBe(true)

  // The visitor pauses it (as the pause control does).
  await video.evaluate((v: HTMLVideoElement) => v.pause())
  await page.evaluate(() => window.scrollTo(0, 0))
  await holdFor(page, 300) // let the observer see it leave before scrolling back
  await video.scrollIntoViewIfNeeded()
  await holdFor(page, 1500)
  expect(await video.evaluate(isPlaying)).toBe(false)

  // Pressing play again resumes the looping behaviour.
  await video.evaluate((v: HTMLVideoElement) => v.play())
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(() => video.evaluate(isPlaying)).toBe(false)
  await video.scrollIntoViewIfNeeded()
  await expect.poll(() => video.evaluate(isPlaying)).toBe(true)
})
