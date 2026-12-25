/// <reference types="node" />
import { expect, test } from 'bun:test'
import { DatabaseSync } from 'node:sqlite'
import { generateSQLiteDrizzleJson, generateSQLiteMigration } from 'drizzle-kit/api'
import { alsoFree, tidy, weekOf } from '../shared/time.ts'
import * as schema from '../worker/schema.ts'
import { migrations } from './d1.ts'

function tables(statements: string[]) {
  const db = new DatabaseSync(':memory:')
  for (const sql of statements) db.exec(sql)
  const all = (sql: string) => db.prepare(sql).all() as Record<string, string | number | null>[]
  return Object.fromEntries(
    all("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").map(({ name }) => [
      name,
      {
        columns: all(`SELECT * FROM pragma_table_info('${name}')`).map((c) => ({
          name: c.name,
          type: c.type,
          pk: c.pk,
          required: c.notnull === 1 || c.pk !== 0,
          fallback: c.dflt_value === null ? null : all(`SELECT ${c.dflt_value} AS v`)[0].v,
        })),
        indexes: all(`SELECT * FROM pragma_index_list('${name}') WHERE origin != 'pk'`)
          .map((i) => ({
            name: i.unique ? 'unique' : i.name,
            columns: all(`SELECT name FROM pragma_index_info('${i.name}') ORDER BY seqno`).map((c) => c.name),
          }))
          .sort((a, b) => String(a.name).localeCompare(String(b.name))),
      },
    ]),
  )
}

test('the schema in the code is the database that the migrations build', async () => {
  const written = await generateSQLiteMigration(
    await generateSQLiteDrizzleJson({}),
    await generateSQLiteDrizzleJson(schema),
  )
  expect(tables(migrations)).toHaveProperty('users')
  expect(tables(written)).toEqual(tables(migrations))
})

const CELLS = ['wd', 'we', 'wl', 'ed', 'ee', 'el']
/** The words the old form showed: day is 8 to 18, evening is 18 to 23, late is 23 to 4 of the night that began. */
function oldFormSaysFree(cells: string[], day: number, hour: number) {
  if (hour >= 4 && hour < 8) return false
  const part = hour >= 23 || hour < 4 ? 'l' : hour < 18 ? 'd' : 'e'
  const began = hour < 4 ? (day + 6) % 7 : day
  const weekend = part === 'l' ? [5, 6] : [0, 6]
  return cells.includes(`${weekend.includes(began) ? 'e' : 'w'}${part}`)
}
const ROW = `INSERT INTO searches (id, user_id, game, server, mode, role, lang, mic, hide, text, hours, tz, expires_at, seen_at)
  VALUES (?, ?, 'lol', 'br', 'casual', 'fill', 'pt', 1, 0, 'calmo', ?, 'UTC', 9, 9)`

test('searches saved by the old page keep exactly the same free hours, and their language', () => {
  const db = new DatabaseSync(':memory:')
  const before = migrations.findIndex((sql) => sql.includes('ADD `week`'))
  for (const sql of migrations.slice(0, before)) db.exec(sql)
  const choices = Array.from({ length: 63 }, (_, n) => CELLS.filter((_, i) => (n + 1) & (1 << i)))
  const save = (id: string, cells: string[]) => db.prepare(ROW).run(id, id, JSON.stringify(cells))
  const read = (id: string) => db.prepare('SELECT * FROM searches WHERE id = ?').get(id) as any
  const week = Array.from({ length: 7 * 24 }, (_, i) => Date.UTC(2026, 11, 20) + i * 3_600_000)
  const sameHours = (id: string, cells: string[]) => {
    const saved = weekOf(JSON.parse(read(id).week))!
    const expected = week.filter((_, i) => oldFormSaysFree(cells, Math.floor(i / 24), i % 24))
    expect(alsoFree(week, { week: saved, tz: 'UTC' }), cells.join()).toEqual(expected)
    expect(tidy(saved).length).toBeLessThanOrEqual(4)
  }

  for (const cells of choices) save(cells.join('-'), cells)
  const old = read('we-ee')
  for (const sql of migrations.slice(before)) db.exec(sql)
  for (const cells of choices) sameHours(cells.join('-'), cells)
  expect(read('we-ee')).toMatchObject({ ...old, langs: '["pt"]' })

  save('new-in-the-gap', ['wd'])
  sameHours('new-in-the-gap', ['wd'])
  expect(read('new-in-the-gap').langs).toBe('["pt"]')
  db.prepare("UPDATE searches SET hours = ? WHERE id = 'we-ee'").run('["el"]')
  sameHours('we-ee', ['el'])
  db.prepare("UPDATE searches SET lang = 'es' WHERE id = 'we-ee'").run()
  expect(read('we-ee').langs).toBe('["es"]')

  const mine = '[{"days":[2],"from":20,"to":22}]'
  db.prepare("UPDATE searches SET hours = '[]', week = ? WHERE id = 'we-ee'").run(mine)
  expect(read('we-ee').week).toBe(mine)
  db.prepare(`UPDATE searches SET lang = 'fr', langs = '["fr","pt"]' WHERE id = 'we-ee'`).run()
  db.prepare("UPDATE searches SET lang = 'fr' WHERE id = 'we-ee'").run()
  expect(read('we-ee').langs).toBe('["fr","pt"]')
})

test('marks the repeats that were already waiting, and no other report', () => {
  const db = new DatabaseSync(':memory:')
  const before = migrations.findIndex((sql) => sql.includes('ADD `repeat`'))
  for (const sql of migrations.slice(0, before)) db.exec(sql)
  const save = db.prepare(
    `INSERT INTO reports (id, duo_id, reporter, target, reason, cleared, upheld_at, created_at)
      VALUES (?, 'd', ?, ?, 'minor', ?, ?, 9)`,
  )
  save.run('dismissed', 'ana', 'bia', 1, null)
  save.run('again', 'ana', 'bia', 0, null)
  save.run('other target', 'ana', 'caio', 0, null)
  save.run('other sender', 'caio', 'bia', 0, null)
  save.run('confirmed', 'eva', 'bia', 1, 9)
  save.run('after confirmed', 'eva', 'bia', 0, null)
  for (const sql of migrations.slice(before)) db.exec(sql)
  expect(db.prepare('SELECT id FROM reports WHERE repeat = 1').all()).toEqual([{ id: 'again' }])
})
