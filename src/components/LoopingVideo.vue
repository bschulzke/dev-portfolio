<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

// A short, muted clip that loops while it is on screen. It never autoplays
// from the HTML: without JavaScript, or for visitors who ask for reduced
// motion, it shows its poster and waits for the play button. Once a visitor
// pauses it, it stays paused until they press play again. The controls stay,
// so motion that starts on its own can always be stopped (WCAG 2.2.2).

defineProps<{ src: string; poster: string; width: number; height: number }>()

const video = useTemplateRef<HTMLVideoElement>('video')
let observer: IntersectionObserver | undefined
let pausedByVisitor = false
let pausingForScroll = false

function onPause() {
  if (pausingForScroll) pausingForScroll = false
  else pausedByVisitor = true
}

function onPlay() {
  pausedByVisitor = false
}

onMounted(() => {
  const el = video.value
  if (!el || !('IntersectionObserver' in window)) return
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        if (pausedByVisitor || reducedMotion.matches || !el.paused) return
        // Rejected if the browser blocks autoplay; the controls still work.
        el.play().catch(() => {})
      } else if (!el.paused) {
        pausingForScroll = true
        el.pause()
      }
    },
    { threshold: 0.5 },
  )
  observer.observe(el)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <video
    ref="video"
    :src="src"
    :poster="poster"
    :width="width"
    :height="height"
    controls
    loop
    muted
    playsinline
    preload="metadata"
    @pause="onPause"
    @play="onPlay"
  ></video>
</template>
