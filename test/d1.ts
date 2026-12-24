/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

export const migrations = readdirSync('migrations')
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => readFileSync(`migrations/${f}`, 'utf8'))

export function testDatabase() {
  const sqlite = new DatabaseSync(':memory:')
  for (const sql of migrations) sqlite.exec(sql)
  const bound = (sql: string, values: SQLInputValue[]) => {
    const all = async () => ({ results: sqlite.prepare(sql).all(...values), success: true, meta: {} })
    const raw = async () => {
      const statement = sqlite.prepare(sql)
      statement.setReturnArrays(true)
      return statement.all(...values)
    }
    return { all, raw, run: all, bind: (...next: SQLInputValue[]) => bound(sql, next) }
  }
  return {
    prepare: (sql: string) => bound(sql, []),
    batch: (list: ReturnType<typeof bound>[]) => Promise.all(list.map((s) => s.all())),
  } as unknown as D1Database
}
