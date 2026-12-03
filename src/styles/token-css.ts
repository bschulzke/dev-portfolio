// Reads colour tokens out of a token CSS file and measures WCAG contrast.
// Used by the contrast unit test and the design-direction report.

import { contrastPairs } from './contrast-pairs.ts'

export type Theme = 'light' | 'dark'
export type Tokens = Map<string, string>

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

/** The body of the block that starts at `open` (the index of its `{`). */
function blockBody(css: string, open: number): { body: string; end: number } {
  let depth = 0
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}' && --depth === 0) return { body: css.slice(open + 1, i), end: i }
  }
  throw new Error('Unbalanced braces in token CSS')
}

function declarations(body: string, into: Tokens) {
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    into.set(match[1]!, match[2]!.trim())
  }
}

/** `:root` tokens at top level (light), and inside the dark media query (dark overrides). */
export function parseTokens(source: string): Record<Theme, Tokens> {
  const css = stripComments(source)
  const light: Tokens = new Map()
  const darkOverrides: Tokens = new Map()
  let i = 0
  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open === -1) break
    // Statements such as @import end with ';' and come before the selector.
    const selector = css.slice(i, open).split(';').pop()!.trim()
    const { body, end } = blockBody(css, open)
    if (selector === ':root') declarations(body, light)
    else if (/^@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)$/.test(selector)) {
      for (const inner of body.matchAll(/:root\s*\{([^}]*)\}/g))
        declarations(inner[1]!, darkOverrides)
    }
    i = end + 1
  }
  return { light, dark: new Map([...light, ...darkOverrides]) }
}

/** A token's value with var() references followed, or undefined if it isn't defined. */
export function resolve(tokens: Tokens, name: string, seen: string[] = []): string | undefined {
  if (seen.includes(name)) throw new Error(`Token cycle: ${[...seen, name].join(' -> ')}`)
  const value = tokens.get(name)
  const ref = value && /^var\(\s*(--[\w-]+)\s*\)$/.exec(value)
  return ref ? resolve(tokens, ref[1]!, [...seen, name]) : value
}

function channels(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex)
  if (!m) throw new Error(`Not a hex colour: ${hex}`)
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

/** WCAG 2 contrast ratio between two hex colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

export interface PairResult {
  theme: Theme
  fg: string
  bg: string
  use: string
  min: number
  fgValue: string
  bgValue: string
  ratio: number
}

/** Every listed pair, plus each `--syntax-*` token on the code background, in both themes. */
export function checkPairs(source: string): PairResult[] {
  const themes = parseTokens(source)
  const results: PairResult[] = []
  for (const theme of ['light', 'dark'] as const) {
    const tokens = themes[theme]
    const syntax = [...tokens.keys()]
      .filter((name) => name.startsWith('--syntax-'))
      .map((name) => ({
        fg: name,
        bg: '--color-code-bg',
        min: 4.5 as const,
        use: `Code: ${name.slice(9)}`,
      }))
    for (const pair of [...contrastPairs, ...syntax]) {
      const fgValue = resolve(tokens, pair.fg)
      const bgValue = resolve(tokens, pair.bg)
      if (!fgValue || !bgValue)
        throw new Error(`${theme}: ${!fgValue ? pair.fg : pair.bg} is not defined`)
      results.push({ theme, ...pair, fgValue, bgValue, ratio: contrast(fgValue, bgValue) })
    }
  }
  return results
}
