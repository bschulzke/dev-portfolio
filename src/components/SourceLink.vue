<script setup lang="ts">
import { permalink, sourceLabel } from '@/data/content'
import type { SourceRef } from '@/data/types'

defineProps<{ source: SourceRef }>()
</script>

<template>
  <a :href="permalink(source)">Source: {{ sourceLabel(source) }}</a>
</template>
