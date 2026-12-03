<script setup lang="ts">
import { computed } from 'vue'

import { linkify } from '@/bbot/linkify'
import { site } from '@/data/site'

// B-Bot text with its links made clickable. Rendered as text and link
// elements only, never as HTML.
const props = defineProps<{ text: string }>()
const siteOrigin = new URL(site.baseUrl).origin
const tokens = computed(() => linkify(props.text, siteOrigin))
</script>

<template>
  <template v-for="(token, i) in tokens" :key="i">
    <RouterLink v-if="token.kind === 'route'" :to="token.to">{{ token.text }}</RouterLink>
    <a v-else-if="token.kind === 'external'" :href="token.href" rel="noopener">{{ token.text }}</a>
    <a v-else-if="token.kind === 'email'" :href="token.href">{{ token.text }}</a>
    <template v-else>{{ token.text }}</template>
  </template>
</template>
