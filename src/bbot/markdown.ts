// A deliberately small Markdown subset for B-Bot's replies: paragraphs, bullet
// and numbered lists, **bold**, *italic* and _italic_, plus the links from
// linkify. The result is a tree that components render as elements and text
// nodes, never as HTML, so a reply cannot inject markup. Anything outside the
// subset stays as literal text.

import { linkify, type ReplyToken } from './linkify'

export type Inline =
  ReplyToken | { kind: 'strong'; children: Inline[] } | { kind: 'em'; children: Inline[] }

export type Block =
  /** Lines of one paragraph, rendered with line breaks between them. */
  | { kind: 'p'; lines: Inline[][] }
  | { kind: 'ul'; items: Inline[][] }
  | { kind: 'ol'; start: number; items: Inline[][] }

export interface ParseOptions {
  /**
   * While a reply is still streaming, an opening ** or * may not have its
   * closing partner yet. Dropping unclosed markers avoids a flash of literal
   * asterisks; once the reply is complete, unclosed markers show as typed.
   */
  dropUnclosed?: boolean
}

type Delimiter = '**' | '__' | '*' | '_'

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c)
const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c)

function delimiterAt(s: string, i: number): Delimiter | undefined {
  const two = s.slice(i, i + 2)
  if (two === '**' || two === '__') return two
  const one = s[i]
  return one === '*' || one === '_' ? one : undefined
}

function canOpen(s: string, i: number, d: Delimiter): boolean {
  const next = s[i + d.length]
  if (isSpace(next)) return false
  // Underscores inside words (snake_case) are not emphasis.
  return d[0] === '_' ? !isWordChar(s[i - 1]) : true
}

function canClose(s: string, i: number, d: Delimiter): boolean {
  if (i > 0 && isSpace(s[i - 1])) return false
  return d[0] === '_' ? !isWordChar(s[i + d.length]) : true
}

interface Open {
  delimiter: Delimiter
  children: Inline[]
  parent: Inline[]
}

export function parseInline(
  text: string,
  siteOrigin: string,
  options: ParseOptions = {},
): Inline[] {
  const root: Inline[] = []
  const stack: Open[] = []
  let out = root

  const pushText = (value: string) => {
    if (!value) return
    const last = out[out.length - 1]
    if (last?.kind === 'text') last.text += value
    else out.push({ kind: 'text', text: value })
  }

  for (const token of linkify(text, siteOrigin)) {
    if (token.kind !== 'text') {
      out.push(token)
      continue
    }
    const s = token.text
    let i = 0
    while (i < s.length) {
      let d = delimiterAt(s, i)
      if (!d) {
        pushText(s[i]!)
        i++
        continue
      }
      const top = stack[stack.length - 1]
      // In "**bold *both***", the first * of the final *** closes the italic.
      if (d.length === 2 && top && top.delimiter === d[0]) d = top.delimiter
      if (top && top.delimiter === d && top.children.length > 0 && canClose(s, i, d)) {
        stack.pop()
        out = top.parent
        out.push({ kind: d.length === 2 ? 'strong' : 'em', children: top.children })
      } else if (canOpen(s, i, d)) {
        const children: Inline[] = []
        stack.push({ delimiter: d, children, parent: out })
        out = children
      } else {
        pushText(d)
      }
      i += d.length
    }
  }

  // Unclosed markers: their content goes back into the parent, as plain text.
  while (stack.length) {
    const open = stack.pop()!
    out = open.parent
    if (!options.dropUnclosed) pushText(open.delimiter)
    for (const child of open.children) {
      if (child.kind === 'text') pushText(child.text)
      else out.push(child)
    }
  }
  return root
}

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/
/** Headings aren't part of the subset; their text becomes a bold line. */
const HEADING = /^\s*#{1,6}\s+(.*)$/

export function parseReply(text: string, siteOrigin: string, options: ParseOptions = {}): Block[] {
  const blocks: Block[] = []
  const inline = (line: string) => parseInline(line, siteOrigin, options)

  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const last = blocks[blocks.length - 1]
    if (line.trim() === '') {
      // A blank line ends the current block.
      if (last) blocks.push({ kind: 'p', lines: [] })
      continue
    }
    const bullet = BULLET.exec(line)
    const numbered = bullet ? null : NUMBERED.exec(line)
    const heading = HEADING.exec(line)
    if (bullet) {
      if (last?.kind === 'ul') last.items.push(inline(bullet[1]!))
      else blocks.push({ kind: 'ul', items: [inline(bullet[1]!)] })
    } else if (numbered) {
      if (last?.kind === 'ol') last.items.push(inline(numbered[2]!))
      else blocks.push({ kind: 'ol', start: Number(numbered[1]), items: [inline(numbered[2]!)] })
    } else {
      const content: Inline[] = heading
        ? [{ kind: 'strong', children: inline(heading[1]!) }]
        : inline(line.trim())
      if (last?.kind === 'p') last.lines.push(content)
      else blocks.push({ kind: 'p', lines: [content] })
    }
  }
  return blocks.filter((block) => block.kind !== 'p' || block.lines.length > 0)
}

function inlineText(nodes: Inline[]): string {
  return nodes.map((n) => ('children' in n ? inlineText(n.children) : n.text)).join('')
}

/** The reply as plain text without markers, for the screen-reader announcement. */
export function plainText(text: string): string {
  return parseReply(text, 'http://invalid')
    .map((block) =>
      block.kind === 'p'
        ? block.lines.map(inlineText).join(' ')
        : block.items
            .map((item) => inlineText(item))
            // Items read as a list: a separator unless the item already ends a sentence.
            .map((item, i, all) => (i < all.length - 1 && !/[.!?]$/.test(item) ? `${item};` : item))
            .join(' '),
    )
    .join(' ')
}
