# Ben Schulzke — Developer Portfolio (dev.benschulzke.com)

Portfolio site for a full-stack web engineer. Audience: engineering managers, recruiters and peer engineers. The site shows range and how Ben works; it should read as credible to someone technical who checks the details.

**Positioning (hero line and meta description):**
"Full-stack engineer building reliable web apps and LLM-powered systems."
Full-stack web is the primary identity; LLM systems are the secondary strength.

The acting site (benschulzke.com) is a separate site and repo. Link to it from the About page and footer only: "Also: acting →".

This repo is public, including this file. Keep it free of secrets and private notes.

## Principles
- **Credible over impressive.** No inflated claims: claims about outcomes, metrics or capabilities must be backed up by the site. Every number comes from Ben or from the code; never estimate or round up. Every project page names its weaknesses and "what I'd do differently."
- **Ben's first-person statements about his own process are his to make** (for example, "I build most of my code through AI agents now" on Home and About). Don't flag or rewrite them as inflated claims; "No inflated claims" and the "How I built it" rules below apply to what the site says about outcomes, metrics and capabilities, and to the "How I built it" sections themselves.
- **Depth over breadth.** Each project page tells one engineering story in depth (a traced root cause or a deliberate tradeoff), not a feature list.
- **Show how the work was done.** Ben uses an agentic workflow. Each project page has a short "How I built it" section: what was delegated, what Ben decided, how it was verified, and one place where an AI suggestion was wrong and how it was caught. Concrete examples only; no speed claims, no "wrote zero lines."
- **Proof, not claims.** Work in this repo is done when there is evidence it works (see Verification), not when it looks done.
- **Content lives in typed data files** in `src/data/` (site, about, resume, projects, bbot). Pages render from data; copy changes never require touching components.
- **Curly apostrophes and quotes** (’ ‘ “ ”) in all site copy, whatever the source uses, including text Ben supplies. Straight quotes only in code: code blocks and excerpts, inline `code` spans, URLs and other non-prose fields. `src/data/__tests__/typography.spec.ts` enforces this for the data files.
- **Public-repo quality:** lint, type-check, unit tests, CI on pull requests, a clear README. **No secrets in the repo, ever**: API keys live only in Cloudflare Worker secrets (production) and a git-ignored `.dev.vars` (local).
- **Privacy:** nothing from The Clearing's identity kernel (`kernel.ts`), its `data/` directory, or its consolidation prompt appears on the site, in B-Bot's knowledge, or in this repo. Describe the kernel's function only. Tests check that the data files name none of those files and that nothing on The Clearing's page is sourced from them (`src/data/__tests__/data.spec.ts`), and that what B-Bot is given names none of them (`worker/__tests__/bbot-units.spec.ts`).
- **Readable without JavaScript and without B-Bot.** Every fact B-Bot can give also exists on a normal page.
- Prerendered pages (own title, meta description, Open Graph tags, sitemap); accessible (keyboard, contrast, alt text, `aria-live` for chat); fast.

## Verification
The definition of "done" for every task in this repo.

**Acceptance criteria first.** Each task states what "done" means as checks that can be run, before any code is written. If a request doesn't include them, propose them and confirm before implementing. Acceptance checks live outside the code being changed (in the task, or in tests written before the implementation).

**Commands** (keep this list accurate as scripts are added):
- Lint: `npm run lint`
- Type-check: `npm run type-check`
- Unit tests: `npm run test:unit` (single file: `npx vitest run path/to/file`)
- Build (includes prerender): `npm run build`
- Worker config: `npx wrangler deploy --dry-run`
- Prerender check (to add in build step 1): `npm run check:prerender` — fails unless every route in the built output has its own title, meta description, Open Graph tags and canonical URL, and appears in `sitemap.xml`.
- UI evidence (to add in build step 1): `npm run screenshots` — Playwright screenshots of every route at 390 px and 1280 px wide, light and dark themes, saved to a git-ignored folder; plus an axe accessibility scan that fails on serious or critical violations.
- Prettier: npx prettier --check src worker scripts e2e

**Evidence report.** Every task ends with a report, not a summary:
- The exact commands run, with exit codes and the relevant output.
- For UI changes: the screenshots (and the axe result) for affected routes. Changes to prose alone doesn't constitute a UI change, so prose changes don't need screenshots. Periodically purge screenshots from older PRs.
- For bug fixes: the new test failing against the old code, then passing.
- Every test that was added, changed, skipped or deleted, and why. Never weaken, skip or delete a test to make a check pass; if a test seems wrong, stop and say so.
- Anything not verified, and why. "Couldn't verify X" is an acceptable answer; an unsupported "done" is not.

**Review by risk.**
- High risk — B-Bot's abuse and cost protections, anything touching secrets or the Anthropic API, `wrangler.jsonc`, `_headers`, CI workflows, DNS or deployment: Ben reviews the diff itself, and the task includes tests that try to break the protection.
- Low risk — copy, styling, layout: the evidence report (screenshots, axe, checks) is the review.
- After a task, run a fresh-context review of the diff against the acceptance criteria (a new session or `/code-review`) before calling it finished.

**Pull requests.** `.github/pull_request_template.md` has sections: Behavior (what changed for a user), Evidence (commands and output, screenshots), Tests changed, Risks, Not verified, Rollback. Fill in every section; write "None" rather than leaving one out. Commit message bodies still carry a short evidence summary.

## Stack & hosting
- Vue 3 + TypeScript + Vite (scaffolded with create-vue: Router, Vitest, ESLint, Prettier; no Pinia — shared state such as the B-Bot conversation uses a composable), prerendered (vite-ssg or equivalent; check compatibility with the installed Vite and Vue Router versions first, with a small post-build prerender script as the fallback).
- One Cloudflare Worker: static assets for the site plus a Worker script for `/api/*` (B-Bot). Configured in `wrangler.jsonc`; Wrangler pinned as a devDependency; `_headers` for security headers, HSTS (`max-age=31536000`, no preload) and immutable caching of hashed assets; `404.html` for unknown routes.
- Custom domain `dev.benschulzke.com` (benschulzke.com DNS is on Cloudflare), with `workers_dev: false`.
- Branches: never commit to `main` directly. Each change gets its own short-lived feature branch named for it (e.g. `fix/wrangler-dev-origin`, `feat/connect-4-embed`), branched from `main` and merged back by a pull request. GitHub requires CI to pass before anything reaches `main`, and every merge to `main` deploys to production (Workers Builds). No preview URLs: Cloudflare doesn't generate them for a Worker with a Durable Object.
- Local Worker: start `wrangler dev` through the npm scripts (`dev:worker`, `preview:worker`) or with `--infer-origin-from-routes=false`; otherwise it presents every request as coming to `dev.benschulzke.com`, and B-Bot's mock mode (loopback hosts only) stays off.
- CI (GitHub Actions) on pull requests and pushes to `main`: lint, type-check, unit tests, build, prerender check. Add the axe scan once the screenshot script exists.

## Design
- Direction: "Technical journal". Source Serif 4 for text and Source Code Pro for code and labels (both self-hosted through Fontsource, since the CSP allows fonts only from the site itself); warm paper and ink with one oxblood accent; a dark theme following the system setting. Colours, type and spacing live only as tokens in `src/styles/tokens.css`; `src/styles/base.css` uses only tokens.
- Constraints whatever the direction: readable first (long-form case studies are the core content: comfortable line length, strong type hierarchy, good code-block styling); light and dark themes following the system setting; WCAG AA contrast; responsive; no gimmicks that slow pages down or hide content (avoid terminal/"hacker" clichés, heavy animation, skill bars).
- Build it as a small design system (CSS custom properties for colour, type scale and spacing, plus a handful of base components) so the B-Bot UI and the Connect 4 embed inherit it.

## Site map
1. **Home:** name, positioning line, two-sentence intro, featured project cards, links (GitHub, LinkedIn, resume, email). B-Bot launcher.
2. **Projects:** index plus one case-study page per project.
3. **About:** short bio; BYU B.S. Computer Science (2024); one line on acting as a differentiator (presenting, communication) linking to benschulzke.com.
4. **Resume:** web version plus downloadable PDF.
5. **B-Bot:** chat available site-wide, plus its project page (`/projects/b-bot`), which is also the "How B-Bot works" page: grounding and "it can be wrong" up top, then the protections.
6. **Writing (later, optional):** e.g. "How I work with coding agents."
7. **Contact:** dev@benschulzke.com as a mailto link. No form.
8. Footer: GitHub, LinkedIn, email, "Also: acting →", and "How B-Bot works" while B-Bot is live.

## Case-study page template
Headline naming the system property (not the category) → 2–3 sentence summary → stack and role → architecture diagram or screenshot → one deep-dive story → supporting details (short) → How I built it → weaknesses / what I'd do differently → links (live, repo, or "private: annotated excerpts below").

## Projects
`src/data/projects.ts` is the authoritative source for each project's facts, numbers, stories and links, and for their order. Change project content there, not here. Rules that still apply:
- **Shenan-Again Loop Timer:** link to the live site; **don't embed the live app** (embedded visits would create games on the production server).
- **The Clearing:** the repo is private, so the page shows annotated excerpts and diagrams, never links. Never include `kernel.ts`, `data/`, `.env` or `agent/consolidation.ts`. Phrase how long it has run relative to its start date ("since June 2026"), never as a month count that goes stale. The self-redeployment supervisor is designed, not built; always say so.
- **Connect 4:** published and featured on Home. Embeds the modernized game (client-side only, no server cost) from GitHub Pages (`https://bschulzke.github.io/connect-4-vue/?theme=minimal`) in an iframe sandboxed with `allow-scripts` alone, with a keyboard-accessible "open full screen" link. CSP `frame-src` allows only that path (and Turnstile); tests in `worker/__tests__/router.spec.ts` and `e2e/connect4.spec.ts` keep it that narrow. Its story is the modernization itself (Vue CLI → Vite, TypeScript, Composition API, tests, accessibility), with a short before/after, and then the AI rebuild the pinned tests made safe. Keep saying that Claude found the scoring bug, wherever the page mentions it. "AI was wrong" is the novice levels' blind spot that Ben found by playing.

## B-Bot
- **Speaks about Ben in the third person.** Always-visible label: "B-Bot is an AI assistant that answers questions about Ben. It can be wrong — check the pages or email Ben."
- **Grounded:** answers only from a knowledge document generated at build time from `src/data/` (same source as the pages). If the answer isn't there, it says so and points to the relevant page or Ben's email. Never guesses about Ben. Stays on topic; politely declines anything else. No tools.
- **Model:** a small, inexpensive Claude model; confirm the current model string in Anthropic's docs and keep it in config. Prompt caching for the knowledge document. Streamed responses.
- **Keys:** separate Anthropic Console workspaces and keys for local development (`b-bot-dev`, $5/month limit, key in `.dev.vars`) and production (B-Bot workspace, key as a Worker secret via `wrangler secret put ANTHROPIC_API_KEY`). A **mock mode** (environment flag) returns placeholder replies without calling Anthropic, for UI work and tests.
- **Abuse and cost protection (all required before B-Bot is public):**
  1. API key only as a Worker secret; the browser calls `/api/chat`, never Anthropic.
  2. Cloudflare Turnstile before a chat session starts; token verified server-side.
  3. Per-visitor rate limiting with the Workers Rate Limiting binding (approximate and per-location: a speed bump, not a cap).
  4. **Global daily budget circuit breaker:** a Durable Object counts tokens/requests per day; past the limit, `/api/chat` returns a friendly "B-Bot is done for today — email Ben" without calling Anthropic. Fails closed.
  5. Per-request caps: maximum input length, low `max_tokens`, maximum turns per conversation.
  6. A dedicated Anthropic Console workspace for B-Bot with a monthly spend limit as the final backstop: $5 a month, so a daily cap of $0.16 (`MONTHLY_CAP_USD` in `worker/bbot/config.ts`).
- **Graceful failure:** any upstream error (invalid or expired key, rate limiting, outage) shows visitors a friendly "B-Bot is offline right now — email Ben" message, never a raw error.
- **Acceptance checks (automated, required before launch):** past the daily cap, `/api/chat` returns the friendly message and makes **no** upstream request; a missing or invalid Turnstile token is rejected; over-length input and over-limit turns are rejected; rate-limited requests get 429; an upstream 401 produces the offline message; no response body or log ever contains the API key; mock mode makes no upstream request.
- **Logging:** keep question logs for review, without IP addresses or other identifiers beyond what rate limiting needs transiently. One-line privacy statement on the B-Bot page.
- Accessible chat UI: keyboard operable, focus management, `aria-live` for streamed replies, mobile-friendly.

## Build order
1. Content layer, routes and page shells with placeholders; prerendering; Worker config with a stub `/api/*`; verification tooling (prerender check, screenshot + axe script, PR template); CI; deploy behind Access.
2. Project pages (timer and acting site first, then The Clearing).
3. Design pass: agree a direction (homepage first, then a case-study page), then apply the design system site-wide. Done ("Technical journal").
4. B-Bot backend with every protection in place and its acceptance checks passing (including the circuit breaker), then the UI.
5. Connect 4 modernization (separate repo), then embed. Done.
6. B-Bot mock mode (done), then custom domain, `workers_dev: false`, Search Console.

<!-- proof-first:start -->
## proof-first

This project is built with proof-first. The developer approves plain-language criteria and the tests that prove them, not the code.

- The protected files are listed in `proof-first.config.json`. Change one only when your task's role says you may.
- Approval commits, the ones with a `Proof-Approved:` line, are the developer's alone. Never write, sign or amend one.
- Never weaken a check to make it pass. If a check looks wrong, stop and say why.
<!-- proof-first:end -->
