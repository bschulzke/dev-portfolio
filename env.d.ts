/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" shows B-Bot before it is live, with Turnstile's always-pass test key. */
  readonly VITE_BBOT_PREVIEW?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
