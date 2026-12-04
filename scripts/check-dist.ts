// Post-build checks on the prerendered site in dist/. Run: npm run check:dist
// Fails (exit code 1) if any check fails, listing every problem found.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { site } from '../src/data/site.ts'
import { knowledgeDocument, knowledgeLines } from '../worker/bbot/knowledge.ts'
import {
  canonicalUrl,
  htmlFileFor,
  noindexPaths,
  prerenderPaths,
  sitemapPaths,
} from '../src/router/paths.ts'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const problems: string[] = []

function allFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? allFiles(full) : [full]
  })
}

function attr(html: string, pattern: RegExp): string | undefined {
  return pattern.exec(html)?.[1]
}

if (!existsSync(dist)) {
  console.error('dist/ does not exist. Run the build first.')
  process.exit(1)
}

// 1. Every expected page exists, and no unexpected HTML pages do.
const expectedFiles = new Set(prerenderPaths.map(htmlFileFor))
const htmlFiles = allFiles(dist)
  .filter((f) => f.endsWith('.html'))
  .map((f) => relative(dist, f).replaceAll('\\', '/'))
for (const file of expectedFiles) {
  if (!htmlFiles.includes(file)) problems.push(`missing page: ${file}`)
}
for (const file of htmlFiles) {
  if (!expectedFiles.has(file)) problems.push(`unexpected page: ${file}`)
}

// 2. Per-page checks.
const titles = new Map<string, string>()
for (const path of prerenderPaths) {
  const file = htmlFileFor(path)
  if (!htmlFiles.includes(file)) continue
  const html = readFileSync(join(dist, file), 'utf8')

  if (html.includes('__todo__')) problems.push(`${file}: a placeholder (__todo__) was rendered`)

  // The CSP allows scripts and styles only from files ('self'), never inline.
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) problems.push(`${file}: inline <script>`)
  if (/<style[\s>]/i.test(html)) problems.push(`${file}: inline <style>`)
  if (/\sstyle="/i.test(html)) problems.push(`${file}: inline style attribute`)

  const title = attr(html, /<title>([^<]*)<\/title>/)
  if (!title) problems.push(`${file}: missing <title>`)
  else if (titles.has(title)) problems.push(`${file}: title duplicates ${titles.get(title)}`)
  else titles.set(title, file)

  for (const [label, pattern] of [
    ['meta description', /<meta name="description" content="([^"]+)"/],
    ['og:title', /<meta property="og:title" content="([^"]+)"/],
    ['og:description', /<meta property="og:description" content="([^"]+)"/],
    ['og:url', /<meta property="og:url" content="([^"]+)"/],
  ] as const) {
    if (!attr(html, pattern)) problems.push(`${file}: missing ${label}`)
  }

  // Favicon: SVG for current browsers, ICO for the rest.
  if (!/<link rel="icon" href="\/favicon\.svg" type="image\/svg\+xml">/.test(html)) {
    problems.push(`${file}: missing SVG favicon link`)
  }
  if (!/<link rel="icon" href="\/favicon\.ico" sizes="32x32">/.test(html)) {
    problems.push(`${file}: missing ICO favicon link`)
  }

  const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/)
  const noindex = html.includes('<meta name="robots" content="noindex"')
  if (noindexPaths.includes(path)) {
    if (!noindex) problems.push(`${file}: should be noindex`)
    if (canonical) problems.push(`${file}: noindex page should not have a canonical link`)
  } else {
    if (noindex) problems.push(`${file}: unexpected noindex`)
    const expected = canonicalUrl(site.baseUrl, path)
    if (canonical !== expected) {
      problems.push(`${file}: canonical is ${canonical ?? 'missing'}, expected ${expected}`)
    }
  }
}

// 3. The sitemap lists exactly the indexable pages.
const sitemapFile = join(dist, 'sitemap.xml')
if (!existsSync(sitemapFile)) {
  problems.push('missing sitemap.xml')
} else {
  const listed = [...readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1])
    .sort()
  const expected = sitemapPaths.map((p) => canonicalUrl(site.baseUrl, p)).sort()
  if (JSON.stringify(listed) !== JSON.stringify(expected)) {
    problems.push(`sitemap.xml lists ${listed.join(', ')}; expected ${expected.join(', ')}`)
  }
}

// 4. SVGs (diagrams): accessible, and nothing the CSP would block.
const textFiles = allFiles(dist).filter((f) => /\.(html|svg|xml|txt)$/.test(f))
for (const full of textFiles.filter((f) => f.endsWith('.svg'))) {
  const file = relative(dist, full).replaceAll('\\', '/')
  const svg = readFileSync(full, 'utf8')
  if (!/<title[\s>]/.test(svg)) problems.push(`${file}: SVG has no <title>`)
  if (/<script[\s>]/i.test(svg)) problems.push(`${file}: SVG contains a <script>`)
  // One exception: the favicon's dark-mode colour needs a media query, which only
  // a <style> can hold. Used as an image (as a favicon is), it isn't blocked by
  // the CSP; e2e/favicon.spec.ts checks the colour in both themes. Only that one
  // rule is allowed, and only in favicon.svg.
  const style = /<style[\s>][\s\S]*?<\/style>/gi
  const styles = svg.match(style) ?? []
  const faviconRule =
    /^<style>@media \(prefers-color-scheme: dark\) \{ path \{ fill: #[0-9a-f]{6}; \} \}<\/style>$/i
  const allowed = file === 'favicon.svg' && styles.length === 1 && faviconRule.test(styles[0]!)
  if (/<style[\s>]/i.test(svg) && !allowed) {
    problems.push(`${file}: SVG contains a <style> (use attributes)`)
  }
}

// 5. Privacy: nothing from The Clearing's private files may appear in the site.
const forbidden = ['kernel.ts', 'consolidation.ts', 'agent/consolidation', '.env']
for (const full of textFiles) {
  const text = readFileSync(full, 'utf8')
  for (const word of forbidden) {
    if (text.includes(word)) {
      problems.push(`${relative(dist, full).replaceAll('\\', '/')}: contains "${word}"`)
    }
  }
}

// 6. Deployment files.
for (const file of [
  'robots.txt',
  '_headers',
  '.assetsignore',
  '404.html',
  'favicon.svg',
  'favicon.ico',
]) {
  if (!existsSync(join(dist, file))) problems.push(`missing ${file}`)
}

// 6b. Media: every <video> a page uses, and its poster, is in the build, and no file is over
// Cloudflare's 25 MiB limit for a single static asset (it would fail to deploy).
const MAX_ASSET_BYTES = 25 * 1024 * 1024
for (const full of allFiles(dist)) {
  const bytes = statSync(full).size
  if (bytes > MAX_ASSET_BYTES) {
    const file = relative(dist, full).replaceAll('\\', '/')
    problems.push(`${file}: ${(bytes / 1024 / 1024).toFixed(1)} MiB, over the 25 MiB asset limit`)
  }
}
for (const full of allFiles(dist).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(full, 'utf8')
  const refs = [...html.matchAll(/<video[^>]*>/g)].flatMap(([tag]) =>
    [...tag.matchAll(/\s(?:src|poster)="([^"]+)"/g)].map((m) => m[1]!),
  )
  for (const src of refs) {
    if (!src.startsWith('/') || !existsSync(join(dist, src))) {
      problems.push(
        `${relative(dist, full).replaceAll('\\', '/')}: video file ${src} is not in the build`,
      )
    }
  }
}

// 7. B-Bot's knowledge: private and placeholder-free, and every fact in it
// also appears on a page, so the site stays complete without B-Bot.
function pageText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
}
const knowledge = knowledgeDocument()
for (const word of [...forbidden, '__todo__']) {
  if (knowledge.includes(word)) problems.push(`B-Bot knowledge: contains "${word}"`)
}
// Visible text, plus link targets (B-Bot gives URLs that pages show as links).
const pages = htmlFiles
  .filter((f) => f.endsWith('.html'))
  .map((f) => readFileSync(join(dist, f), 'utf8'))
  .map((html) =>
    [pageText(html), ...[...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])].join('\n'),
  )
  .join('\n')
let knowledgeChecked = 0
for (const { text } of knowledgeLines()) {
  const fact = text.replaceAll('`', '').replace(/\s+/g, ' ').trim()
  knowledgeChecked++
  if (!pages.includes(fact))
    problems.push(`B-Bot knowledge: not on any page: "${fact.slice(0, 80)}"`)
}

if (problems.length) {
  console.error(`check:dist found ${problems.length} problem(s):`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log(
  `check:dist passed: ${prerenderPaths.length} pages, sitemap and headers OK; ` +
    `all ${knowledgeChecked} B-Bot knowledge lines appear on a page.`,
)
