# Ben Schulzke — Developer Portfolio (dev.benschulzke.com)

Portfolio site for a full-stack web engineer. Audience: engineering managers, recruiters and peer engineers. The site shows range and how Ben works; it should read as credible to someone technical who checks the details.

**Positioning (hero line and meta description):**
"Full-stack engineer building reliable web apps and LLM-powered systems."
Full-stack web is the primary identity; LLM systems are the secondary strength.

The acting site (benschulzke.com) is a separate site and repo. Link to it from the About page and footer only: "Also: acting →".

This repo is public, including this file. Keep it free of secrets and private notes.

## Principles
- **Credible over impressive.** No inflated claims. Every number comes from Ben or from the code; never estimate or round up. Every project page names its weaknesses and "what I'd do differently."
- **Depth over breadth.** Each project page tells one engineering story in depth (a traced root cause or a deliberate tradeoff), not a feature list.
- **Show how the work was done.** Ben uses an agentic workflow. Each project page has a short "How I built it" section: what was delegated, what Ben decided, how it was verified, and one place where an AI suggestion was wrong and how it was caught. Concrete examples only; no speed claims, no "wrote zero lines."
- **Proof, not claims.** Work in this repo is done when there is evidence it works (see Verification), not when it looks done.
- **Content lives in typed data files** in `src/data/` (site, about, resume, projects, bbot). Pages render from data; copy changes never require touching components.
- **Curly apostrophes and quotes** (’ ‘ “ ”) in all site copy, whatever the source uses, including text Ben supplies. Straight quotes only in code: code blocks and excerpts, inline `code` spans, URLs and other non-prose fields. `src/data/__tests__/typography.spec.ts` enforces this for the data files.
- **Public-repo quality:** lint, type-check, unit tests, CI on pull requests, a clear README. **No secrets in the repo, ever**: API keys live only in Cloudflare Worker secrets (production) and a git-ignored `.dev.vars` (local).
- **Privacy:** nothing from The Clearing's identity kernel (`kernel.ts`), its `data/` directory, or its consolidation prompt appears on the site, in B-Bot's knowledge, or in this repo. Describe the kernel's function only.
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
- B-Bot (to add in build step 4): `npm run test:worker` for the Worker and Durable Object tests.
- Prettier: npx prettier --check src worker scripts e2e

**Evidence report.** Every task ends with a report, not a summary:
- The exact commands run, with exit codes and the relevant output.
- For UI changes: the screenshots (and the axe result) for affected routes.
- For bug fixes: the new test failing against the old code, then passing.
- Every test that was added, changed, skipped or deleted, and why. Never weaken, skip or delete a test to make a check pass; if a test seems wrong, stop and say so.
- Anything not verified, and why. "Couldn't verify X" is an acceptable answer; an unsupported "done" is not.

**Review by risk.**
- High risk — B-Bot's abuse and cost protections, anything touching secrets or the Anthropic API, `wrangler.jsonc`, `_headers`, CI workflows, DNS or deployment: Ben reviews the diff itself, and the task includes tests that try to break the protection.
- Low risk — copy, styling, layout: the evidence report (screenshots, axe, checks) is the review.
- After a task, run a fresh-context review of the diff against the acceptance criteria (a new session or `/code-review`) before calling it finished.

**Pull requests.** `.github/pull_request_template.md` has sections: Behavior (what changed for a user), Evidence (commands and output, screenshots), Tests changed, Risks, Not verified, Rollback. While work happens directly on `main` (before launch), put a short evidence summary in the commit message body instead.

## Stack & hosting
- Vue 3 + TypeScript + Vite (scaffolded with create-vue: Router, Vitest, ESLint, Prettier; no Pinia — shared state such as the B-Bot conversation uses a composable), prerendered (vite-ssg or equivalent; check compatibility with the installed Vite and Vue Router versions first, with a small post-build prerender script as the fallback).
- One Cloudflare Worker: static assets for the site plus a Worker script for `/api/*` (B-Bot). Configured in `wrangler.jsonc`; Wrangler pinned as a devDependency; `_headers` for security headers, HSTS (`max-age=31536000`, no preload) and immutable caching of hashed assets; `404.html` for unknown routes.
- Custom domain `dev.benschulzke.com` (benschulzke.com DNS is on Cloudflare). `workers_dev: false` once the domain is live.
- Branches: until the site is live, work directly on `main`. After launch, possibly switch to working on `development` and releasing by merging to `main`. Preview builds protected with Cloudflare Access.
- CI (GitHub Actions) on pull requests and pushes to `main`: lint, type-check, unit tests, build, prerender check. Add the axe scan once the screenshot script exists.

## Design
- Direction: TODO(Ben). Until it's set, keep layouts minimal and neutral; don't invest in styling.
- Constraints whatever the direction: readable first (long-form case studies are the core content: comfortable line length, strong type hierarchy, good code-block styling); light and dark themes following the system setting; WCAG AA contrast; responsive; no gimmicks that slow pages down or hide content (avoid terminal/"hacker" clichés, heavy animation, skill bars).
- Build it as a small design system (CSS custom properties for colour, type scale and spacing, plus a handful of base components) so the B-Bot UI and the Connect 4 embed inherit it.

## Site map
1. **Home:** name, positioning line, two-sentence intro, featured project cards, links (GitHub, LinkedIn, resume, email). B-Bot launcher.
2. **Projects:** index plus one case-study page per project.
3. **About:** short bio; BYU B.S. Computer Science (2024); one line on acting as a differentiator (presenting, communication) linking to benschulzke.com.
4. **Resume:** web version plus downloadable PDF.
5. **B-Bot:** chat available site-wide, plus a "How B-Bot works" page (architecture and abuse protections), which doubles as a project write-up.
6. **Writing (later, optional):** e.g. "How I work with coding agents."
7. **Contact:** dev@benschulzke.com as a mailto link. No form.
8. Footer: GitHub, LinkedIn, email, "Also: acting →".

## Case-study page template
Headline naming the system property (not the category) → 2–3 sentence summary → stack and role → architecture diagram or screenshot → one deep-dive story → supporting details (short) → How I built it → weaknesses / what I'd do differently → links (live, repo, or "private: annotated excerpts below").

## Projects (in this order)

### 1. Shenan-Again Loop Timer
- Repo: https://github.com/bschulzke/timer-server (public). Live: https://timer.tinytabletops.com
- What it is: a shared, real-time game timer for a tabletop game. One small Node server (~335 lines) plus a single-page client; devices connect over one WebSocket; games persist to disk so restarts don't lose them; idle games expire after 72 hours.
- Stories:
  - **Real-time sync:** server-authoritative GM role with a takeover rule (a player can take the clock only after the GM has been gone 25 seconds; the original GM can always reclaim it); devices sync to the server's clock so a phone with a wrong clock still counts correctly; per-tab device identity using browser locks.
  - **A lost update designed out** (the deep dive): the Luck Dice count changes only through a delta operation, so simultaneous taps from several players all count and a clock write never undoes a spend. The delta design was in the counter's first commit, so it was never a shipped bug; it was the agent's design.
  - **Defensive input handling:** every field validated, per-connection rate limiting, messages over 8 KB refused.
  - **Deployment security:** images built on GitHub Actions, pushed to GHCR and deployed by digest; the production SSH key lives in a GitHub environment only `main` can use; on the droplet each SSH key is locked to a forced command (`timer-live` accepts only `live`; `timer-preview` refuses it); a merge can't change the deploy script. Per-PR preview environments at `<n>.preview.tinytabletops.com`.
  - **Testing:** protocol tests plus end-to-end tests written with Playwright for Python, driving two real browsers. The GitHub workflows don't run them.
- Media: link to the live site plus a short screen recording of two devices staying in sync (TODO(Ben)). **Do not embed the live app** (embedded visits would create games on the production server).

### 2. The Clearing
- Repo is **private**. Feature annotated excerpts and diagrams, or a sanitized public subset (checkpoint serializer, context manager, cost accounting, Discord client, tests). TODO(Ben): which. Never include `kernel.ts`, `data/`, `.env` or `agent/consolidation.ts`.
- **Headline framing:** a stateful service that has run unattended since June 2026 on a fixed budget. Not "I built an AI agent."
- **Numbers (from Ben):**
  - Running unattended on a 1 vCPU / 1 GB DigitalOcean droplet **since June 21, 2026, and still running**. Phrase duration relative to that date ("since June 2026"), never as a month count that goes stale. Container restarts have happened in that time; state survived them via the checkpoint.
  - **$20–25 a month against a hard $30 monthly limit it has never hit.** Headline number. Enforcement, stated precisely: the $30 stop is at the account level (prepaid credit), not in code; in code, the agent sees its month-to-date spend, remaining budget and context usage at every wake and paces itself.
- **Facts:** TypeScript on Node 22, Docker. ~2,200 lines across 14 modules plus tests. Hand-rolled tool-use loop against the Anthropic Messages API (no agent framework). Nine tools. Atomic checkpoint writes (temp file then rename). Spend tracked per turn across input, cache-write, cache-read and output tokens plus web-search requests (prompt caching not yet enabled, so the cache classes are currently zero). Two deployments from one codebase, configured by environment (tool definitions are built by a factory because their descriptions include per-deployment config).
- **Motivation: one sentence only**, e.g. "The project asks whether an LLM agent can keep continuity across months of interrupted execution, which is why identity is held separately from the history it compresses." Don't expand on it.
- **Deep dive: the read cursor with two owners.** The position in the message stream lived in two places (checkpoint and a derived state file), and it advanced from the post-filter list, so filtered messages were acknowledged without being delivered. Symptom: told thirty messages had arrived, then read zero.
- **Second story: one invariant, four ways to break it.** The Messages API requires every assistant `tool_use` to be followed by a matching `tool_result`. A code review found four paths that could save a context violating that rule (output truncated mid-tool-call; `end_cycle` not being the last tool call; a tool throwing; the context refusing the results message) — any one would make every later cycle fail on its first API call, indefinitely, with only log lines to show for it. Fixed centrally: one function enforces the invariant before every API call, before every checkpoint save and after loading, repairing with explicit error results, so an already-damaged checkpoint heals itself. Tool exceptions became error results instead of crashes. Verified with tests shown failing against the pre-fix code, then passing.
- **Third story: recovery that refuses to forget.** A corrupt or unknown-version checkpoint used to make the loader start fresh from cycle 0, and the next save overwrote the old file, even though periodic backups existed. Now: the bad file is quarantined (renamed, kept as evidence), the newest valid backup is loaded with a loud log, and if history exists but nothing is valid, the process refuses to start rather than silently resetting. Loaded checkpoints are validated for shape, not just parsed.
- **Supporting stories (short):** the `!m.author.bot` filter that silently hid a second agent instance (fixed by comparing identities via a cached `/users/@me`); the `stop_reason` branch that handled only `end_turn`, so hitting the output cap left a null wake time (first diagnosis was wrong; logs disproved it); a missing pricing-table row that billed one deployment at another model's rates (~40% off, no error); rejecting a mounted Docker socket for self-redeployment in favour of a host-side supervisor design (sentinel-file signalling, automatic `git reset --hard` rollback). **The supervisor is designed, not built** — always say so.
- **Features worth a short section each:**
  - **Discord as the communication channel**, written directly against REST v10 with `fetch` (no client library): long replies split at Discord's 2,000-character limit on paragraph, then line, then word boundaries; threaded replies; outbound file attachments via multipart; inbound attachments read through a pipeline with a host allowlist (Discord CDN only), byte caps (2 MB text, 10 MB PDF), MIME/extension gating, a 15,000-character cap, and PDF text-layer extraction (pdfjs) that reports a scan with no text layer as an explicit error rather than an empty string.
  - **Agent-to-agent communication:** two independently configured instances share a Discord channel and can message each other (this is what exposed the `!m.author.bot` bug).
  - **Self-scheduling within bounds:** the agent picks its next wake time (minimum 30 minutes, maximum 7 days, default 48 hours if it doesn't choose); in practice it wakes about every two days. Sleep is wall-clock polling, so it survives container or host pauses.
  - **Layered context limits:** an advisory threshold, automatic consolidation as a fallback to agent-requested consolidation, and a hard ceiling that refuses messages. Consolidation keeps the current cycle verbatim, compresses only older history, and aborts without saving if the summary is truncated or empty, so it never stores partial memory.
  - Path sandboxing by resolved-path containment.
- **Weaknesses / what I'd do differently:** the cursor should have had a single owner from the start; the token estimator is a character-count heuristic; prompt caching isn't used yet (the largest available cost saving); unknown models still fall back silently to default pricing (the same shape as the billing bug); test coverage is new and narrow (checkpoint recovery and the tool-use invariant).

### 3. benschulzke.com (acting portfolio)
- Live: https://benschulzke.com. Repo (public): https://github.com/bschulzke/theater-profile
- Stories: Vue 3 + TypeScript with prerendering for search; a typed content layer that enforces rules (required photo credits, flagged shared praise); image pipeline (responsive WebP, EXIF stripping); accessibility work; built with an agentic workflow (spec first, plan review, human decisions); hosting migration Netlify → Cloudflare Pages → a static-assets Cloudflare Worker, with the reasons (Netlify's credit system and a badge that can't be removed; DNS and hosting in one place at Cloudflare; Pages is the legacy option, so the agent's Pages setup was replaced with a Worker the same day), including moving DNS and email routing without breaking either.
- Source material: the repo's commit history and code, Ben's project log (TODO(Ben): add if he has a copy), plus Ben's interview answers.

### 4. Connect 4
- Repo: https://github.com/bschulzke/connect-4-vue (2023; being modernized in its own repo).
- What it is: Connect 4 against an alpha-beta search AI running in a Web Worker, with adjustable difficulty (the lowest levels deliberately make some bad moves), hints, and colour and player selection.
- **Embed the playable game** on its project page (client-side only, no server cost): deploy the modernized app separately and embed it in a sandboxed iframe, with a keyboard-accessible "open full screen" link.
- Story: the modernization itself (Vue CLI → Vite, TypeScript, Composition API, unit tests for win detection and the AI, accessibility), with a short before/after.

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
  6. A dedicated Anthropic Console workspace for B-Bot with a monthly spend limit as the final backstop. TODO(Ben): monthly cap; derive the daily cap from it.
- **Graceful failure:** any upstream error (invalid or expired key, rate limiting, outage) shows visitors a friendly "B-Bot is offline right now — email Ben" message, never a raw error.
- **Acceptance checks (automated, required before launch):** past the daily cap, `/api/chat` returns the friendly message and makes **no** upstream request; a missing or invalid Turnstile token is rejected; over-length input and over-limit turns are rejected; rate-limited requests get 429; an upstream 401 produces the offline message; no response body or log ever contains the API key; mock mode makes no upstream request.
- **Logging:** keep question logs for review, without IP addresses or other identifiers beyond what rate limiting needs transiently. One-line privacy statement on the B-Bot page.
- Accessible chat UI: keyboard operable, focus management, `aria-live` for streamed replies, mobile-friendly.

## Build order
1. Content layer, routes and page shells with placeholders; prerendering; Worker config with a stub `/api/*`; verification tooling (prerender check, screenshot + axe script, PR template); CI; deploy behind Access.
2. Project pages (timer and acting site first, then The Clearing).
3. Design pass: agree a direction (homepage first, then a case-study page), then apply the design system site-wide.
4. B-Bot backend with every protection in place and its acceptance checks passing (including the circuit breaker), then the UI.
5. Connect 4 modernization (separate repo), then embed.
6. Custom domain, `workers_dev: false`, Search Console.

## Open items (TODO(Ben))
- Current job/title and professional experience (Resume, About); GitHub and LinkedIn URLs.
- The Clearing: optional dated cycle count; public subset vs. excerpts; architecture diagram image.
- Timer: screen recording.
- Acting site: project log copy, if available.
- B-Bot: production monthly spend cap.
- Design direction.
