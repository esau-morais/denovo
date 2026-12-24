import { env } from 'cloudflare:workers'
import { eq, or, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

export const db = drizzle(env.DB)

const LETTERS = '23456789abcdefghjkmnpqrstuvwxyz'
export const newId = (length = 12) =>
  [...crypto.getRandomValues(new Uint8Array(length))].map((x) => LETTERS[x % 30]).join('')

type Pair = { a: SQLiteColumn; b: SQLiteColumn }
export const includes = (pair: Pair, uid: string) => or(eq(pair.a, uid), eq(pair.b, uid))
export const partner = (pair: Pair, uid: string) =>
  sql<string>`CASE WHEN ${pair.a} = ${uid} THEN ${pair.b} ELSE ${pair.a} END`

/** D1 takes at most 100 values per query, so the list goes in as one JSON value. */
export const inList = (column: SQLiteColumn, list: string[]) =>
  sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(list)}))`
