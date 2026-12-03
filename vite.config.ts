import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import type { ViteSSGOptions } from 'vite-ssg'

import { prerenderPaths } from './src/router/paths.ts'
import { writeSitemap } from './scripts/sitemap.ts'

const outDir = fileURLToPath(new URL('./dist', import.meta.url))

const ssgOptions: ViteSSGOptions = {
  // `/about` -> `about.html`, so Cloudflare serves `/about` with no redirect.
  dirStyle: 'flat',
  // Every page, including one per project and 404.html, comes from the data.
  includedRoutes: () => prerenderPaths,
  // Keep CSS in external files (no inlined critical CSS), so the CSP can stay strict.
  beastiesOptions: false,
  formatting: 'none',
  onFinished: () => writeSitemap(outDir),
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir,
    // Never inline fonts as data: URLs: the CSP allows fonts only from 'self'.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
  // In development, /api/* goes to `wrangler dev` (B-Bot's Worker) on port 8787.
  server: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  ssgOptions,
})
