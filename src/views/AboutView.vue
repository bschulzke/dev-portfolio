<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import { about } from '@/data/about'
import { site } from '@/data/site'
import { filled } from '@/data/todo'

usePageMeta(site.pages.about)

const bio = filled(about.bio) ?? []
const acting = filled(about.acting)
const { primary, secondary } = about.nextSteps
const isInternal = (href: string) => href.startsWith('/')
</script>

<template>
  <h1>About</h1>
  <p v-for="(paragraph, i) in bio" :key="i">{{ paragraph }}</p>

  <nav class="next-steps" aria-label="Next steps">
    <p class="next-steps__primary">
      <RouterLink v-if="isInternal(primary.href)" :to="primary.href">{{
        primary.label
      }}</RouterLink>
      <a v-else :href="primary.href">{{ primary.label }}</a>
    </p>
    <ul v-if="secondary.length" class="inline-list">
      <li v-for="link in secondary" :key="link.href">
        <RouterLink v-if="isInternal(link.href)" :to="link.href">{{ link.label }}</RouterLink>
        <a v-else :href="link.href">{{ link.label }}</a>
      </li>
    </ul>
  </nav>

  <h2>Education</h2>
  <p>{{ about.education.degree }}, {{ about.education.school }}, {{ about.education.year }}</p>

  <h2>Acting</h2>
  <p v-if="acting">{{ acting }}</p>
  <p>
    <a :href="site.actingSite.href">{{ site.actingSite.label }}</a>
  </p>
</template>
