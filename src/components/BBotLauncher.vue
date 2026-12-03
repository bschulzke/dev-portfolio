<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'

import BBotPanel from '@/components/BBotPanel.vue'
import { useBBot } from '@/composables/useBBot'

// B-Bot needs JavaScript and a server, so it renders only after the app mounts
// in a browser: prerendered pages never show a button that can't work.
const mounted = ref(false)
onMounted(() => (mounted.value = true))

const { enabled, open, opened, show, hide } = useBBot()
const launcher = ref<HTMLButtonElement>()

async function close() {
  hide()
  await nextTick()
  launcher.value?.focus()
}
</script>

<template>
  <div v-if="mounted && enabled" class="bbot">
    <BBotPanel v-if="opened" v-show="open" :open="open" @close="close" />
    <button
      ref="launcher"
      type="button"
      class="bbot-launcher"
      :aria-expanded="open"
      :aria-controls="opened ? 'bbot-panel' : undefined"
      @click="open ? close() : show()"
    >
      {{ open ? 'Close B-Bot' : 'Ask B-Bot' }}
    </button>
  </div>
</template>
