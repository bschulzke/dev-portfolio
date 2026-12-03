<script setup lang="ts">
import { computed } from 'vue'

import { parseInline } from '@/data/content'

// Renders text with `inline code` as text nodes only: content never becomes HTML.
const props = defineProps<{ text: string }>()

const segments = computed(() => parseInline(props.text))
</script>

<template>
  <template v-for="(segment, i) in segments" :key="i">
    <code v-if="segment.code">{{ segment.text }}</code>
    <template v-else>{{ segment.text }}</template>
  </template>
</template>
