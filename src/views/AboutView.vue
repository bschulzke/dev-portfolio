<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import { about } from '@/data/about'
import { site } from '@/data/site'
import { filled } from '@/data/todo'

usePageMeta(site.pages.about)

const bio = filled(about.bio) ?? []
const acting = filled(about.acting)
</script>

<template>
  <h1>About</h1>
  <p v-for="(paragraph, i) in bio" :key="i">{{ paragraph }}</p>

  <h2>Education</h2>
  <p>{{ about.education.degree }}, {{ about.education.school }}, {{ about.education.year }}</p>

  <p v-if="acting">{{ acting }}</p>
  <p>
    <a :href="site.actingSite.href">{{ site.actingSite.label }}</a>
  </p>
</template>
