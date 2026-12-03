import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { site } from '../src/data/site.ts'
import { canonicalUrl, sitemapPaths } from '../src/router/paths.ts'

export function sitemapXml(): string {
  const urls = sitemapPaths
    .map((path) => `  <url><loc>${canonicalUrl(site.baseUrl, path)}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
}

export function robotsTxt(): string {
  return `User-agent: *
Allow: /

Sitemap: ${site.baseUrl}/sitemap.xml
`
}

/** Writes sitemap.xml and robots.txt into the build output directory. */
export async function writeSitemap(outDir: string): Promise<void> {
  await writeFile(join(outDir, 'sitemap.xml'), sitemapXml())
  await writeFile(join(outDir, 'robots.txt'), robotsTxt())
}
