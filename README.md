# dev.benschulzke.com

Source for Ben Schulzke's developer portfolio: a full-stack engineer building reliable web apps and LLM-powered systems.

The site is meant to read as credible to someone technical who checks the details:

- **Every fact lives in typed data files** (`src/data/`). Pages render from data, so copy changes never touch components.
- **No inflated claims.** Numbers come from Ben or from the code. Anything not yet supplied is an explicit placeholder that pages hide (see [Placeholders](#placeholders)).
- **Readable without JavaScript.** Every page is prerendered to static HTML with its own title, meta description, Open Graph tags and canonical URL.

[`CLAUDE.md`](./CLAUDE.md) holds the full project brief: positioning, site map, case-study template, B-Bot design and build order.

## Stack

- Vue 3, TypeScript and Vite, with Vue Router
- [vite-ssg](https://github.com/antfu-collective/vite-ssg) for prerendering and [@unhead/vue](https://unhead.unjs.io/) for head tags
- Vitest (unit), Playwright (browser smoke tests), oxlint, ESLint and Prettier
- One Cloudflare Worker: static assets for the site, plus a Worker script for `/api/*` (B-Bot's backend, with a SQLite-backed Durable Object as its ledger)

## Repository layout

```
src/
  data/          content: site, about, resume, projects, bbot (+ types, placeholder helpers)
  views/         one component per page
  components/    shared pieces (CaseStudy renders the case-study template)
  composables/   usePageMeta (title, description, canonical, Open Graph); useBBot (shared chat state)
  bbot/          B-Bot's browser side: API client, conversation state, Turnstile, reply links
  router/        routes, plus paths.ts (shared by prerender, sitemap and checks)
worker/          Cloudflare Worker: router, security headers, bbot/ (B-Bot backend)
scripts/         build helpers: sitemap, post-build checks, placeholder list
public/          copied into the build: _headers, .assetsignore, favicon
e2e/             Playwright tests against the built site in the real Worker runtime
wrangler.jsonc   Worker configuration
```

## Local development

Requires Node 24 (see `.nvmrc`).

```sh
npm install
npm run dev:worker       # B-Bot's Worker (wrangler dev) on :8787, for npm run dev to proxy /api/* to
npm run dev              # Vite dev server with hot reload; /api/* is proxied to wrangler dev on :8787
npm run preview:worker   # build, then serve dist/ through the real Worker with wrangler dev
```

## Editing content

Content lives in `src/data/*.ts`, typed by `src/data/types.ts`. Projects appear in the order of `allProjects` in `src/data/projects.ts`. Each published project gets a case-study page at `/projects/<slug>`; one with `published: false` is a draft that appears nowhere on the site (no card, page, sitemap entry or B-Bot knowledge) but is still covered by the data checks and `npm run todos`.

### Placeholders

Facts that only Ben can supply are written as `todo('note')` and typed `Pending<T>`. Components render a pending field only after checking it with `filled()` / `isFilled()`, so a placeholder never reaches a visitor: its section, link or sentence is left out instead.

```sh
npm run todos   # list every open placeholder, by file and field
```

If a placeholder ever leaks into a page, its rendered text contains `__todo__`, and the post-build check fails the build.

## Checks

```sh
npm run check:lint   # oxlint + ESLint, no auto-fix (what CI runs)
npm run lint         # same, with auto-fix
npm run type-check   # vue-tsc across app, tests, Node scripts and the Worker
npm run types:worker # regenerate worker/worker-configuration.d.ts after editing wrangler.jsonc
npx vitest run       # unit tests
npm run build        # type-check + prerender + check:dist
npm run test:e2e     # builds (build:e2e), then Playwright (first run: npx playwright install chromium)
npm run screenshots  # every route at 390 and 1280 px, light and dark, into screenshots/ (git-ignored), with axe
npm run check:prerender # same as check:dist: titles, descriptions, Open Graph, canonical links, sitemap
```

**Design.** "Technical journal": Source Serif 4 for text and Source Code Pro for code and labels (both OFL-1.1, self-hosted through Fontsource, since the CSP allows fonts only from the site itself), warm paper and ink with one oxblood accent, and a dark theme that follows the system setting. All tokens are in `src/styles/tokens.css`; page styles in `src/styles/base.css` use only tokens.

**Design checks.** These run in CI:

- **Contrast** (unit test, `src/styles/__tests__/contrast.spec.ts`): every token pair in `src/styles/contrast-pairs.ts`, and every `--syntax-*` colour on the code background, meets WCAG AA in light and dark (4.5:1 text, 3:1 focus rings and control borders). Colours live only in `src/styles/tokens.css`.
- **Browser checks** (`e2e/quality.spec.ts`, against `npm run build:e2e`, which shows B-Bot's launcher):
  - axe reports no serious or critical violations on any route, in light or dark;
  - no route scrolls sideways at 390 px;
  - case-study text measures 55–80 characters a line at 1280 px (the target is about 60–75);
  - a keyboard-focused link and button show a focus ring at least 2 px wide with 3:1 contrast.

`npm run screenshots` runs axe and the sideways-scroll check too, and also saves focus-ring shots of a link and the B-Bot launcher.

The end-to-end tests start their own `wrangler dev` on port 8789 with separate local state (`.wrangler/e2e-state`), so they never touch the development Worker on 8787 that Vite forwards `/api/*` to. They never reuse a running server: if something still holds 8789, the run fails instead of testing a stale Worker. That Worker loads `e2e/worker.env` instead of `.dev.vars`: B-Bot's mock mode, Turnstile's test secret and a throwaway signing key, all public and test-only. So browser tests never call Anthropic and need no secrets, in CI or locally; `e2e/bbot.spec.ts` drives a whole conversation that way. It stubs the Turnstile widget script, so the browser loads nothing from Cloudflare; the Worker's server-side siteverify call still goes to Cloudflare, so the test needs network access for that.

`npm run check:dist` verifies the built site: every expected page exists and no others do; every page has a unique title, meta description, Open Graph tags, and a canonical link (or `noindex`); no placeholders and no inline scripts or styles (the CSP forbids them); the sitemap lists exactly the indexable pages; and every line of B-Bot's knowledge document appears on a page.

CI (`.github/workflows/ci.yml`) runs lint, format check, type-check, a freshness check of the generated Worker types, unit tests, build and `check:dist` on every pull request and on pushes to `development` and `main`.

## Deployment

- **Branches:** each change gets its own feature branch from `main` (e.g. `fix/wrangler-dev-origin`) and goes back by pull request, using `.github/pull_request_template.md`. GitHub requires CI to pass first, and every merge to `main` deploys to production.
- **Hosting:** one Cloudflare Worker (`wrangler.jsonc`). Static assets come from `dist/`; only `/api/*` runs the Worker script. Unknown paths get `404.html` with a 404 status. `/about` serves `about.html` directly.
- **Domain:** served only at `dev.benschulzke.com`, a Worker custom domain (`routes` in `wrangler.jsonc`); the `workers.dev` URL is off.
- **Builds:** Cloudflare Workers Builds (Cloudflare's Git integration) builds with `npm run build && npx vitest run` and deploys with `npx wrangler deploy`. Pushes to `main` deploy production. Non-production branch builds are off: Cloudflare doesn't generate version (preview) URLs for a Worker with a Durable Object, so `preview_urls` is off too. No Cloudflare credentials are stored in GitHub.
- **Manual deploy** (rarely needed): `npm run deploy`.

### Security headers

`public/_headers` sets HSTS (`max-age=31536000`, no preload), a strict Content Security Policy, `nosniff`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy` on every static response, and immutable caching for hashed files under `/assets/`. The Worker script sets the same security headers on `/api/*` responses (`worker/security-headers.ts`), and a unit test keeps the two in step.

## B-Bot

### Backend

`POST /api/session` exchanges a Cloudflare Turnstile token for a signed, hour-long session token. `POST /api/chat` takes `{ messages }` with that token as a Bearer header and streams the reply as server-sent events. Checks run cheapest first: session token, per-session rate limit, request caps, then the ledger. Only a request the ledger approves reaches Anthropic.

- **Model and prices:** `worker/bbot/config.ts` (Claude Haiku 5.5, low effort, 1,024 output tokens, prompt caching on the knowledge document).
- **Ledger** (`worker/bbot/ledger-core.ts`, one Durable Object): reserves each request's worst-case cost against the daily budget ($5 a month, so $0.16 a day), then settles it to the real cost. It also counts turns per session and keeps the question log for 30 days, without IP addresses or other identifiers. If the ledger can't be reached, requests are refused.
- **Knowledge:** `worker/bbot/knowledge.ts` builds it from `src/data/`, the same source as the pages.
- **Weekly digest:** a cron trigger emails the past week's questions to the `DIGEST_TO` secret every Monday.
- **Tests:** the ledger runs against Node's built-in SQLite, and every refusal path is tested with a fake Anthropic client, so the tests never call the API.

### Chat UI

A launcher on every page opens the chat panel (`src/components/BBotLauncher.vue`, `BBotPanel.vue`). It renders only after the app mounts in a browser, so prerendered pages never show a button that can't work, and the Turnstile script loads only when a visitor opens the panel (the CSP allows `challenges.cloudflare.com` for scripts and frames). The widget uses `interaction-only`, so most visitors never see it.

- **Conversation** (`src/bbot/conversation.ts`): the browser keeps the history and sends only completed exchanges, dropping the oldest to fit the history cap. A failed reply stays on screen but out of the history. The turn limit or an expired session ends the conversation with a "Start a new conversation" button; the daily budget ends it without one.
- **Replies** are rendered as text, never HTML. Only `http(s)` URLs and email addresses become links (`src/bbot/linkify.ts`); this site's URLs become router links.
- **Accessibility:** focus moves to the question box on open and back to the launcher on close or Escape; the conversation is a labelled, keyboard-scrollable region; a polite live region announces status changes and each finished reply once, not chunk by chunk.
- **Limits** (question length, questions per conversation, history size) come from `src/data/bbot.ts`, so the page, the UI and the Worker state the same numbers.

B-Bot shows only when `status` in `src/data/bbot.ts` is `'live'` and the site key is filled in. In development, and in a build made with `VITE_BBOT_PREVIEW=true`, it shows with Turnstile's always-pass test site key, which pairs with the test secret in `.dev.vars`.

### Setup (Cloudflare and Anthropic dashboards)

1. Anthropic Console: a workspace for B-Bot with a monthly spend limit of $5, and an API key in it.
2. Cloudflare Turnstile: a widget for the site's hostnames. Its site key goes in `turnstileSiteKey` in `src/data/bbot.ts` (site keys are public); its secret key goes in the Worker.
3. Cloudflare Email Service: onboard `benschulzke.com` for sending, and verify the digest recipient as a destination address.
4. Worker secrets: `npx wrangler secret put` for each of `ANTHROPIC_API_KEY`, `TURNSTILE_SECRET_KEY`, `SESSION_SIGNING_KEY` (at least 32 random characters) and `DIGEST_TO`.

For local development, put the same names in `.dev.vars`. Turnstile's test secret `1x0000000000000000000000000000000AA` accepts the dummy token `XXXX.DUMMY.TOKEN.XXXX`. Test the digest with `curl http://127.0.0.1:8787/cdn-cgi/local/scheduled`; locally the email is written to `.wrangler/tmp/` instead of being sent.

### Mock mode

With `BBOT_MOCK=true` (in `.dev.vars`, or the browser tests' `e2e/worker.env`), `/api/chat` streams a fixed placeholder reply instead of calling Anthropic, and needs no API key (`worker/bbot/mock.ts`). Everything else still runs: Turnstile, sessions, rate limits, request caps and the ledger, which records mock replies at no cost with the outcome `mock`, so they never pass for real answers. Only the exact value `true` turns it on, and only for requests to a loopback host (`localhost`, `127.0.0.1`, `[::1]`), which only `wrangler dev` serves. On the deployed Worker the flag is ignored and logged, even if it is set as a secret or dashboard variable, and a unit test also fails if `wrangler.jsonc` ever sets it.

Start `wrangler dev` through the npm scripts (`dev:worker`, `preview:worker`) or with `--infer-origin-from-routes=false`. Otherwise `wrangler dev` presents every request as coming to the custom-domain route, `dev.benschulzke.com`, so mock mode stays off.

## Secrets

There are none in this repository, ever. API keys live only as Cloudflare Worker secrets. Local secrets go in `.dev.vars`, which is git-ignored.
