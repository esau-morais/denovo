import { env } from 'cloudflare:workers'
import { and, eq } from 'drizzle-orm'
import * as Effect from 'effect/Effect'
import { addAll, route } from 'effect/http/HttpRouter'
import { HttpServerRequest, schemaSearchParams } from 'effect/http/HttpServerRequest'
import {
  expireCookieUnsafe as expireCookie,
  jsonUnsafe as json,
  redirect,
  setCookieUnsafe as setCookie,
} from 'effect/http/HttpServerResponse'
import * as Schema from 'effect/Schema'
import { count, sourceOf } from './count.ts'
import { db, newId } from './db.ts'
import { bodyOf, fetchOutside, ok, Refused, urlOf } from './http.ts'
import { block, removal, scrambledLogin, scrambledLoginOf } from './people.ts'
import { blocked, users } from './schema.ts'

const DAY = 86_400
const SESSION_SECONDS = 30 * DAY
const enc = new TextEncoder()

const sessionKey = () =>
  crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])

async function newSession(uid: string) {
  const body = `${uid}.${Math.floor(Date.now() / 1000) + SESSION_SECONDS}`
  const mac = await crypto.subtle.sign('HMAC', await sessionKey(), enc.encode(body))
  return `${body}.${new Uint8Array(mac).toBase64({ alphabet: 'base64url', omitPadding: true })}`
}

async function idIn(session = '') {
  const [id, expires, mac] = session.split('.')
  if (!mac || Number(expires) < Date.now() / 1000) return null
  try {
    const bytes = Uint8Array.fromBase64(mac, { alphabet: 'base64url' })
    const genuine = await crypto.subtle.verify(
      'HMAC',
      await sessionKey(),
      bytes,
      enc.encode(`${id}.${expires}`),
    )
    return genuine ? id : null
  } catch {
    return null
  }
}

export const sessionId = Effect.flatMap(HttpServerRequest, ({ cookies }) =>
  Effect.promise(() => idIn(cookies.s)),
)
export const visitor = Effect.flatMap(sessionId, (id) =>
  Effect.promise(async () => id && db.select().from(users).where(eq(users.id, id)).get()),
)
export const player = Effect.flatMap(visitor, (user) =>
  user ? Effect.succeed(user) : Effect.fail(new Refused('login', 401)),
)
export const adult = Effect.flatMap(player, (user) =>
  user.adult_at ? Effect.succeed(user) : Effect.fail(new Refused('age', 403)),
)

/** Browsers drop tabs and line breaks from an address, so "/<tab>/evil.com" would leave the site. */
const safePath = (path = '') => (/^\/(?![/\\])[^\t\r\n]*$/.test(path) ? path : '/')
const cookieFor = (here: URL, path: string, seconds: number) =>
  ({
    path,
    httpOnly: true,
    sameSite: 'lax',
    secure: here.protocol === 'https:',
    maxAge: `${seconds} seconds`,
  }) as const

type Account = { provider: 'discord' | 'dev'; provider_id: string; handle: string }
async function accept(account: Account) {
  const { provider, provider_id, handle } = account
  const known = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.provider, provider), eq(users.provider_id, provider_id)))
    .get()
  if (!known) {
    const key = await scrambledLogin(provider, provider_id)
    if (await db.select({ id: blocked.id }).from(blocked).where(eq(blocked.id, key)).get()) return null
  }
  const now = Date.now()
  const adult_at = provider === 'dev' && !handle.startsWith('new-') ? now : null
  const { id } = await db
    .insert(users)
    .values({ id: newId(), ...account, created_at: now, seen_at: now, adult_at })
    .onConflictDoUpdate({ target: [users.provider, users.provider_id], set: { handle, seen_at: now } })
    .returning({ id: users.id })
    .get()
  if (!known) count('account')
  return newSession(id)
}

const signIn = (here: URL, account: Account, back: string) =>
  Effect.promise(() => accept(account)).pipe(
    Effect.map((session) =>
      session
        ? setCookie(redirect(safePath(back)), 's', session, cookieFor(here, '/', SESSION_SECONDS))
        : redirect('/?login=blocked'),
    ),
  )

const DISCORD = 'https://discord.com'
const Token = Schema.Struct({ access_token: Schema.String })
const Me = Schema.Struct({ id: Schema.String, username: Schema.String })

const askDiscord = Effect.fnUntraced(function* <A>(
  path: string,
  init: RequestInit,
  schema: Schema.ConstraintDecoder<A>,
) {
  const answer = yield* fetchOutside(`${DISCORD}/api${path}`, init)
  return yield* Schema.decodeUnknownEffect(schema)(
    yield* Effect.tryPromise(() => answer.json() as Promise<unknown>),
  )
})

const discordAccount = Effect.fnUntraced(function* (code: string, redirect_uri: string) {
  const { access_token } = yield* askDiscord(
    '/oauth2/token',
    {
      method: 'POST',
      body: new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID,
        client_secret: env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri,
      }),
    },
    Token,
  )
  const headers = { authorization: `Bearer ${access_token}` }
  const { id, username } = yield* askDiscord('/users/@me', { headers }, Me)
  return { provider: 'discord', provider_id: id, handle: username } as const
})

const text = Schema.optional(Schema.String)

export const authRoutes = addAll([
  route(
    'GET',
    '/auth/login',
    Effect.gen(function* () {
      const here = urlOf(yield* HttpServerRequest)
      const { back, as, from } = yield* schemaSearchParams(
        Schema.Struct({ back: text, as: text, from: text }),
      )
      count('signin', { detail: sourceOf(from) })
      if (env.DEV_LOGIN === '1' && as)
        return yield* signIn(here, { provider: 'dev', provider_id: as, handle: as }, safePath(back))
      if (!env.DISCORD_CLIENT_ID) return redirect('/?login=failed')
      const state = newId(24)
      const question = new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID,
        response_type: 'code',
        scope: 'identify',
        redirect_uri: `${here.origin}/auth/callback`,
        state,
        prompt: 'none',
      })
      return setCookie(
        redirect(`${DISCORD}/oauth2/authorize?${question}`),
        'o',
        `${state}.${encodeURIComponent(safePath(back))}`,
        cookieFor(here, '/auth', 600),
      )
    }),
  ),

  route(
    'GET',
    '/auth/callback',
    Effect.gen(function* () {
      const request = yield* HttpServerRequest
      const here = urlOf(request)
      const { code, state } = yield* schemaSearchParams(Schema.Struct({ code: text, state: text }))
      const [, saved, back] = request.cookies.o?.match(/^([^.]+)\.(.*)$/) ?? []
      if (!code || !saved || saved !== state) return redirect('/?login=failed')
      return yield* discordAccount(code, `${here.origin}/auth/callback`).pipe(
        Effect.flatMap((account) => signIn(here, account, decodeURIComponent(back))),
        Effect.catch(() => Effect.succeed(redirect('/?login=failed'))),
      )
    }),
  ),

  route(
    'POST',
    '/api/age',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { birth } = yield* bodyOf(Schema.Struct({ birth: Schema.String }), 'date')
      const [y, m, d] = birth.split('-').map(Number)
      const day = new Date(Date.UTC(y, m - 1, d))
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(birth) ||
        day.getUTCMonth() !== m - 1 ||
        y < 1900 ||
        day.getTime() > Date.now()
      )
        return yield* new Refused('date', 400)
      if (Date.UTC(y + 18, m - 1, d) <= Date.now()) {
        yield* Effect.promise(() => db.update(users).set({ adult_at: Date.now() }).where(eq(users.id, uid)))
        return json({ adult: true })
      }
      yield* Effect.promise(async () =>
        db.batch([block((await scrambledLoginOf(uid))!, 'minor'), ...removal(uid)]),
      )
      return expireCookie(json({ adult: false }), 's', { path: '/' })
    }),
  ),

  route(
    'POST',
    '/api/logout',
    Effect.map(player, () => expireCookie(ok, 's', { path: '/' })),
  ),

  route(
    'DELETE',
    '/api/me',
    Effect.gen(function* () {
      const { id } = yield* player
      yield* Effect.promise(() => db.batch(removal(id)))
      return expireCookie(ok, 's', { path: '/' })
    }),
  ),
])
