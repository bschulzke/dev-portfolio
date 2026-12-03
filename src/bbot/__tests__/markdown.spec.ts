import { describe, expect, it } from 'vitest'

import { parseInline, parseReply, plainText } from '../markdown'

const origin = 'https://dev.benschulzke.com'
const text = (t: string) => ({ kind: 'text', text: t })

describe('parseInline', () => {
  it('parses bold, italics and nesting', () => {
    expect(parseInline('**Timer** and *agent* and _site_', origin)).toEqual([
      { kind: 'strong', children: [text('Timer')] },
      text(' and '),
      { kind: 'em', children: [text('agent')] },
      text(' and '),
      { kind: 'em', children: [text('site')] },
    ])
    expect(parseInline('**bold *both***', origin)).toEqual([
      {
        kind: 'strong',
        children: [text('bold '), { kind: 'em', children: [text('both')] }],
      },
    ])
  })

  it('keeps links intact inside and around emphasis', () => {
    expect(parseInline(`**See ${origin}/projects/loop-timer**`, origin)).toEqual([
      {
        kind: 'strong',
        children: [
          text('See '),
          { kind: 'route', text: `${origin}/projects/loop-timer`, to: '/projects/loop-timer' },
        ],
      },
    ])
    // Underscores inside a URL or a word are not emphasis.
    expect(parseInline('https://example.com/a_b_c and snake_case_name', origin)).toEqual([
      { kind: 'external', text: 'https://example.com/a_b_c', href: 'https://example.com/a_b_c' },
      text(' and snake_case_name'),
    ])
  })

  it('leaves stray and unclosed markers as typed', () => {
    expect(parseInline('5 * 3 = 15', origin)).toEqual([text('5 * 3 = 15')])
    expect(parseInline('**unclosed', origin)).toEqual([text('**unclosed')])
    expect(parseInline('****', origin)).toEqual([text('****')])
  })

  it('drops unclosed markers while streaming', () => {
    expect(parseInline('**Shenan-', origin, { dropUnclosed: true })).toEqual([text('Shenan-')])
  })

  it('treats HTML as text', () => {
    expect(parseInline('<img src=x onerror=alert(1)> **hi**', origin)).toEqual([
      text('<img src=x onerror=alert(1)> '),
      { kind: 'strong', children: [text('hi')] },
    ])
  })
})

describe('parseReply', () => {
  it('splits paragraphs, bullet lists and numbered lists', () => {
    const reply =
      'Ben built:\n\n- **Timer**: sync\n* Agent\n\n1. First\n2. Second\nDone.\nNext line.'
    expect(parseReply(reply, origin)).toEqual([
      { kind: 'p', lines: [[text('Ben built:')]] },
      {
        kind: 'ul',
        items: [[{ kind: 'strong', children: [text('Timer')] }, text(': sync')], [text('Agent')]],
      },
      { kind: 'ol', start: 1, items: [[text('First')], [text('Second')]] },
      { kind: 'p', lines: [[text('Done.')], [text('Next line.')]] },
    ])
  })

  it('does not mistake emphasis at the start of a line for a bullet', () => {
    expect(parseReply('*Italic* start', origin)).toEqual([
      { kind: 'p', lines: [[{ kind: 'em', children: [text('Italic')] }, text(' start')]] },
    ])
  })

  it('turns a heading into a bold line', () => {
    expect(parseReply('## Projects', origin)).toEqual([
      { kind: 'p', lines: [[{ kind: 'strong', children: [text('Projects')] }]] },
    ])
  })
})

describe('plainText', () => {
  it('does not double punctuation between list items', () => {
    expect(plainText('- Timer (see the page).\n- Agent')).toBe('Timer (see the page). Agent')
  })

  it('removes markers for screen-reader announcements', () => {
    expect(plainText('Ben built:\n- **Timer**\n- *Agent*')).toBe('Ben built: Timer; Agent')
  })
})
