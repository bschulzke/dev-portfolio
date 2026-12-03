<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import { bbot } from '@/data/bbot'
import { site } from '@/data/site'

usePageMeta(site.pages.bbot)
</script>

<template>
  <h1>How B-Bot works</h1>
  <p v-if="bbot.status === 'planned'" class="notice">
    B-Bot isn’t live yet. This page describes its planned design.
  </p>
  <p class="lede">{{ bbot.intro }}</p>
  <p>{{ bbot.label }}</p>

  <h2>Grounded in this site</h2>
  <ul>
    <li v-for="item in bbot.grounding" :key="item">{{ item }}</li>
  </ul>

  <h2>Abuse and cost protection</h2>
  <template v-for="protection in bbot.protections" :key="protection.title">
    <h3>{{ protection.title }}</h3>
    <p>{{ protection.detail }}</p>
  </template>

  <h2>Privacy</h2>
  <p>{{ bbot.privacy }}</p>
</template>
