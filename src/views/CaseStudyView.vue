<script setup lang="ts">
import { computed } from 'vue'

import CaseStudy from '@/components/CaseStudy.vue'
import { findProject } from '@/data/projects'

import NotFoundView from './NotFoundView.vue'

const props = defineProps<{ slug: string }>()

const project = computed(() => findProject(props.slug))
</script>

<template>
  <CaseStudy v-if="project" :key="project.slug" :project="project" />
  <NotFoundView v-else />
</template>
