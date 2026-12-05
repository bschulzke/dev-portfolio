<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import BBotReply from '@/components/BBotReply.vue'
import BBotText from '@/components/BBotText.vue'
import { useBBot } from '@/composables/useBBot'
import { bbot } from '@/data/bbot'
import { projectPath } from '@/router/paths'

const props = defineProps<{
  open: boolean
  /** Phones: the panel fills the screen as a modal dialog. */
  modal?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const { getConversation } = useBBot()
const { state, start, ask, restart } = getConversation()

const { maxQuestionChars, maxTurns } = bbot.limits

const question = ref('')
const log = ref<HTMLElement>()
const input = ref<HTMLTextAreaElement>()
const heading = ref<HTMLElement>()
const check = ref<HTMLElement>()
const panel = ref<HTMLElement>()

const canSend = computed(
  () => state.phase === 'ready' && question.value.trim() !== '' && !tooLong.value,
)
const tooLong = computed(() => question.value.length > maxQuestionChars)
const questionsLeft = computed(() => Math.max(0, maxTurns - state.questionsAsked))

function focusStart() {
  if (input.value && !input.value.disabled) input.value.focus()
  else heading.value?.focus()
}

async function send() {
  if (!canSend.value) return
  const text = question.value
  question.value = ''
  const sent = await ask(text)
  if (!sent) question.value = text
}

function onEnter(event: KeyboardEvent) {
  // Enter sends; Shift+Enter adds a line; Enter while composing (IME) does neither.
  if (event.isComposing) return
  event.preventDefault()
  void send()
}

const FOCUSABLE =
  'a[href], button, textarea, input, select, iframe, [tabindex]:not([tabindex="-1"]):not(.bbot-focus-guard)'

function focusables(): HTMLElement[] {
  if (!panel.value) return []
  return [...panel.value.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.matches(':disabled') && el.getClientRects().length > 0,
  )
}

/**
 * Focus guards catch Tab out of the Turnstile iframe, whose key presses never
 * reach this document, and send focus round to the other end of the dialog.
 */
function wrapFocus(to: 'first' | 'last') {
  const items = focusables()
  items[to === 'first' ? 0 : items.length - 1]?.focus()
}

/** As a modal dialog, Tab and Shift+Tab cycle through the panel's controls. */
function keepFocusInside(event: KeyboardEvent) {
  if (!props.modal) return
  const items = focusables()
  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) return
  const current = document.activeElement as HTMLElement | null
  const atEdge = event.shiftKey ? current === first : current === last
  if (atEdge || !current || !items.includes(current)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  }
}

async function newConversation() {
  if (!check.value) return
  question.value = ''
  await restart(check.value)
}

/** Keeps the newest text in view, unless the visitor has scrolled up to read. */
let pinned = true
function onScroll() {
  const el = log.value
  if (el) pinned = el.scrollHeight - el.scrollTop - el.clientHeight < 40
}
watch(
  () => state.entries.map((e) => e.content.length).join(),
  async () => {
    if (!pinned) return
    await nextTick()
    if (log.value) log.value.scrollTop = log.value.scrollHeight
  },
)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    await nextTick()
    focusStart()
  },
)

// Focus the input once the session is ready, if focus was on the panel heading.
watch(
  () => state.phase,
  async (phase) => {
    if (phase !== 'ready' || document.activeElement !== heading.value) return
    await nextTick()
    input.value?.focus()
  },
)

onMounted(async () => {
  await nextTick()
  focusStart()
  if (state.phase === 'idle' && check.value) void start(check.value)
})
</script>

<template>
  <section
    id="bbot-panel"
    ref="panel"
    class="bbot-panel"
    :role="modal ? 'dialog' : undefined"
    :aria-modal="modal ? 'true' : undefined"
    aria-labelledby="bbot-title"
    @keydown.esc="emit('close')"
    @keydown.tab="keepFocusInside"
  >
    <span v-if="modal" class="bbot-focus-guard" tabindex="0" @focus="wrapFocus('last')"></span>
    <div class="bbot-panel__header">
      <h2 id="bbot-title" ref="heading" tabindex="-1">B-Bot</h2>
      <button type="button" class="bbot-close" @click="emit('close')">
        Close<span class="visually-hidden"> B-Bot</span>
      </button>
    </div>
    <p class="bbot-label">
      {{ bbot.label }}
      <RouterLink :to="projectPath('b-bot')">How B-Bot works</RouterLink>
    </p>

    <div ref="log" class="bbot-log" tabindex="0" aria-label="Conversation" @scroll="onScroll">
      <p v-if="state.entries.length === 0" class="bbot-empty">
        Ask about Ben’s projects, skills or experience.
      </p>
      <ol v-else class="bbot-entries">
        <li v-for="entry in state.entries" :key="entry.id" :class="`bbot-entry--${entry.role}`">
          <span class="bbot-who visually-hidden">{{
            entry.role === 'user' ? 'You' : 'B-Bot'
          }}</span>
          <p v-if="entry.role === 'user'" class="bbot-text bbot-bubble">{{ entry.content }}</p>
          <div v-else class="bbot-bubble">
            <BBotReply
              v-if="entry.content"
              :text="entry.content"
              :streaming="entry.state === 'streaming'"
            />
            <p v-if="entry.state === 'streaming' && !entry.content" class="bbot-muted">Thinking…</p>
            <p v-if="entry.state === 'truncated'" class="bbot-muted">(Reply cut short.)</p>
            <p v-if="entry.error" class="bbot-error"><BBotText :text="entry.error" /></p>
          </div>
        </li>
      </ol>
    </div>

    <!-- Turnstile renders here; it stays empty unless a challenge is needed. -->
    <div ref="check" class="bbot-check"></div>

    <p v-if="state.phase === 'verifying'" class="bbot-muted">Checking that you’re human…</p>
    <div v-else-if="state.phase === 'blocked'" class="bbot-notice">
      <p class="bbot-error"><BBotText :text="state.notice" /></p>
      <button type="button" @click="check && start(check)">Try again</button>
    </div>
    <div v-else-if="state.phase === 'ended'" class="bbot-notice">
      <p><BBotText :text="state.notice" /></p>
      <button v-if="state.canRestart" type="button" @click="newConversation">
        Start a new conversation
      </button>
    </div>

    <form v-if="state.phase !== 'ended'" class="bbot-form" @submit.prevent="send">
      <label for="bbot-question" :class="{ 'visually-hidden': modal }">Your question</label>
      <textarea
        id="bbot-question"
        ref="input"
        v-model="question"
        :rows="modal ? 1 : 2"
        :placeholder="modal ? 'Ask about Ben…' : undefined"
        enterkeyhint="send"
        :maxlength="maxQuestionChars"
        aria-describedby="bbot-hint"
        @keydown.enter.exact="onEnter"
      ></textarea>
      <div class="bbot-form__row">
        <p id="bbot-hint" class="bbot-muted">
          {{ maxQuestionChars - question.length }} characters left · {{ questionsLeft }}
          {{ questionsLeft === 1 ? 'question' : 'questions' }} left.
          <!-- Phone keyboards have no Shift+Enter: there, Enter (labelled Send) just sends. -->
          <span v-if="!modal">Enter sends, Shift+Enter adds a line.</span>
        </p>
        <button type="submit" :disabled="!canSend">Send</button>
      </div>
    </form>

    <p class="visually-hidden" aria-live="polite">{{ state.announcement }}</p>
    <span v-if="modal" class="bbot-focus-guard" tabindex="0" @focus="wrapFocus('first')"></span>
  </section>
</template>
