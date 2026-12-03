import { describe, expect, it } from 'vitest'

import { highlight } from '../highlight'

describe('highlight', () => {
  it('marks keywords, strings, numbers, comments and calls in JS', () => {
    expect(highlight("const n = clamp('a', 20) // max", 'js')).toEqual([
      { kind: 'keyword', text: 'const' },
      { kind: 'plain', text: ' n = ' },
      { kind: 'function', text: 'clamp' },
      { kind: 'plain', text: '(' },
      { kind: 'string', text: "'a'" },
      { kind: 'plain', text: ', ' },
      { kind: 'number', text: '20' },
      { kind: 'plain', text: ') ' },
      { kind: 'comment', text: '// max' },
    ])
  })

  it('handles Python comments and keywords, and keeps the text unchanged', () => {
    const code = '# Both tap\nfor i in range(8):\n    await tap("+")'
    const tokens = highlight(code, 'python')
    expect(tokens.map((t) => t.text).join('')).toBe(code)
    expect(tokens.filter((t) => t.kind === 'keyword').map((t) => t.text)).toEqual([
      'for',
      'in',
      'await',
    ])
    expect(tokens[0]).toEqual({ kind: 'comment', text: '# Both tap' })
  })

  it('does not see comments or keywords inside strings', () => {
    expect(highlight('"// not if"', 'ts')).toEqual([{ kind: 'string', text: '"// not if"' }])
  })

  it('leaves unknown languages plain', () => {
    expect(highlight('if x', 'sh')).toEqual([{ kind: 'plain', text: 'if x' }])
  })
})
