import { ref } from 'vue'

import { createConversation, type Conversation } from '@/bbot/conversation'
import { siteKey, turnstileCheck } from '@/bbot/turnstile'

// Shared, client-only state: one conversation that survives navigation between
// pages. Nothing here runs during prerendering, because B-Bot renders only
// after the app mounts in a browser.

const open = ref(false)
/** Becomes true on first open; the panel then stays mounted, so the conversation and widget persist. */
const opened = ref(false)
let conversation: Conversation | undefined

export function useBBot() {
  const key = siteKey()

  function getConversation(): Conversation {
    if (!key) throw new Error('B-Bot is not enabled')
    conversation ??= createConversation({
      fetch: (input, init) => fetch(input, init),
      humanCheck: turnstileCheck(key),
    })
    return conversation
  }

  return {
    enabled: key !== undefined,
    open,
    opened,
    getConversation,
    show() {
      opened.value = true
      open.value = true
    },
    hide() {
      open.value = false
    },
  }
}
