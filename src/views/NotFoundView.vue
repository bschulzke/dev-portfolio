<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import { site } from '@/data/site'

usePageMeta(site.pages.notFound)
</script>

<template>
  <h1>Page not found</h1>
  <p>
    There’s no page at this address. Try the <RouterLink to="/">home page</RouterLink> or the
    <RouterLink to="/projects">projects</RouterLink>.
  </p>
</template>
