// A small syntax highlighter for the code excerpts on case-study pages (JS,
// TS, Python). It returns tokens that a component renders as text in classed
// spans, never as HTML, and runs during prerendering, so pages ship coloured
// code with no highlighting library in the bundle. Colours come from the
// --syntax-* tokens, which the contrast test checks.

export type TokenKind = 'comment' | 'string' | 'number' | 'keyword' | 'function' | 'plain'

export interface CodeToken {
  kind: TokenKind
  text: string
}

const KEYWORDS: Record<'js' | 'python', Set<string>> = {
  js: new Set(
    'async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield type interface as readonly'.split(
      ' ',
    ),
  ),
  python: new Set(
    'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield'.split(
      ' ',
    ),
  ),
}

function family(lang: string): 'js' | 'python' | undefined {
  if (['js', 'ts', 'javascript', 'typescript', 'mjs'].includes(lang)) return 'js'
  if (['py', 'python'].includes(lang)) return 'python'
  return undefined
}

const PATTERNS: Record<'js' | 'python', RegExp> = {
  js: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g,
  python: /(#[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g,
}

export function highlight(code: string, lang: string): CodeToken[] {
  const fam = family(lang)
  if (!fam) return [{ kind: 'plain', text: code }]
  const tokens: CodeToken[] = []
  const push = (kind: TokenKind, text: string) => {
    if (!text) return
    const last = tokens[tokens.length - 1]
    if (last && last.kind === kind) last.text += text
    else tokens.push({ kind, text })
  }
  let last = 0
  for (const m of code.matchAll(PATTERNS[fam])) {
    push('plain', code.slice(last, m.index))
    const [text, comment, string, number, word] = m
    if (comment) push('comment', text)
    else if (string) push('string', text)
    else if (number) push('number', text)
    else if (word && KEYWORDS[fam].has(word)) push('keyword', text)
    else if (word && /^\s*\(/.test(code.slice(m.index + text.length))) push('function', text)
    else push('plain', text)
    last = m.index + text.length
  }
  push('plain', code.slice(last))
  return tokens
}
