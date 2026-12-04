<script setup lang="ts">
import BBotLauncher from '@/components/BBotLauncher.vue'
import ContactLinks from '@/components/ContactLinks.vue'
import { findProject } from '@/data/projects'
import { site } from '@/data/site'
import { projectPath } from '@/router/paths'

// Present only while B-Bot is live (its project page is published).
const bbotPage = findProject('b-bot') ? projectPath('b-bot') : undefined
</script>

<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <RouterLink to="/" class="site-name">{{ site.name }}</RouterLink>
    <nav aria-label="Main">
      <ul class="inline-list">
        <li v-for="item in site.nav" :key="item.to">
          <RouterLink :to="item.to">{{ item.label }}</RouterLink>
        </li>
      </ul>
    </nav>
  </header>

  <main id="main" tabindex="-1">
    <RouterView />
  </main>

  <footer class="site-footer">
    <ContactLinks include-acting />
    <RouterLink v-if="bbotPage" :to="bbotPage">How B-Bot works</RouterLink>
  </footer>

  <BBotLauncher />
</template>
