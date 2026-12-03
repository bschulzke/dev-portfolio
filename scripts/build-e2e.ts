// Builds the site for the browser tests and screenshots: the production build
// with B-Bot's launcher shown (VITE_BBOT_PREVIEW), so the checks also cover it.
// Then runs the prerender check. Run: npm run build:e2e
import { spawnSync } from 'node:child_process'

for (const command of ['npx vite-ssg build', 'node scripts/check-dist.ts']) {
  const result = spawnSync(command, {
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, VITE_BBOT_PREVIEW: 'true' },
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
