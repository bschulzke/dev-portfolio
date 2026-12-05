<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import BBotPanel from '@/components/BBotPanel.vue'
import { useBBot } from '@/composables/useBBot'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { useVisualViewport } from '@/composables/useVisualViewport'

// B-Bot needs JavaScript and a server, so it renders only after the app mounts
// in a browser: prerendered pages never show a button that can't work.
const mounted = ref(false)
onMounted(() => (mounted.value = true))

const { enabled, open, opened, show, hide } = useBBot()
const launcher = ref<HTMLButtonElement>()
const root = ref<HTMLElement>()

// On phones the chat fills the screen: a modal dialog, with the page behind it
// locked (no scrolling) and inert (no focus, hidden from screen readers).
// Keep this query in step with the phone media query in src/styles/base.css.
const phone = useMediaQuery('(max-width: 30rem)')

function setPageLocked(locked: boolean) {
  document.documentElement.classList.toggle('bbot-scroll-lock', locked)
  const page = root.value?.parentElement
  if (!page) return
  for (const el of page.children) {
    if (el !== root.value) (el as HTMLElement).inert = locked
  }
}

watch(
  () => open.value && phone.value,
  (locked) => setPageLocked(locked),
  { flush: 'post' },
)
onBeforeUnmount(() => setPageLocked(false))

// The full-screen chat covers only what's visible: on iOS the keyboard shrinks
// the visual viewport, not the layout one, so 100dvh would run under it.
const visible = useVisualViewport(computed(() => open.value && phone.value))
const modalStyle = computed(() =>
  visible.value ? { top: `${visible.value.top}px`, height: `${visible.value.height}px` } : {},
)

// A link in a reply opens another page. On a phone the chat covers the page,
// so it closes to show it; on desktop the corner panel stays open beside it.
const route = useRoute()
watch(
  () => route.path,
  () => {
    if (open.value && phone.value) hide()
  },
)

async function close() {
  hide()
  await nextTick()
  launcher.value?.focus()
}
</script>

<template>
  <div
    v-if="mounted && enabled"
    ref="root"
    class="bbot"
    :class="{ 'bbot--open': open, 'bbot--modal': open && phone }"
    :style="modalStyle"
  >
    <BBotPanel v-if="opened" v-show="open" :open="open" :modal="phone" @close="close" />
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
