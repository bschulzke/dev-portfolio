<script setup lang="ts">
import BBotLauncher from '@/components/BBotLauncher.vue'
import ContactLinks from '@/components/ContactLinks.vue'
import { site } from '@/data/site'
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
  </footer>

  <BBotLauncher />
</template>
