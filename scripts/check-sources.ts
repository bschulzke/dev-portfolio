// Checks every pinned source reference in the project data against GitHub:
// the file exists at that commit, the line range is inside it, and every code
// excerpt matches those lines exactly (ignoring common indentation).
// Needs network access, so it runs locally rather than in CI: npm run check:sources
import process from 'node:process'

import { projects } from '../src/data/projects.ts'
import { isFilled } from '../src/data/todo.ts'
import type { Block, SourceRef } from '../src/data/types.ts'

interface Check {
  where: string
  source: SourceRef
  code?: string
}

function dedent(lines: string[]): string {
  const indents = lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)?.[0].length ?? 0)
  const cut = indents.length ? Math.min(...indents) : 0
  return lines.map((l) => l.slice(cut).trimEnd()).join('\n')
}

const checks: Check[] = []
for (const p of projects) {
  for (const s of [...p.stories, ...p.features]) {
    if (s.source) checks.push({ where: `${p.slug}: ${s.title}`, source: s.source })
  }
  const dive = isFilled(p.deepDive) ? p.deepDive : undefined
  if (dive?.source) checks.push({ where: `${p.slug}: deep dive`, source: dive.source })
  const body: Block[] = dive && isFilled(dive.body) ? dive.body : []
  for (const b of body) {
    if (b.type === 'code' && b.source) {
      checks.push({ where: `${p.slug}: ${b.caption}`, source: b.source, code: b.code })
    }
  }
}

const cache = new Map<string, string[] | null>()
async function fileLines(ref: SourceRef): Promise<string[] | null> {
  const url = `https://raw.githubusercontent.com/${ref.repo}/${ref.sha}/${ref.path}`
  if (!cache.has(url)) {
    const res = await fetch(url)
    cache.set(url, res.ok ? (await res.text()).replace(/\r\n/g, '\n').split('\n') : null)
  }
  return cache.get(url) ?? null
}

const problems: string[] = []
for (const { where, source, code } of checks) {
  const lines = await fileLines(source)
  if (!lines) {
    problems.push(`${where}: ${source.path} not found at ${source.sha}`)
    continue
  }
  if (!source.lines) continue
  const [from, to] = source.lines
  if (from < 1 || to < from || to > lines.length) {
    problems.push(`${where}: lines ${from}-${to} outside ${source.path} (${lines.length} lines)`)
    continue
  }
  if (code !== undefined) {
    const actual = dedent(lines.slice(from - 1, to))
    const expected = dedent(code.split('\n'))
    if (actual !== expected) {
      problems.push(
        `${where}: excerpt differs from ${source.path}:${from}-${to}\n--- source\n${actual}\n--- excerpt\n${expected}`,
      )
    }
  }
}

if (problems.length) {
  console.error(`check:sources found ${problems.length} problem(s):`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log(`check:sources passed: ${checks.length} source references.`)
