<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import { site } from '@/data/site'
import { filled } from '@/data/todo'

usePageMeta(site.pages.contact)

const email = filled(site.email)
</script>

<template>
  <h1>Contact</h1>
  <p v-if="email">
    Email Ben at <a :href="`mailto:${email}`">{{ email }}</a
    >.
  </p>
  <p v-else>A contact email is coming soon.</p>
</template>
