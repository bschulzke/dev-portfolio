// Route paths, shared by the router, the prerender config, the sitemap and
// scripts/check-dist.ts. Plain TypeScript with .ts imports so Node can run it.
import { projects } from '../data/projects.ts'

export const projectPath = (slug: string): string => `/projects/${slug}`

export const notFoundPath = '/404'

/** Every path rendered to static HTML. */
export const prerenderPaths: string[] = [
  '/',
  '/projects',
  ...projects.map((p) => projectPath(p.slug)),
  '/about',
  '/resume',
  '/contact',
  notFoundPath,
]

/** Paths that must not be indexed: the 404 page. */
export const noindexPaths: string[] = [notFoundPath]

export const sitemapPaths: string[] = prerenderPaths.filter((p) => !noindexPaths.includes(p))

/** Output file for a path with vite-ssg's flat dirStyle. */
export function htmlFileFor(path: string): string {
  return path === '/' ? 'index.html' : `${path.slice(1)}.html`
}

/** Canonical URL for a path: no trailing slash except the root. */
export function canonicalUrl(baseUrl: string, path: string): string {
  return path === '/' ? `${baseUrl}/` : `${baseUrl}${path.replace(/\/+$/, '')}`
}
