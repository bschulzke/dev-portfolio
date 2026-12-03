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
- One Cloudflare Worker: static assets for the site, plus a Worker script for `/api/*` (a stub until B-Bot is built)

## Repository layout

```
src/
  data/          content: site, about, resume, projects, bbot (+ types, placeholder helpers)
  views/         one component per page
  components/    shared pieces (CaseStudy renders the case-study template)
  composables/   usePageMeta: title, description, canonical, Open Graph
  router/        routes, plus paths.ts (shared by prerender, sitemap and checks)
worker/          Cloudflare Worker script (/api/*) and its security headers
scripts/         build helpers: sitemap, post-build checks, placeholder list
public/          copied into the build: _headers, .assetsignore, favicon
e2e/             Playwright tests against the built site in the real Worker runtime
wrangler.jsonc   Worker configuration
```

## Local development

Requires Node 24 (see `.nvmrc`).

```sh
npm install
npm run dev              # Vite dev server with hot reload (no Worker)
npm run preview:worker   # build, then serve dist/ through the real Worker with wrangler dev
```

## Editing content

Content lives in `src/data/*.ts`, typed by `src/data/types.ts`. Projects appear in the order of the `projects` array in `src/data/projects.ts`, and each one gets a case-study page at `/projects/<slug>`.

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
npx vitest run       # unit tests
npm run build        # type-check + prerender + check:dist
npm run test:e2e     # Playwright, after a build (first run: npx playwright install chromium)
```

`npm run check:dist` verifies the built site: every expected page exists and no others do; every page has a unique title, meta description, Open Graph tags, and a canonical link (or `noindex`); no placeholders and no inline scripts or styles (the CSP forbids them); and the sitemap lists exactly the indexable pages.

CI (`.github/workflows/ci.yml`) runs lint, format check, type-check, unit tests, build and `check:dist` on every pull request and on pushes to `development` and `main`.

## Deployment

- **Branches:** until launch, work happens directly on `main`. After launch, work may move to `development`, with releases going out by merging to `main`.
- **Hosting:** one Cloudflare Worker (`wrangler.jsonc`). Static assets come from `dist/`; only `/api/*` runs the Worker script. Unknown paths get `404.html` with a 404 status. `/about` serves `about.html` directly.
- **Builds:** Cloudflare Workers Builds (Cloudflare's Git integration) builds with `npm run build`. Pushes to `main` deploy production; other branches upload preview versions with their own preview URLs. No Cloudflare credentials are stored in GitHub.
- **Access:** until the custom domain is live, the `workers.dev` URL and the preview URLs sit behind Cloudflare Access.
- **Manual deploy** (rarely needed): `npm run deploy`.

### Security headers

`public/_headers` sets HSTS (`max-age=31536000`, no preload), a strict Content Security Policy, `nosniff`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy` on every static response, and immutable caching for hashed files under `/assets/`. The Worker script sets the same security headers on `/api/*` responses (`worker/security-headers.ts`), and a unit test keeps the two in step.

## Secrets

There are none in this repository, ever. API keys (for B-Bot, later) live only as Cloudflare Worker secrets. Local secrets go in `.dev.vars`, which is git-ignored.
