import { test, expect } from '@playwright/test'

import { MOCK_REPLY } from '../worker/bbot/mock.ts'
import { waitForHydration } from './support/site.ts'

// The whole chat path in a real browser: the launcher, a Turnstile token, a
// signed session, the ledger, and a streamed reply. The Worker runs in mock
// mode (e2e/worker.env), so Anthropic is never called.
//
// The Turnstile widget script is stubbed, so the browser never loads it from
// Cloudflare's CDN: the stub hands over Cloudflare's documented dummy token.
// The Worker still verifies that token with Cloudflare's siteverify (always-pass
// test secret), so this test still needs network access for that one call.

const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js*'
const TURNSTILE_STUB = `window.turnstile = {
  render(container, options) {
    setTimeout(() => options.callback('XXXX.DUMMY.TOKEN.XXXX'), 0)
    return 'stub-widget'
  },
  reset() {},
}`

test('B-Bot answers a question end to end, in mock mode', async ({ page }) => {
  let stubServed = false
  await page.route(TURNSTILE_SCRIPT, (route) => {
    stubServed = true
    return route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB })
  })
  await page.goto('/')
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Ask B-Bot' }).click()

  const question = page.getByLabel('Your question')
  await expect(question).toBeFocused()
  await question.fill('What did Ben build?')
  const send = page.getByRole('button', { name: 'Send' })
  // Sending waits for the Turnstile token and the session.
  await expect(send).toBeEnabled({ timeout: 15_000 })
  await send.click()

  await expect(page.locator('.bbot-entry--user')).toHaveText(/What did Ben build\?/)
  await expect(page.locator('.bbot-entry--assistant')).toContainText(MOCK_REPLY, {
    timeout: 15_000,
  })
  await expect(page.locator('.bbot-error')).toHaveCount(0)
  expect(stubServed).toBe(true)
})
