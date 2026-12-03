<script setup lang="ts">
import { computed } from 'vue'

import BBotInline from '@/components/BBotInline.vue'
import { parseReply } from '@/bbot/markdown'
import { site } from '@/data/site'

// A B-Bot reply: paragraphs and lists, with bold, italics and links.
const props = defineProps<{ text: string; streaming?: boolean }>()
const siteOrigin = new URL(site.baseUrl).origin
const blocks = computed(() => parseReply(props.text, siteOrigin, { dropUnclosed: props.streaming }))
</script>

<template>
  <div class="bbot-reply">
    <template v-for="(block, b) in blocks" :key="b">
      <p v-if="block.kind === 'p'">
        <template v-for="(line, l) in block.lines" :key="l">
          <br v-if="l > 0" />
          <BBotInline :nodes="line" />
        </template>
      </p>
      <ul v-else-if="block.kind === 'ul'">
        <li v-for="(item, i) in block.items" :key="i"><BBotInline :nodes="item" /></li>
      </ul>
      <ol v-else :start="block.start">
        <li v-for="(item, i) in block.items" :key="i"><BBotInline :nodes="item" /></li>
      </ol>
    </template>
  </div>
</template>
