import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Whether a CSS media query matches, kept up to date. False until mounted in a browser. */
export function useMediaQuery(query: string) {
  const matches = ref(false)
  let list: MediaQueryList | undefined
  const update = () => (matches.value = list?.matches ?? false)

  onMounted(() => {
    if (typeof window.matchMedia !== 'function') return
    list = window.matchMedia(query)
    update()
    list.addEventListener('change', update)
  })
  onBeforeUnmount(() => list?.removeEventListener('change', update))

  return matches
}
