import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import type { D1Database, D1PreparedStatement } from '../../worker/fishingCloud.ts'

export function openParkDatabase(path: string): D1Database {
  const db = new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)')
  const directory = new URL('../../migrations/', import.meta.url)
  for (const name of readdirSync(directory).filter(name => /^\d+_.*\.sql$/.test(name)).sort()) {
    if (db.prepare('SELECT 1 FROM local_migrations WHERE name = ?').get(name)) continue
    db.exec('BEGIN')
    try {
      db.exec(readFileSync(new URL(name, directory), 'utf8'))
      db.prepare('INSERT INTO local_migrations VALUES (?)').run(name)
      db.exec('COMMIT')
    } catch (error) { db.exec('ROLLBACK'); throw error }
  }

  function prepare(sql: string, values: SQLInputValue[] = []): D1PreparedStatement {
    return {
      bind: (...params) => prepare(sql, params as SQLInputValue[]),
      first: async <T>() => (db.prepare(sql).get(...values) ?? null) as T | null,
      all: async <T>() => ({ results: db.prepare(sql).all(...values) as T[] }),
      run: async () => ({ success: true, meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
    }
  }
  let transaction: Promise<unknown> = Promise.resolve()
  return {
    prepare,
    batch(statements) {
      const run = transaction.then(async () => {
        db.exec('BEGIN')
        try {
          const results = await Promise.all(statements.map(statement => statement.run()))
          db.exec('COMMIT')
          return results
        } catch (error) { db.exec('ROLLBACK'); throw error }
      })
      transaction = run.catch(() => undefined)
      return run
    },
  }
}
