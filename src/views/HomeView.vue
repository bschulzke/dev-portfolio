<script setup lang="ts">
import ContactLinks from '@/components/ContactLinks.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { projects } from '@/data/projects'
import { site } from '@/data/site'
import { filled } from '@/data/todo'

usePageMeta(site.pages.home)

const intro = filled(site.intro)
const featured = projects.filter((p) => p.featured)
const hasMore = featured.length < projects.length
</script>

<template>
  <section aria-labelledby="home-title">
    <h1 id="home-title">{{ site.name }}</h1>
    <p class="lede">{{ site.positioning }}</p>
    <p v-if="intro">{{ intro }}</p>
    <ul class="inline-list">
      <li><RouterLink to="/resume">Resume</RouterLink></li>
    </ul>
    <ContactLinks />
  </section>

  <section aria-labelledby="featured-title">
    <h2 id="featured-title">Projects</h2>
    <ProjectCard v-for="project in featured" :key="project.slug" :project="project" />
    <p v-if="hasMore">
      <RouterLink to="/projects">{{ site.allProjectsLabel }}</RouterLink>
    </p>
  </section>

  <!-- B-Bot launcher goes here in build step 3. -->
</template>
