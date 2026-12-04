<!-- Every section is required. Write "None" rather than deleting one. -->

## Behavior

<!-- What changed for a visitor (or for a developer, if nothing visible changed). -->

## Evidence

<!-- The exact commands run, with exit codes and the relevant output. For UI changes: screenshots of the affected routes (390 px and 1280 px, light and dark) and the axe result. For bug fixes: the new test failing against the old code, then passing. -->

| Command | Exit | Result |
| --- | --- | --- |
| `npm run check:lint` | | |
| `npx prettier --check src worker scripts e2e` | | |
| `npm run type-check` | | |
| `npx vitest run` | | |
| `npm run build` | | |
| `npx playwright test --project=chromium` | | |

## Tests changed

<!-- Every test added, changed, skipped or deleted, and why. -->

## Risks

<!-- High risk (B-Bot's protections, secrets or the Anthropic API, wrangler.jsonc, _headers, CI workflows, DNS, deployment): Ben reviews the diff, and the change includes tests that try to break the protection. -->

## Not verified

<!-- Anything not checked, and why. -->

## Rollback

<!-- How to undo this if it goes wrong after merging (merging to main deploys to production). Usually: revert the merge commit, or roll back the Worker version in the Cloudflare dashboard. -->
