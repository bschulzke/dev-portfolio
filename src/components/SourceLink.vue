<script setup lang="ts">
import { permalink, sourceLabel } from '@/data/content'
import type { SourceRef } from '@/data/types'

defineProps<{ source: SourceRef }>()
</script>

<template>
  <!-- A private repository would only give visitors a 404, so it is never linked. -->
  <span v-if="source.private" class="source-private">From {{ sourceLabel(source) }}</span>
  <a v-else :href="permalink(source)">Source: {{ sourceLabel(source) }}</a>
</template>
