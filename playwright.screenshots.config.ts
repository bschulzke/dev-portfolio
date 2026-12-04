import { defineConfig, devices } from '@playwright/test'

import { workerServer } from './e2e/support/worker.ts'

/**
 * `npm run screenshots`: every route at 390 px and 1280 px, light and dark,
 * saved to screenshots/ (git-ignored), with the axe scan and the sideways-
 * scroll check on each. Fails on serious or critical axe violations or any
 * sideways scrolling at 390 px. Chromium only.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'screenshots.capture.ts',
  outputDir: 'test-results/screenshots',
  reporter: [['list']],
  // Two at a time: a full parallel run crashed browser tabs on a dev machine.
  workers: 2,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:8789',
    // Holds looping video on its poster, so screenshots are repeatable.
    // e2e/video.spec.ts covers playback.
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: workerServer,
})
