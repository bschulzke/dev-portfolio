<script setup lang="ts">
import { computed, ref } from 'vue'

import ProjectCard from '@/components/ProjectCard.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { projects } from '@/data/projects'
import { site } from '@/data/site'

usePageMeta(site.pages.projects)

const allTech = [...new Set(projects.flatMap((p) => p.stack))]
const selected = ref<string[]>([])

const visible = computed(() =>
  projects.filter((p) => selected.value.every((tech) => p.stack.includes(tech))),
)

const statusText = computed(() =>
  visible.value.length === 0
    ? 'No projects match these technologies.'
    : `Showing ${visible.value.length} of ${projects.length} projects`,
)

function toggle(tech: string) {
  selected.value = selected.value.includes(tech)
    ? selected.value.filter((t) => t !== tech)
    : [...selected.value, tech]
}
</script>

<template>
  <h1>Projects</h1>

  <div class="tech-filter">
    <div class="tech-filter-tags" role="group" aria-label="Filter by technology">
      <button
        v-for="tech in allTech"
        :key="tech"
        type="button"
        class="tech-tag"
        :aria-pressed="selected.includes(tech) ? 'true' : 'false'"
        @click="toggle(tech)"
      >
        {{ tech }}
      </button>
    </div>
    
    <button type="button" class="tech-reset" @click="selected = []" :disabled="!selected.length">Reset filters</button>
    <p role="status" class="tech-filter-status">{{ statusText }}</p>
  </div>

  <ProjectCard
    v-for="project in visible"
    :key="project.slug"
    :project="project"
    :heading-level="2"
  />
</template>
