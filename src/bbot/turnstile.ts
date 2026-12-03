// Cloudflare Turnstile, loaded only when a visitor opens B-Bot, so no page
// loads a third-party script until then. The CSP allows challenges.cloudflare.com
// for script-src and frame-src.

import { bbot } from '@/data/bbot'
import { filled } from '@/data/todo'

/** Cloudflare's always-pass test site key; pairs with the always-pass test secret. */
export const TEST_SITE_KEY = '1x00000000000000000000AA'

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface RenderOptions {
  sitekey: string
  appearance: 'always' | 'execute' | 'interaction-only'
  callback: (token: string) => void
  'error-callback': () => void
  'expired-callback': () => void
  'timeout-callback': () => void
}

interface TurnstileApi {
  render(container: HTMLElement, options: RenderOptions): string
  reset(widgetId: string): void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

/** A source of single-use human-check tokens. */
export interface HumanCheck {
  token(container: HTMLElement): Promise<string>
}

/**
 * The site key B-Bot runs with, or undefined if B-Bot is off. In development,
 * and in a preview build (VITE_BBOT_PREVIEW=true), B-Bot is on with the test
 * key, which matches the test secret in .dev.vars.
 */
export function siteKey(): string | undefined {
  if (import.meta.env.DEV || import.meta.env.VITE_BBOT_PREVIEW === 'true') return TEST_SITE_KEY
  return bbot.status === 'live' ? filled(bbot.turnstileSiteKey) : undefined
}

let loading: Promise<TurnstileApi> | undefined

function loadScript(): Promise<TurnstileApi> {
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile missing'))
    script.onerror = () => {
      script.remove()
      loading = undefined
      reject(new Error('Turnstile failed to load'))
    }
    document.head.append(script)
  })
  return loading
}

/** The real check: one widget, rendered on first use and reset for each new token. */
export function turnstileCheck(key: string): HumanCheck {
  let widgetId: string | undefined
  let pending: { resolve(token: string): void; reject(error: Error): void } | undefined

  const settle = (result: { token: string } | { error: string }) => {
    const current = pending
    pending = undefined
    if (!current) return
    if ('token' in result) current.resolve(result.token)
    else current.reject(new Error(result.error))
  }

  return {
    async token(container) {
      const turnstile = await loadScript()
      const promise = new Promise<string>((resolve, reject) => {
        pending = { resolve, reject }
      })
      if (widgetId === undefined) {
        widgetId = turnstile.render(container, {
          sitekey: key,
          // Most visitors never see the widget; it appears only if a challenge is needed.
          appearance: 'interaction-only',
          callback: (token) => settle({ token }),
          'error-callback': () => settle({ error: 'Turnstile error' }),
          'expired-callback': () => settle({ error: 'Turnstile token expired' }),
          'timeout-callback': () => settle({ error: 'Turnstile timed out' }),
        })
      } else {
        turnstile.reset(widgetId)
      }
      return promise
    },
  }
}
