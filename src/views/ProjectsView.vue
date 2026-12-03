<script setup lang="ts">
import ProjectCard from '@/components/ProjectCard.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { projects } from '@/data/projects'
import { site } from '@/data/site'

usePageMeta(site.pages.projects)
</script>

<template>
  <h1>Projects</h1>
  <ProjectCard
    v-for="project in projects"
    :key="project.slug"
    :project="project"
    :heading-level="2"
  />
</template>
