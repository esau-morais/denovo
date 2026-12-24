import { env } from 'cloudflare:workers'
import { and, desc, eq, notInArray } from 'drizzle-orm'
import * as Effect from 'effect/Effect'
import { addAll, route } from 'effect/http/HttpRouter'
import { jsonUnsafe as json } from 'effect/http/HttpServerResponse'
import * as Schema from 'effect/Schema'
import type { Game } from '../shared/games.ts'
import { player } from './auth.ts'
import { db, inList } from './db.ts'
import { bodyOf, fetchOutside, ok, Refused } from './http.ts'
import { push } from './schema.ts'

export type Note = { k: 'ask' | 'time' | 'yes' | 'fit' | 'soon'; game: Game; at?: number }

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

export const tell = Effect.fnUntraced(function* (users: string[], note: Note) {
  if (!env.VAPID_KEY || !users.length) return
  const browsers = yield* Effect.promise(() =>
    db.update(push).set({ note }).where(inList(push.user_id, users)).returning({ endpoint: push.endpoint }),
  )
  const wakeWithoutDetails = Effect.fnUntraced(function* (endpoint: string) {
    const headers = {
      authorization: yield* Effect.promise(() => vapid(endpoint)),
      ttl: '43200',
      urgency: note.k === 'fit' ? 'low' : 'high',
    }
    const { status } = yield* fetchOutside(endpoint, { method: 'POST', headers })
    if (status === 404 || status === 410)
      yield* Effect.promise(async () => db.delete(push).where(eq(push.endpoint, endpoint)))
  })
  yield* Effect.forEach(browsers, ({ endpoint }) => Effect.ignore(wakeWithoutDetails(endpoint)), {
    concurrency: 6,
  })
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
            .onConflictDoUpdate({ target: push.endpoint, set: { user_id: uid, note: null } }),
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
      return json(waiting?.note ?? null)
    }),
  ),
])
