// Durable Object SQLite storage, imitated with Node's built-in SQLite (the
// same engine), so the ledger's real SQL runs in tests.
import { DatabaseSync } from 'node:sqlite'

import type { SqlLike } from '../../bbot/ledger-core'

export function memorySql(): SqlLike {
  const db = new DatabaseSync(':memory:')
  return {
    exec(query: string, ...bindings: (string | number | null | ArrayBuffer)[]) {
      if (
        bindings.length === 0 &&
        query
          .trim()
          .split(';')
          .filter((s) => s.trim()).length > 1
      ) {
        db.exec(query)
        return { toArray: () => [] }
      }
      const rows = db.prepare(query).all(...(bindings as (string | number | null)[]))
      return { toArray: () => rows as never[] }
    },
  }
}
