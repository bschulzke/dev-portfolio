// Lists every open placeholder in src/data. Run: npm run todos
import { about } from '../src/data/about.ts'
import { bbot } from '../src/data/bbot.ts'
import { allProjects } from '../src/data/projects.ts'
import { resume } from '../src/data/resume.ts'
import { site } from '../src/data/site.ts'
import { collectTodos } from '../src/data/todo.ts'

const sources: Record<string, unknown> = {
  'src/data/site.ts': site,
  'src/data/about.ts': about,
  'src/data/resume.ts': resume,
  'src/data/projects.ts': allProjects,
  'src/data/bbot.ts': bbot,
}

let total = 0
for (const [file, data] of Object.entries(sources)) {
  const todos = collectTodos(data)
  if (!todos.length) continue
  console.log(`\n${file}`)
  for (const { path, note } of todos) console.log(`  ${path}: ${note}`)
  total += todos.length
}
console.log(`\n${total} open placeholder(s).`)
