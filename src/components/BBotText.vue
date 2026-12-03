<script setup lang="ts">
import { computed } from 'vue'

import BBotInline from '@/components/BBotInline.vue'
import { parseInline } from '@/bbot/markdown'
import { site } from '@/data/site'

// One line of B-Bot text (an error or notice) with its links and emphasis.
const props = defineProps<{ text: string }>()
const siteOrigin = new URL(site.baseUrl).origin
const nodes = computed(() => parseInline(props.text, siteOrigin))
</script>

<template>
  <BBotInline :nodes="nodes" />
</template>
