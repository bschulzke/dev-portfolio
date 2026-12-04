<script setup lang="ts">
import { highlight } from '@/code/highlight'
import type { Block } from '@/data/types'

import InlineText from './InlineText.vue'
import SourceLink from './SourceLink.vue'

defineProps<{ blocks: Block[] }>()
</script>

<template>
  <template v-for="(block, i) in blocks" :key="i">
    <p v-if="block.type === 'p'"><InlineText :text="block.text" /></p>

    <ul v-else-if="block.type === 'list'">
      <li v-for="item in block.items" :key="item"><InlineText :text="item" /></li>
    </ul>

    <figure v-else-if="block.type === 'code'" class="code-block">
      <!-- tabindex: long lines scroll sideways, so keyboard users must be able to focus it. -->
      <!-- One line: whitespace inside <pre> is significant. -->
      <!-- prettier-ignore -->
      <pre tabindex="0"><code :data-lang="block.lang"><span v-for="(token, t) in highlight(block.code, block.lang)" :key="t" :class="token.kind === 'plain' ? undefined : `tok-${token.kind}`">{{ token.text }}</span></code></pre>
      <figcaption>
        <InlineText :text="block.caption" />
        <template v-if="block.source"> · <SourceLink :source="block.source" /> </template>
        <template v-if="block.redacted?.length"> · Edited to remove a private name.</template>
      </figcaption>
    </figure>

    <figure v-else-if="block.type === 'video'">
      <video
        :src="block.src"
        :poster="block.poster"
        :width="block.width"
        :height="block.height"
        controls
        muted
        playsinline
        preload="metadata"
      ></video>
      <figcaption><InlineText :text="block.caption" /></figcaption>
    </figure>

    <figure v-else>
      <img
        :src="block.src"
        :alt="block.alt"
        :width="block.width"
        :height="block.height"
        loading="lazy"
      />
      <figcaption><InlineText :text="block.caption" /></figcaption>
    </figure>
  </template>
</template>
