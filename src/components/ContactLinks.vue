<script setup lang="ts">
import { computed } from 'vue'

import { site } from '@/data/site'
import { filled } from '@/data/todo'
import type { Link } from '@/data/types'

const props = defineProps<{ includeActing?: boolean }>()

// Only links that have been filled in; placeholders are left out entirely.
const links = computed(() => {
  const result: Link[] = []
  const github = filled(site.github)
  const linkedin = filled(site.linkedin)
  const email = filled(site.email)
  if (github) result.push({ label: 'GitHub', href: github })
  if (linkedin) result.push({ label: 'LinkedIn', href: linkedin })
  if (email) result.push({ label: 'Email', href: `mailto:${email}` })
  if (props.includeActing) result.push(site.actingSite)
  return result
})
</script>

<template>
  <ul v-if="links.length" class="inline-list">
    <li v-for="link in links" :key="link.href">
      <a :href="link.href">{{ link.label }}</a>
    </li>
  </ul>
</template>
