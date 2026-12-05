import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * The compact sticky header. `slot` wraps the full header in the page flow.
 * Once the slot has scrolled out of view, `compact` turns on and the header
 * switches to a slim fixed bar, while the slot keeps the full header's height,
 * so nothing below it moves. An IntersectionObserver does the watching: no
 * scroll listener. Without JavaScript (or IntersectionObserver) the header
 * just stays full-size in the flow.
 *
 * The reserved height is set through the CSSOM rather than a :style binding:
 * a binding prerenders as a style="" attribute, which the CSP forbids.
 */
/** Must match the class App.vue binds to `compact`. */
const COMPACT_CLASS = 'site-header--compact'

export function useCompactHeader(
  slot: Ref<HTMLElement | undefined>,
  header: Ref<HTMLElement | undefined>,
) {
  const compact = ref(false)
  let observer: IntersectionObserver | undefined

  onMounted(() => {
    if (!slot.value || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver(([entry]) => {
      if (!entry) return
      // Out of view only above the viewport: a header below it (never the case
      // at load, but possible after a resize) stays as it is.
      const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
      if (scrolledPast && !compact.value) {
        reserveFullHeight()
        compact.value = true
      } else if (!scrolledPast && compact.value) {
        compact.value = false
        slot.value?.style.removeProperty('height')
      }
    })
    observer.observe(slot.value)
    window.addEventListener('resize', onResize)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    window.removeEventListener('resize', onResize)
    cancelAnimationFrame(frame)
  })

  /**
   * Sets the slot to the full header's exact (fractional) height, so the page
   * below doesn't move even a sub-pixel. While compact, the header is measured
   * with the compact class off for a moment: synchronous, so never painted.
   */
  function reserveFullHeight() {
    const el = header.value
    if (!el || !slot.value) return
    const wasCompact = el.classList.contains(COMPACT_CLASS)
    el.classList.remove(COMPACT_CLASS)
    const height = el.getBoundingClientRect().height
    if (wasCompact) el.classList.add(COMPACT_CLASS)
    if (height) slot.value.style.height = `${height}px`
  }

  // A resize or rotation can rewrap the full header, so measure it again.
  let frame = 0
  function onResize() {
    if (!compact.value) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(reserveFullHeight)
  }

  return { compact }
}
