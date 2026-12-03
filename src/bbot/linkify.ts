// Turns links in B-Bot's plain-text replies into link tokens. Replies are
// rendered as text nodes and these tokens, never as HTML, so a reply cannot
// inject markup; only http(s) URLs and email addresses become links.

export type ReplyToken =
  | { kind: 'text'; text: string }
  /** A page on this site: rendered as a RouterLink. */
  | { kind: 'route'; text: string; to: string }
  | { kind: 'external'; text: string; href: string }
  | { kind: 'email'; text: string; href: string }

const LINK = /(https?:\/\/[^\s<>"'`]+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g
/** Punctuation (and emphasis markers) that end a sentence rather than a URL. */
const TRAILING = /[.,;:!?)\]}'"’”*_]+$/

export function linkify(text: string, siteOrigin: string): ReplyToken[] {
  const tokens: ReplyToken[] = []
  let last = 0
  const pushText = (value: string) => {
    if (!value) return
    const previous = tokens[tokens.length - 1]
    if (previous?.kind === 'text') previous.text += value
    else tokens.push({ kind: 'text', text: value })
  }

  for (const match of text.matchAll(LINK)) {
    const start = match.index
    pushText(text.slice(last, start))
    let raw = match[0]
    if (match[1]) {
      const trailing = TRAILING.exec(raw)?.[0] ?? ''
      raw = raw.slice(0, raw.length - trailing.length)
      let url: URL | undefined
      try {
        url = new URL(raw)
      } catch {
        url = undefined
      }
      if (!url) pushText(raw)
      else if (url.origin === siteOrigin) {
        tokens.push({ kind: 'route', text: raw, to: `${url.pathname}${url.search}${url.hash}` })
      } else tokens.push({ kind: 'external', text: raw, href: url.href })
      pushText(trailing)
    } else {
      tokens.push({ kind: 'email', text: raw, href: `mailto:${raw}` })
    }
    last = start + match[0].length
  }
  pushText(text.slice(last))
  return tokens
}
