import { describe, expect, it } from 'vitest'

import { linkify } from '../linkify'

const origin = 'https://dev.benschulzke.com'

describe('linkify', () => {
  it('leaves plain text alone', () => {
    expect(linkify('Ben built a timer.', origin)).toEqual([
      { kind: 'text', text: 'Ben built a timer.' },
    ])
  })

  it('turns this site’s URLs into routes and keeps sentence punctuation outside', () => {
    expect(linkify(`See ${origin}/projects/timer.`, origin)).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'route', text: `${origin}/projects/timer`, to: '/projects/timer' },
      { kind: 'text', text: '.' },
    ])
  })

  it('links other sites and email addresses', () => {
    expect(
      linkify(
        'Code: https://github.com/bschulzke/timer-server, or email dev@benschulzke.com.',
        origin,
      ),
    ).toEqual([
      { kind: 'text', text: 'Code: ' },
      {
        kind: 'external',
        text: 'https://github.com/bschulzke/timer-server',
        href: 'https://github.com/bschulzke/timer-server',
      },
      { kind: 'text', text: ', or email ' },
      { kind: 'email', text: 'dev@benschulzke.com', href: 'mailto:dev@benschulzke.com' },
      { kind: 'text', text: '.' },
    ])
  })

  it('never links other schemes', () => {
    const tokens = linkify('javascript:alert(1) data:text/html,<b>x</b>', origin)
    expect(tokens.every((t) => t.kind === 'text')).toBe(true)
  })
})
