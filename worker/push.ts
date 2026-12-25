import { env } from 'cloudflare:workers'
import { and, desc, eq, gte, inArray, notInArray, type SQL, sql } from 'drizzle-orm'
import * as Effect from 'effect/Effect'
import { addAll, route } from 'effect/http/HttpRouter'
import { jsonUnsafe as json } from 'effect/http/HttpServerResponse'
import * as Schema from 'effect/Schema'
import type { Game } from '../shared/games.ts'
import { URGENT_CONTACT } from '../shared/protocol.ts'
import { player } from './auth.ts'
import { db, inList } from './db.ts'
import { bodyOf, fetchOutside, ok, Refused } from './http.ts'
import { messages, push, reports, users } from './schema.ts'

type PlayerNote = { k: 'ask' | 'time' | 'yes' | 'fit' | 'soon'; game: Game; at?: number }
/** `more` says that something came after `at`, or that the alert did not arrive. */
type OwnerNote = { k: 'review'; at: number; more?: boolean }
export type Note = PlayerNote | OwnerNote

const HOSTS =
  /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/
export const isEndpoint = (x: unknown): x is string => {
  try {
    const u = new URL(String(x))
    return u.protocol === 'https:' && HOSTS.test(u.hostname) && String(x).length < 1000
  } catch {
    return false
  }
}

const enc = new TextEncoder()
const b64 = (bytes: Uint8Array) => bytes.toBase64({ alphabet: 'base64url', omitPadding: true })
const unb64 = (text: string) => Uint8Array.fromBase64(text, { alphabet: 'base64url' })

export function publicKey() {
  if (!env.VAPID_KEY) return null
  const { x, y } = JSON.parse(env.VAPID_KEY) as { x: string; y: string }
  return b64(Uint8Array.from([4, ...unb64(x), ...unb64(y)]))
}

export async function vapid(endpoint: string) {
  const jwk = JSON.parse(env.VAPID_KEY) as JsonWebKey
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
  ])
  const body = [
    { typ: 'JWT', alg: 'ES256' },
    { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.SITE },
  ]
    .map((x) => b64(enc.encode(JSON.stringify(x))))
    .join('.')
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body))
  return `vapid t=${body}.${b64(new Uint8Array(sig))}, k=${publicKey()}`
}

const wakeWithoutDetails = Effect.fnUntraced(function* (
  endpoint: string,
  urgency: 'low' | 'high',
  hoursToTry: number,
) {
  const headers = {
    authorization: yield* Effect.promise(() => vapid(endpoint)),
    ttl: String(hoursToTry * 3600),
    urgency,
  }
  const { status } = yield* fetchOutside(endpoint, { method: 'POST', headers })
  if (status === 404 || status === 410)
    yield* Effect.promise(async () => db.delete(push).where(eq(push.endpoint, endpoint)))
  return status < 300
})

const isOwnerNote = sql`json_extract(${push.note}, '$.k') IS 'review'`
const ownerToldAt = sql<number>`json_extract(${push.note}, '$.at')`

/** A browser asks for its note only when it wakes, so an alert for the owner stays until they open /review. */
export const tell = Effect.fnUntraced(function* (to: string[], note: PlayerNote) {
  if (!env.VAPID_KEY || !to.length) return
  const browsers = yield* Effect.promise(() =>
    db
      .update(push)
      .set({ note: sql`CASE WHEN ${isOwnerNote} THEN ${push.note} ELSE ${JSON.stringify(note)} END` })
      .where(inList(push.user_id, to))
      .returning({ endpoint: push.endpoint }),
  )
  const urgency = note.k === 'fit' ? 'low' : 'high'
  yield* Effect.forEach(
    browsers,
    ({ endpoint }) => Effect.ignore(wakeWithoutDetails(endpoint, urgency, 12)),
    { concurrency: 6 },
  )
})

const QUIET_MS = 10 * 60_000

async function urgentCount() {
  const [open, unread] = await Promise.all([
    db.$count(reports, and(eq(reports.cleared, false), eq(reports.urgent, 1))),
    db.$count(messages, and(eq(messages.done, false), eq(messages.kind, URGENT_CONTACT))),
  ])
  return open + unread
}

const isOwnersBrowser = () =>
  inArray(
    push.user_id,
    db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.provider, 'discord'), eq(users.provider_id, env.OWNER_DISCORD_ID))),
  )
const wasToldLately = () => and(isOwnerNote, gte(ownerToldAt, Date.now() - QUIET_MS))!
const holdForLater = (which: SQL | undefined) =>
  db
    .update(push)
    .set({ note: sql`json_set(${push.note}, '$.more', json('true'))` })
    .where(and(isOwnerNote, which))
const claim = (which: SQL | undefined) =>
  db
    .update(push)
    .set({ note: { k: 'review', at: Date.now() } })
    .where(and(isOwnersBrowser(), sql`NOT coalesce(${wasToldLately()}, 0)`, which))
    .returning({ endpoint: push.endpoint })

/** What comes after the owner opened /review is told at once. */
export const ownerSaw = (uid: string) =>
  db
    .update(push)
    .set({ note: null })
    .where(and(eq(push.user_id, uid), isOwnerNote))

const alertBrowsers = (browsers: { endpoint: string }[]) =>
  Effect.forEach(
    browsers,
    Effect.fnUntraced(function* ({ endpoint }) {
      const arrived = yield* Effect.catch(wakeWithoutDetails(endpoint, 'high', 7 * 24), () =>
        Effect.succeed(false),
      )
      if (!arrived) yield* Effect.promise(async () => holdForLater(eq(push.endpoint, endpoint)))
    }),
    { concurrency: 6 },
  )

export const alertOwner = Effect.gen(function* () {
  if (!env.VAPID_KEY || !env.OWNER_DISCORD_ID) return
  const [, browsers] = yield* Effect.promise(() =>
    db.batch([holdForLater(and(isOwnersBrowser(), wasToldLately())), claim(undefined)]),
  )
  yield* alertBrowsers(browsers)
})

/** Tells what came in the quiet minutes after an alert, and tries a failed alert again. */
export const alertOwnerOfMore = Effect.gen(function* () {
  if (!env.VAPID_KEY || !env.OWNER_DISCORD_ID || !(yield* Effect.promise(urgentCount))) return
  yield* alertBrowsers(yield* Effect.promise(async () => claim(sql`json_extract(${push.note}, '$.more')`)))
})

const Browser = Schema.Struct({ endpoint: Schema.optional(Schema.String) })

export const pushRoutes = addAll([
  route(
    'POST',
    '/api/push',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { endpoint = '' } = yield* bodyOf(Browser, 'endpoint')
      if (!isEndpoint(endpoint)) return yield* new Refused('endpoint', 400)
      const latest = db
        .select({ endpoint: push.endpoint })
        .from(push)
        .where(eq(push.user_id, uid))
        .orderBy(desc(push.created_at))
        .limit(5)
      yield* Effect.promise(() =>
        db.batch([
          db
            .insert(push)
            .values({ endpoint, user_id: uid, created_at: Date.now() })
            .onConflictDoUpdate({
              target: push.endpoint,
              set: {
                user_id: uid,
                note: sql`CASE WHEN ${push.user_id} = ${uid} AND ${isOwnerNote} THEN ${push.note} END`,
              },
            }),
          db.delete(push).where(and(eq(push.user_id, uid), notInArray(push.endpoint, latest))),
        ]),
      )
      return ok
    }),
  ),

  route(
    'DELETE',
    '/api/push',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { endpoint = '' } = yield* bodyOf(Browser, 'endpoint')
      yield* Effect.promise(async () =>
        db.delete(push).where(and(eq(push.endpoint, endpoint), eq(push.user_id, uid))),
      )
      return ok
    }),
  ),

  route(
    'POST',
    '/api/push/note',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { endpoint = '' } = yield* bodyOf(Browser, 'endpoint')
      const waiting = yield* Effect.promise(() =>
        db
          .select({ note: push.note })
          .from(push)
          .where(and(eq(push.endpoint, endpoint), eq(push.user_id, uid)))
          .get(),
      )
      if (waiting?.note?.k !== 'review') return json(waiting?.note ?? null)
      const n = yield* Effect.promise(urgentCount)
      return json(n ? { k: 'review', n } : null)
    }),
  ),
])
