<script setup lang="ts">
import type { Project } from '@/data/types'
import { projectPath } from '@/router/paths'

withDefaults(defineProps<{ project: Project; headingLevel?: 2 | 3 }>(), { headingLevel: 3 })
</script>

<template>
  <article class="project-card">
    <component :is="`h${headingLevel}`">
      <RouterLink :to="projectPath(project.slug)">{{ project.name }}</RouterLink>
      {{ ' ' }}
    </component>
    <p class="project-card__headline">{{ project.headline }}</p>
    <p>{{ project.summary }}</p>
  </article>
</template>
