// Checks every pinned source reference in the project data against GitHub:
// the file exists at that commit, the line range is inside it, and every code
// excerpt matches those lines exactly (ignoring common indentation).
// Needs network access, so it runs locally rather than in CI: npm run check:sources
//
// A private repository can't be fetched, so its references are checked against a
// local clone instead, named in CHECK_SOURCES_LOCAL as "owner/name=path", several
// separated by ";". Without one, private references are reported as unchecked.
import { execFileSync } from 'node:child_process'
import process from 'node:process'

import { allProjects as projects } from '../src/data/projects.ts'
import { isFilled } from '../src/data/todo.ts'
import type { Block, SourceRef } from '../src/data/types.ts'

interface Check {
  where: string
  source: SourceRef
  code?: string
  redacted?: number[]
}

function dedent(lines: string[]): string {
  const indents = lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)?.[0].length ?? 0)
  const cut = indents.length ? Math.min(...indents) : 0
  return lines.map((l) => l.slice(cut).trimEnd()).join('\n')
}

const checks: Check[] = []
function addBlocks(where: string, blocks: Block[]) {
  for (const b of blocks) {
    if (b.type === 'code' && b.source) {
      checks.push({
        where: `${where}: ${b.caption}`,
        source: b.source,
        code: b.code,
        redacted: b.redacted,
      })
    }
  }
}
for (const p of projects) {
  for (const s of [...p.stories, ...p.features]) {
    if (s.source) checks.push({ where: `${p.slug}: ${s.title}`, source: s.source })
    addBlocks(`${p.slug}: ${s.title}`, s.excerpts ?? [])
  }
  const dive = isFilled(p.deepDive) ? p.deepDive : undefined
  if (dive?.source) checks.push({ where: `${p.slug}: deep dive`, source: dive.source })
  addBlocks(p.slug, dive && isFilled(dive.body) ? dive.body : [])
}

const localClones = new Map(
  (process.env.CHECK_SOURCES_LOCAL ?? '')
    .split(';')
    .filter(Boolean)
    .map((pair) => pair.split('=') as [string, string]),
)

function toLines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').split('\n')
}

const cache = new Map<string, string[] | null>()
async function fileLines(ref: SourceRef): Promise<string[] | null> {
  if (ref.private) {
    const dir = localClones.get(ref.repo)
    if (!dir) return null
    try {
      const args = ['-C', dir, 'show', `${ref.sha}:${ref.path}`]
      return toLines(execFileSync('git', args, { encoding: 'utf8' }))
    } catch {
      return null
    }
  }
  const url = `https://raw.githubusercontent.com/${ref.repo}/${ref.sha}/${ref.path}`
  if (!cache.has(url)) {
    const res = await fetch(url)
    cache.set(url, res.ok ? toLines(await res.text()) : null)
  }
  return cache.get(url) ?? null
}

const problems: string[] = []
const unchecked: string[] = []
for (const { where, source, code, redacted } of checks) {
  if (source.private && !localClones.has(source.repo)) {
    unchecked.push(where)
    continue
  }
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
    // Redacted lines are left out of the comparison on both sides.
    const keep = (_: string, i: number) => !redacted?.includes(from + i)
    const actual = dedent(lines.slice(from - 1, to))
      .split('\n')
      .filter(keep)
      .join('\n')
    const expected = dedent(code.split('\n')).split('\n').filter(keep).join('\n')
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
console.log(`check:sources passed: ${checks.length - unchecked.length} source references.`)
if (unchecked.length) {
  console.log(
    `Not checked: ${unchecked.length} private reference(s); CHECK_SOURCES_LOCAL names no clone for them:`,
  )
  for (const u of unchecked) console.log(`  - ${u}`)
}
