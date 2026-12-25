import { env } from 'cloudflare:workers'
import * as Effect from 'effect/Effect'
import { addAll, middleware, route, toWebHandler } from 'effect/http/HttpRouter'
import { HttpServerRequest } from 'effect/http/HttpServerRequest'
import { isHttpServerResponse, jsonUnsafe as json, raw, redirect } from 'effect/http/HttpServerResponse'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import { isRoom } from '../shared/games.ts'
import { CONTACT_KINDS, type Me, URGENT_CONTACT } from '../shared/protocol.ts'
import { adminRoutes, isOwner, openCount } from './admin.ts'
import { authRoutes, sessionId, visitor } from './auth.ts'
import { count, sourceIn, sourceOf } from './count.ts'
import { db, newId } from './db.ts'
import { duoRoutes, duoViews, remind } from './duos.ts'
import { flags } from './facts.ts'
import { bodyOf, inBackground, ok, Refused, urlOf } from './http.ts'
import { cleanup, standing } from './people.ts'
import { alertOwner, alertOwnerOfMore, publicKey, pushRoutes } from './push.ts'
import { queueRoutes } from './queue.ts'
import { messages } from './schema.ts'
import { plans, retryReads, searchRoutes } from './search.ts'

export { QueueRoom } from './queue.ts'

const sameOrigin = middleware(
  (page) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest
      const unsafe = request.method !== 'GET' || request.headers.upgrade
      if (unsafe && request.headers.origin !== urlOf(request).origin) return yield* new Refused('origin', 403)
      return yield* page
    }),
  { global: true },
)

/** A home connection gets a whole /64 of IPv6 addresses. */
const homeOf = (address: string) => (address.includes(':') ? address.split(':', 4).join(':') : address)

/** A sign-in asks Discord, and saving a search reads up to 2,000 rows and asks a model. */
function costOf(method: string, path: string) {
  if (path === '/auth/callback' || path === '/api/queue') return 10
  if (path === '/api/search') return 5
  if (path.startsWith('/api/search') || path.startsWith('/api/asks')) return 2
  return method === 'GET' ? 1 : 3
}

const fairUse = middleware(
  (page) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest
      const { pathname } = urlOf(request)
      const id = yield* sessionId
      const delta = costOf(request.method, pathname)
      const { success } = yield* Effect.promise(() =>
        id
          ? env.PLAYER_LIMIT.limit({ key: id, delta })
          : env.ADDRESS_LIMIT.limit({ key: homeOf(request.headers['cf-connecting-ip'] ?? 'local'), delta }),
      )
      if (success) return yield* page
      if (pathname.startsWith('/auth/')) return redirect('/?login=slow')
      return yield* new Refused('slow', 429)
    }),
  { global: true },
)

const Letter = Schema.Struct({
  kind: Schema.Literals(CONTACT_KINDS),
  body: Schema.optional(Schema.String),
  reply: Schema.optional(Schema.String),
})

const routes = addAll([
  route(
    'GET',
    '/api/config',
    Effect.sync(() =>
      json(
        { donate: env.DONATE_URL || null, push: publicKey() },
        { headers: { 'cache-control': 'public, max-age=3600' } },
      ),
    ),
  ),

  route(
    'GET',
    '/api/live',
    Effect.gen(function* () {
      const here = urlOf(yield* HttpServerRequest)
      const { game = '', server = '' } = Object.fromEntries(here.searchParams)
      if (!isRoom(game, server)) return yield* new Refused('room', 400)
      const key = `${here.origin}/api/live?game=${game}&server=${server}`
      const cache = yield* Effect.promise(() => caches.open('live'))
      const hit = yield* Effect.promise(() => cache.match(key))
      if (hit) return raw(hit)
      const n = yield* Effect.promise(() => env.QUEUE.getByName(`${game}:${server}`).count())
      const live = Response.json({ n }, { headers: { 'cache-control': 'public, max-age=120' } })
      const copy = live.clone()
      yield* inBackground(Effect.promise(() => cache.put(key, copy)))
      return raw(live)
    }),
  ),

  route(
    'GET',
    '/api/me',
    Effect.gen(function* () {
      const user = yield* visitor
      const request = yield* HttpServerRequest
      const from = urlOf(request).searchParams.get('from')
      if (from !== null) count('visit', { detail: sourceOf(from || sourceIn(request.headers.referer)) })
      if (!user) return json(null satisfies Me)
      const { id, handle, adult_at } = user
      return json(
        yield* Effect.promise(async (): Promise<Me> => ({
          handle,
          duos: await duoViews(id),
          held: await standing(id),
          adult: adult_at !== null,
          review: isOwner(user) ? await openCount() : null,
          flags: await flags(id),
          ...(await plans(id)),
        })),
      )
    }),
  ),

  route(
    'POST',
    '/api/contact',
    Effect.gen(function* () {
      const { headers } = yield* HttpServerRequest
      const key = headers['cf-connecting-ip'] ?? 'local'
      const { success } = yield* Effect.promise(() => env.CONTACT_LIMIT.limit({ key }))
      if (!success) return yield* new Refused('slow', 429)
      const { kind, body = '', reply = '' } = yield* bodyOf(Letter, 'message')
      const text = body.trim().slice(0, 2000)
      if (!text) return yield* new Refused('message', 400)
      const user_id = yield* sessionId
      yield* Effect.promise(async () =>
        db.insert(messages).values({
          id: newId(),
          kind,
          body: text,
          reply: reply.trim().slice(0, 120),
          user_id,
          created_at: Date.now(),
        }),
      )
      if (kind === URGENT_CONTACT) yield* inBackground(alertOwner)
      return ok
    }),
  ),
])

const { handler } = toWebHandler(
  Layer.mergeAll(
    routes,
    authRoutes,
    duoRoutes,
    searchRoutes,
    queueRoutes,
    pushRoutes,
    adminRoutes,
    sameOrigin,
    fairUse,
  ),
  {
    disableLogger: true,
    middleware: Effect.tapDefect((bug) =>
      Effect.sync(() => {
        if (!isHttpServerResponse(bug)) console.error(bug)
      }),
    ),
  },
)

export default {
  fetch: (request: Request) => handler(request),
  scheduled: (event, _env, ctx) =>
    ctx.waitUntil(
      event.cron.startsWith('*/30')
        ? Effect.runPromise(
            Effect.all([remind(event.scheduledTime), retryReads, alertOwnerOfMore], {
              concurrency: 'unbounded',
            }),
          )
        : cleanup(),
    ),
} satisfies ExportedHandler<Env>
