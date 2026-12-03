// The weekly email to Ben: every question B-Bot answered in the past week,
// with what it cost. Plain text; no visitor identifiers exist to include.

import { DAILY_BUDGET_NANO } from './config.ts'
import type { LoggedQuestion } from './ledger-core.ts'

export const DIGEST_DAYS = 7

export function usd(nano: number, digits = 4): string {
  return `$${(nano / 1e9).toFixed(digits)}`
}

export function buildDigest(
  questions: LoggedQuestion[],
  sinceMs: number,
  nowMs: number,
): { subject: string; text: string } {
  const total = questions.reduce((sum, q) => sum + q.cost_nano, 0)
  const range = `${new Date(sinceMs).toISOString().slice(0, 10)} to ${new Date(nowMs).toISOString().slice(0, 10)}`
  const subject = `B-Bot weekly: ${questions.length} question${questions.length === 1 ? '' : 's'}, ${usd(total, 2)}`

  const lines = [
    `B-Bot questions, ${range} (UTC).`,
    `${questions.length} question${questions.length === 1 ? '' : 's'}, ${usd(total)} in total. Daily budget: ${usd(DAILY_BUDGET_NANO, 2)}.`,
    '',
  ]
  for (const q of questions) {
    const when = new Date(q.ts_ms).toISOString().replace('T', ' ').slice(0, 16)
    lines.push(
      `${when} UTC · turn ${q.turn} · ${q.outcome} · ${usd(q.cost_nano)} ` +
        `(in ${q.input_tokens}, cache write ${q.cache_write_tokens}, cache read ${q.cache_read_tokens}, out ${q.output_tokens})`,
    )
    lines.push(`  ${q.question.replace(/\s+/g, ' ').trim()}`, '')
  }
  if (questions.length === 0) lines.push('No questions this week.')
  lines.push('', 'The question log keeps 30 days and has no IP addresses or other identifiers.')
  return { subject, text: lines.join('\n') }
}
