import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/**
 * The visual viewport's height and offset within the layout viewport, followed
 * while `active` is true; undefined otherwise (or where the API is missing).
 *
 * iOS Safari doesn't shrink the layout viewport when the on-screen keyboard
 * opens: it shrinks the visual viewport and scrolls it within the layout one.
 * A fixed element sized to 100dvh then runs under the keyboard and shows the
 * page around it; pinning it to this rectangle keeps it to what's on screen.
 */
export function useVisualViewport(active: Ref<boolean>) {
  const rect = ref<{ top: number; height: number }>()
  let viewport: VisualViewport | null = null

  const update = () => {
    if (viewport) rect.value = { top: viewport.offsetTop, height: viewport.height }
  }

  function stop() {
    viewport?.removeEventListener('resize', update)
    viewport?.removeEventListener('scroll', update)
    viewport = null
    rect.value = undefined
  }

  watch(
    active,
    (on) => {
      stop()
      if (!on || typeof window === 'undefined' || !window.visualViewport) return
      viewport = window.visualViewport
      viewport.addEventListener('resize', update)
      viewport.addEventListener('scroll', update)
      update()
    },
    { immediate: true },
  )
  onBeforeUnmount(stop)

  return rect
}
