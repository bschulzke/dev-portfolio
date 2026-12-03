import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'

import { site } from '@/data/site'
import type { PageMeta } from '@/data/types'
import { canonicalUrl, noindexPaths } from '@/router/paths'

/**
 * Sets the document title, meta description, canonical link and Open Graph
 * tags for the current page. Prerendering writes these into each page's HTML.
 */
export function usePageMeta(meta: MaybeRefOrGetter<PageMeta>) {
  const route = useRoute()

  const page = computed(() => {
    const { title, description } = toValue(meta)
    const path = route.path
    const noindex = noindexPaths.includes(path) || route.name === 'not-found'
    return { title, description, url: canonicalUrl(site.baseUrl, path), noindex }
  })

  useHead({
    title: computed(() => page.value.title),
    meta: computed(() => [
      { name: 'description', content: page.value.description },
      { property: 'og:title', content: page.value.title },
      { property: 'og:description', content: page.value.description },
      { property: 'og:url', content: page.value.url },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: site.name },
      { name: 'twitter:card', content: 'summary' },
      ...(page.value.noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    ]),
    link: computed(() => (page.value.noindex ? [] : [{ rel: 'canonical', href: page.value.url }])),
  })
}
