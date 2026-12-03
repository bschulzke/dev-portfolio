import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { checkPairs, contrast, parseTokens, resolve } from '../token-css'

// Vitest runs from the project root.
const tokensFile = join(process.cwd(), 'src/styles/tokens.css')

describe('design tokens', () => {
  const results = checkPairs(readFileSync(tokensFile, 'utf8'))

  it.each(results.map((r) => [`${r.theme}: ${r.use} (${r.fg} on ${r.bg})`, r] as const))(
    '%s meets WCAG AA',
    (_label, r) => {
      expect(
        r.ratio,
        `${r.fgValue} on ${r.bgValue} is ${r.ratio.toFixed(2)}:1, needs ${r.min}:1`,
      ).toBeGreaterThanOrEqual(r.min)
    },
  )
})

describe('token-css', () => {
  it('computes WCAG contrast ratios', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#777', '#fff')).toBeCloseTo(4.48, 2)
  })

  it('reads dark overrides and follows var() references', () => {
    const { light, dark } = parseTokens(`
      /* comment { with braces } */
      @import 'font.css';
      :root { --a: #fff; --b: var(--a); }
      @media (prefers-color-scheme: dark) { :root { --a: #000; } }
      .other { --a: #f00; }
    `)
    expect(resolve(light, '--b')).toBe('#fff')
    expect(resolve(dark, '--b')).toBe('#000')
  })

  it('fails loudly on a missing token or a non-hex colour', () => {
    expect(() => checkPairs(':root { --color-text: #000; }')).toThrow(/not defined/)
    const allTokens = readFileSync(tokensFile, 'utf8').replace(
      '--color-text: #221d17',
      '--color-text: black',
    )
    expect(() => checkPairs(allTokens)).toThrow(/Not a hex colour/)
  })
})
