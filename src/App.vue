<script setup lang="ts">
import { ref } from 'vue'

import BBotLauncher from '@/components/BBotLauncher.vue'
import ContactLinks from '@/components/ContactLinks.vue'
import { useCompactHeader } from '@/composables/useCompactHeader'
import { findProject } from '@/data/projects'
import { site } from '@/data/site'
import { projectPath } from '@/router/paths'

// Present only while B-Bot is live (its project page is published).
const bbotPage = findProject('b-bot') ? projectPath('b-bot') : undefined

const headerSlot = ref<HTMLElement>()
const header = ref<HTMLElement>()
const { compact } = useCompactHeader(headerSlot, header)
</script>

<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <div ref="headerSlot" class="site-header-slot">
    <header ref="header" class="site-header" :class="{ 'site-header--compact': compact }">
      <div class="site-header__inner">
        <RouterLink to="/" class="site-name">{{ site.name }}</RouterLink>
        <nav aria-label="Main">
          <ul class="inline-list">
            <li v-for="item in site.nav" :key="item.to">
              <RouterLink :to="item.to">{{ item.label }}</RouterLink>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  </div>

  <main id="main" tabindex="-1">
    <RouterView />
  </main>

  <footer class="site-footer">
    <ContactLinks include-acting />
    <RouterLink v-if="bbotPage" :to="bbotPage">How B-Bot works</RouterLink>
  </footer>

  <BBotLauncher />
</template>
