<script setup lang="ts">
import type { Inline } from '@/bbot/markdown'

// Renders parsed reply text as elements and text nodes, never as HTML.
// Bold and italic nest, so this component renders itself for their children.
defineProps<{ nodes: Inline[] }>()
</script>

<template>
  <template v-for="(node, i) in nodes" :key="i">
    <strong v-if="node.kind === 'strong'"><BBotInline :nodes="node.children" /></strong>
    <em v-else-if="node.kind === 'em'"><BBotInline :nodes="node.children" /></em>
    <RouterLink v-else-if="node.kind === 'route'" :to="node.to">{{ node.text }}</RouterLink>
    <a v-else-if="node.kind === 'external'" :href="node.href" rel="noopener">{{ node.text }}</a>
    <a v-else-if="node.kind === 'email'" :href="node.href">{{ node.text }}</a>
    <template v-else>{{ node.text }}</template>
  </template>
</template>
