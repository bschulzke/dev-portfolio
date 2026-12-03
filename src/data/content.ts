import type { SourceRef } from './types.ts'

/** GitHub permalink pinned to a commit, e.g. .../blob/<sha>/server.mjs#L223-L233 */
export function permalink(ref: SourceRef): string {
  const base = `https://github.com/${ref.repo}/blob/${ref.sha}/${ref.path}`
  if (!ref.lines) return base
  const [from, to] = ref.lines
  return from === to ? `${base}#L${from}` : `${base}#L${from}-L${to}`
}

/**
 * Short label for a source link, e.g. "server.mjs, lines 223–233 (bf250dd)".
 * A private source says so: "src/agent/cycle.ts, lines 23–38 (7c9daae, private repository)".
 */
export function sourceLabel(ref: SourceRef): string {
  const where = ref.lines
    ? ref.lines[0] === ref.lines[1]
      ? `, line ${ref.lines[0]}`
      : `, lines ${ref.lines[0]}–${ref.lines[1]}`
    : ''
  const sha = ref.sha.slice(0, 7)
  return `${ref.path}${where} (${ref.private ? `${sha}, private repository` : sha})`
}

export interface InlineSegment {
  code: boolean
  text: string
}

/**
 * Splits text on backticks into plain and code segments. An unmatched
 * backtick is kept as literal text. Rendered as text nodes only, never HTML.
 */
export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  const pattern = /`([^`]+)`/g
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const at = match.index
    if (at > last) segments.push({ code: false, text: text.slice(last, at) })
    segments.push({ code: true, text: match[1] ?? '' })
    last = at + match[0].length
  }
  if (last < text.length) segments.push({ code: false, text: text.slice(last) })
  return segments
}
