import { env } from 'cloudflare:workers'
import { and, desc, eq, getTableColumns, gt, inArray, isNull, lt, ne, or } from 'drizzle-orm'
import * as Effect from 'effect/Effect'
import { addAll, params, route } from 'effect/http/HttpRouter'
import { jsonUnsafe as json } from 'effect/http/HttpServerResponse'
import * as Schema from 'effect/Schema'
import {
  type Game,
  GAMES,
  hasPlatforms,
  isRoom,
  isSetup,
  type Lang,
  LANGS,
  lateName,
  MODES,
  MOST_LANGS,
  PLATFORMS,
} from '../shared/games.ts'
import { CLASH, compare, type Filters, sharedLangs } from '../shared/match.ts'
import {
  type Ask,
  type Asked,
  type Found,
  type Hidden,
  type Person,
  type Search,
  type Seen,
  setupOf,
} from '../shared/protocol.ts'
import { isZone, LATEST_PLAN_MS, SOONEST_PLAN_MS, suggest, tidy, weekOf } from '../shared/time.ts'
import { readWords, tidyText } from '../shared/words.ts'
import { adult } from './auth.ts'
import { count } from './count.ts'
import { db, includes, inList, newId, partner } from './db.ts'
import { factsForOthers } from './facts.ts'
import { bodyOf, inBackground, ok, Refused } from './http.ts'
import { best, fits, inOrder, lookAround, type Match, MAX_ASKS, type Near, type Row, seeker } from './near.ts'
import { dropSearches, standing } from './people.ts'
import { tell } from './push.ts'
import { hasContact, MAX_READ, readAll } from './read.ts'
import { asks, type Card, duos, reads, searches, users } from './schema.ts'

const HOUR = 3_600_000,
  DAY = 24 * HOUR
const OPEN_DAYS = 14,
  ANSWER_DAYS = 3,
  SHOWN = 3

export const asked = (mine: Seen, theirs: Seen): Asked => ({
  yes: mine.yes,
  no: mine.no,
  open: mine.open,
  back: theirs.yes.length,
})
const cardOf = (r: Row, viewer: Row, mine: Seen, theirs: Seen): Card => ({
  hidden: r.hide,
  rank: r.rank,
  role: r.role,
  mic: r.mic,
  langs: sharedLangs(seeker(viewer), seeker(r)),
  ...asked(mine, theirs),
})

export const openSearch = (uid: string, game: Game) =>
  db
    .select()
    .from(searches)
    .where(and(eq(searches.user_id, uid), eq(searches.game, game), gt(searches.expires_at, Date.now())))
    .get()

const myHiding = (uid: string, game: Game) =>
  and(eq(asks.a, uid), eq(asks.game, game), eq(asks.status, 'skip'))!

const read = Effect.fnUntraced(
  function* (near: Near) {
    const { me } = near
    if (!me.text) return
    if (!readWords(me.game, me.text).wishes.length) {
      if (me.asks === null)
        yield* Effect.promise(async () => db.update(searches).set({ asks: [] }).where(eq(searches.id, me.id)))
      return
    }
    const fresh = yield* Effect.promise(() => best(near, MAX_READ, (p) => !near.mine.has(p.row.id)))
    if (me.asks !== null && !fresh.some(fits)) return
    const got = yield* readAll(
      me.user_id,
      me.game,
      { text: me.text, said: near.self.said },
      fresh.map((p) => ({ text: p.row.text, said: near.known.get(p.row.id)?.said ?? [] })),
    )
    yield* Effect.promise(() =>
      db.batch([
        db.update(searches).set({ asks: got.asks, skip: got.skip }).where(eq(searches.id, me.id)),
        ...fresh.flatMap(({ row }, i) => {
          const { mine, theirs } = got.pairs[i]
          return [
            db
              .insert(reads)
              .values({ reader: me.id, other: row.id, seen: mine, points: mine.points })
              .onConflictDoUpdate({
                target: [reads.reader, reads.other],
                set: { seen: mine, points: mine.points },
              }),
            ...(row.text
              ? [
                  db
                    .insert(reads)
                    .values({ reader: row.id, other: me.id, seen: theirs, points: theirs.points })
                    .onConflictDoNothing(),
                ]
              : []),
          ]
        }),
      ]),
    )
    for (const [i, { row }] of fresh.entries()) {
      const { mine, theirs } = got.pairs[i]
      near.mine.set(row.id, { seen: mine, points: mine.points })
      if (row.text && !near.theirs.has(row.id))
        near.theirs.set(row.id, { seen: theirs, points: theirs.points })
    }
  },
  Effect.catch((e) => Effect.sync(() => console.warn('read', String(e)))),
)

/** Each filter that hides someone on its own. */
async function waysOut(near: Near, listed: (p: { row: Row }) => boolean) {
  const kinds = new Set(near.plans.filter((p) => p.lost.length === 1 && listed(p)).flatMap((p) => p.lost))
  const firsts: Match[] = []
  for (const kind of kinds)
    firsts.push(...(await best(near, 1, (p) => p.lost.length === 1 && p.lost[0] === kind && listed(p))))
  return firsts.sort(inOrder).flatMap((p) => p.lost)
}

async function found(uid: string, game: Game, around?: Near): Promise<Found> {
  const me = await openSearch(uid, game)
  if (!me) return { search: null, people: [], hidden: [], drop: [] }
  const near = around ?? (await lookAround(me))
  const listed = (p: { row: Row }) => !near.hid.has(p.row.user_id)
  const top = await best(near, SHOWN, (p) => fits(p) && listed(p))
  const drop = top.length ? [] : await waysOut(near, listed)
  const people = await Promise.all(
    top.map(async (p): Promise<Person> => ({
      id: p.row.id,
      play: p.play,
      slots: suggest(p.hours, me, p.row),
      other: { ...cardOf(p.row, me, p.mine, p.theirs), ...(await factsForOthers(p.row.user_id)) },
    })),
  )
  const search: Search = {
    setup: setupOf(me),
    text: me.text,
    week: tidy(me.week),
    langs: me.langs,
    filters: me.filters,
    until: me.expires_at,
    asks: me.asks,
    skip: me.skip ?? [],
  }
  const hid = near.hid.size ? await best(near, Infinity, (p) => fits(p) && !listed(p)) : []
  const hidden = hid.map((p): Hidden => ({
    id: p.row.id,
    rank: p.row.rank,
    role: p.row.role,
    yes: p.mine.yes,
    at: suggest(p.hours, me, p.row)[0],
  }))
  return { search, people, hidden, drop }
}

/** Counted as if nobody was hidden, so the counts do not show who hides people. */
async function outcome(near: Near) {
  if ((await best(near, 1, fits)).length) return 'found'
  const [way] = await waysOut(near, () => true)
  if (way) return way === 'when' ? 'times' : 'filters'
  if (near.plans.some((p) => p.lost.length > 1)) return 'filters'
  return near.othersDiffer ? 'choices' : 'nobody'
}

const tellNewFits = Effect.fnUntraced(function* (near: Near) {
  const now = Date.now()
  const people = yield* Effect.promise(() =>
    best(near, MAX_READ, (p) => fits(p) && p.row.told_at < now - DAY),
  )
  const told = people.filter((p) => p.suits > CLASH).map((p) => p.row)
  if (!told.length) return
  const ids = told.map((r) => r.id)
  yield* Effect.promise(async () => db.update(searches).set({ told_at: now }).where(inList(searches.id, ids)))
  yield* tell(
    told.map((r) => r.user_id),
    { k: 'fit', game: near.me.game },
  )
})

export async function plans(
  uid: string,
): Promise<{ asks: Ask[]; searches: { game: Game; until: number }[] }> {
  const now = Date.now()
  const [invitations, open] = await db.batch([
    db
      .select(getTableColumns(asks))
      .from(asks)
      .innerJoin(users, eq(users.id, partner(asks, uid)))
      .where(
        and(
          includes(asks, uid),
          gt(asks.until, now),
          or(eq(asks.status, 'open'), and(eq(asks.status, 'no'), ne(asks.turn, uid))),
        ),
      )
      .orderBy(desc(eq(asks.turn, uid)), asks.at)
      .limit(10),
    db
      .select({ game: searches.game, until: searches.expires_at })
      .from(searches)
      .where(and(eq(searches.user_id, uid), gt(searches.expires_at, now)))
      .orderBy(desc(searches.expires_at)),
  ])
  const list = await Promise.all(
    invitations.map(async (k): Promise<Ask> => {
      const [card, other] = k.a === uid ? [k.b_card, k.b] : [k.a_card, k.a]
      return {
        id: k.id,
        game: k.game,
        server: k.server,
        at: k.at,
        turn: k.turn === uid,
        play: k.play,
        other: { ...card!, ...(await factsForOthers(other)) },
      }
    }),
  )
  return { asks: list, searches: open }
}

export const endSearches = (pair: string[], game: Game) =>
  [
    ...dropSearches(and(eq(searches.game, game), inArray(searches.user_id, pair))),
    db
      .update(asks)
      .set({ status: 'closed', a_card: null, b_card: null })
      .where(and(eq(asks.game, game), inArray(asks.status, ['open', 'no']), inArray(asks.a, pair))),
  ] as const

export const retryReads = Effect.gen(function* () {
  const unread = yield* Effect.promise(async () =>
    db
      .select()
      .from(searches)
      .where(and(isNull(searches.asks), ne(searches.text, ''), gt(searches.expires_at, Date.now())))
      .orderBy(desc(searches.seen_at))
      .limit(5),
  )
  yield* Effect.forEach(unread, (me) =>
    Effect.flatMap(
      Effect.promise(() => lookAround(me)),
      read,
    ),
  )
})

const validTime = (at: unknown): at is number =>
  Number.isInteger(at) &&
  (at as number) > Date.now() + SOONEST_PLAN_MS &&
  (at as number) < Date.now() + LATEST_PLAN_MS

const Language = Schema.Literals(Object.keys(LANGS) as Lang[])
const Languages = Schema.Array(Language).check(
  Schema.isMinLength(1),
  Schema.isMaxLength(MOST_LANGS),
  Schema.isUnique(),
)
const Wanted = Schema.Struct({
  game: Schema.String,
  server: Schema.String,
  mode: Schema.Literals(MODES),
  rank: Schema.NullOr(Schema.Number),
  role: Schema.optional(Schema.String),
  langs: Schema.optional(Languages),
  lang: Schema.optional(Language),
  mic: Schema.optional(Schema.Boolean),
  hide: Schema.optional(Schema.Boolean),
  text: Schema.optional(Schema.String),
  week: Schema.optional(Schema.Unknown),
  filters: Schema.optional(
    Schema.Struct({
      ranks: Schema.optional(Schema.Tuple([Schema.Number, Schema.Number])),
      roles: Schema.optional(Schema.Array(Schema.String)),
      mic: Schema.optional(Schema.Boolean),
    }),
  ),
  platform: Schema.optional(Schema.NullOr(Schema.Literals(PLATFORMS))),
  tz: Schema.Unknown,
})
function filtersOf(game: Game, wanted: typeof Wanted.Type.filters = {}): Filters | null {
  const { ranks, roles } = GAMES[game]
  const { ranks: range, roles: some, mic } = wanted
  if (range && !(range.every((r) => Object.hasOwn(ranks, r)) && range[0] <= range[1])) return null
  if (some && !(some.length && some.every((r) => r !== 'fill' && roles.includes(r)))) return null
  return {
    ...(range && { ranks: [range[0], range[1]] }),
    ...(some && { roles: roles.filter((r) => some.includes(r)) }),
    ...(mic !== undefined && { mic }),
  }
}
const Proposal = Schema.Struct({
  to: Schema.String,
  at: Schema.optional(Schema.Unknown),
  skip: Schema.optional(Schema.Boolean),
  name: Schema.optional(Schema.Unknown),
})
const Reply = Schema.Struct({
  act: Schema.String,
  at: Schema.optional(Schema.Unknown),
  name: Schema.optional(Schema.Unknown),
})

export const searchRoutes = addAll([
  route(
    'GET',
    '/api/search/:game',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const { game } = yield* params
      const now = Date.now()
      yield* Effect.promise(async () =>
        db
          .update(searches)
          .set({ seen_at: now })
          .where(and(eq(searches.user_id, uid), lt(searches.seen_at, now - HOUR))),
      )
      return json(yield* Effect.promise(() => found(uid, game as Game)))
    }),
  ),

  route(
    'PUT',
    '/api/search',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const wanted = yield* bodyOf(Wanted, 'search')
      const { game, server, mode, tz, role = '' } = wanted
      const rank = mode === 'casual' ? null : wanted.rank
      if (!isRoom(game, server) || !isSetup(game, mode, rank, role) || !isZone(tz))
        return yield* new Refused('search', 400)
      const old = yield* Effect.promise(() => openSearch(uid, game))
      /** A page from before a deploy does not send what it does not know, so that stays as it was. */
      const filters = wanted.filters ? filtersOf(game, wanted.filters) : (old?.filters ?? {})
      const week = wanted.week ? weekOf(wanted.week) : (old?.week ?? [])
      const langs =
        wanted.langs ?? (wanted.lang && !old?.langs.includes(wanted.lang) ? [wanted.lang] : old?.langs)
      if (!filters || !week || !langs) return yield* new Refused('search', 400)
      const text = tidyText(wanted.text ?? '').slice(0, 200)
      if (hasContact(text)) return yield* new Refused('contact', 400)
      if (yield* Effect.promise(() => standing(uid))) return yield* new Refused('held', 403)
      const { success } = yield* Effect.promise(() => env.STYLE_LIMIT.limit({ key: uid }))
      if (!success) return yield* new Refused('slow', 429)

      const now = Date.now()
      const same = old && old.text === text && old.server === server
      if (old && !same)
        yield* Effect.promise(async () =>
          db.delete(reads).where(or(eq(reads.reader, old.id), eq(reads.other, old.id))),
        )
      const choices = {
        server,
        mode,
        rank,
        role: GAMES[game].roles.length ? role : '',
        lang: langs[0],
        langs: [...langs],
        mic: wanted.mic === true,
        hide: wanted.hide === true,
        text,
        hours: [] satisfies [],
        week,
        filters,
        platform: hasPlatforms(game) ? (wanted.platform ?? old?.platform ?? null) : null,
        tz,
        expires_at: now + OPEN_DAYS * DAY,
        seen_at: now,
      }
      const unread = { asks: null, skip: readWords(game, text).refused }
      const me = yield* Effect.promise(() =>
        db
          .insert(searches)
          .values({ id: newId(), user_id: uid, game, ...choices, ...unread })
          .onConflictDoUpdate({
            target: [searches.user_id, searches.game],
            set: same ? choices : { ...choices, ...unread },
          })
          .returning()
          .get(),
      )
      const near = yield* Effect.promise(() => lookAround(me))
      yield* read(near)
      const got = yield* Effect.promise(() => found(uid, game, near))
      yield* inBackground(tellNewFits(near))
      count('search', { game, server, detail: yield* Effect.promise(() => outcome(near)) })
      return json(got)
    }),
  ),

  route(
    'DELETE',
    '/api/search/:game',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const { game } = yield* params
      const mine = and(eq(searches.user_id, uid), eq(searches.game, game as Game))
      yield* Effect.promise(() => db.batch(dropSearches(mine)))
      return ok
    }),
  ),

  route(
    'POST',
    '/api/asks',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const { to, at, skip, name: typed } = yield* bodyOf(Proposal, 'gone', 404)
      const now = Date.now()
      const them = yield* Effect.promise(() =>
        db
          .select()
          .from(searches)
          .where(and(eq(searches.id, to), ne(searches.user_id, uid), gt(searches.expires_at, now)))
          .get(),
      )
      const me = them && (yield* Effect.promise(() => openSearch(uid, them.game)))
      if (!them || !me || me.server !== them.server) return yield* new Refused('gone', 404)
      if (yield* Effect.promise(() => standing(uid))) return yield* new Refused('held', 403)
      const ask = {
        id: newId(),
        a: uid,
        b: them.user_id,
        game: me.game,
        server: me.server,
        created_at: now,
      }
      if (skip) {
        yield* Effect.promise(() =>
          db.batch([
            db.delete(asks).where(and(myHiding(uid, me.game), eq(asks.b, them.user_id))),
            db.insert(asks).values({ ...ask, play: 'any', at: now, turn: uid, status: 'skip', until: now }),
          ]),
        )
        return json(yield* Effect.promise(() => found(uid, me.game)))
      }
      if (!validTime(at)) return yield* new Refused('time', 400)
      const name = me.hide ? lateName(me.game, typed ?? '') : null
      if (me.hide && name === null) return yield* new Refused('name', 400)
      const { since } = yield* Effect.promise(() => factsForOthers(uid))
      const most = since && 'days' in since ? 1 : MAX_ASKS
      const waiting = yield* Effect.promise(() =>
        db.$count(asks, and(eq(asks.a, uid), inArray(asks.status, ['open', 'no']), gt(asks.until, now))),
      )
      if (waiting >= most) return yield* new Refused('many', 409)
      const near = yield* Effect.promise(() => lookAround(me, them.id))
      const [pick] = yield* Effect.promise(() =>
        best(near, 1, (p) => fits(p) && !near.hid.has(p.row.user_id)),
      )
      if (!pick) return yield* new Refused('gone', 404)
      yield* Effect.promise(async () =>
        db.insert(asks).values({
          ...ask,
          play: pick.play,
          a_name: name,
          at,
          turn: them.user_id,
          until: Math.min(at, now + ANSWER_DAYS * DAY),
          a_card: cardOf(me, them, pick.theirs, pick.mine),
          b_card: cardOf(them, me, pick.mine, pick.theirs),
          fit: {
            ...compare(seeker(me), seeker(them)),
            style: pick.suits,
            yes: pick.mine.yes.length + pick.theirs.yes.length,
            hours: pick.hours.length,
          },
        }),
      )
      yield* inBackground(tell([them.user_id], { k: 'ask', game: me.game, at }))
      return json(yield* Effect.promise(() => found(uid, me.game)))
    }),
  ),

  route(
    'DELETE',
    '/api/search/:game/hidden/:id',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const { game, id = '' } = yield* params
      const them = db.select({ id: searches.user_id }).from(searches).where(eq(searches.id, id))
      yield* Effect.promise(async () =>
        db.delete(asks).where(and(myHiding(uid, game as Game), inArray(asks.b, them))),
      )
      return json(yield* Effect.promise(() => found(uid, game as Game)))
    }),
  ),

  route(
    'POST',
    '/api/asks/:id',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const { id = '' } = yield* params
      const { act, at, name: typed } = yield* bodyOf(Reply, 'act')
      const now = Date.now()
      const ask = yield* Effect.promise(() =>
        db
          .select()
          .from(asks)
          .where(and(eq(asks.id, id), eq(asks.turn, uid), eq(asks.status, 'open'), gt(asks.until, now)))
          .get(),
      )
      if (!ask) return yield* new Refused('gone', 404)
      const { a, b, game } = ask
      const other = a === uid ? b : a
      if (act === 'no') {
        yield* Effect.promise(async () => db.update(asks).set({ status: 'no' }).where(eq(asks.id, id)))
        return ok
      }
      if (yield* Effect.promise(() => standing(uid))) return yield* new Refused('held', 403)
      const typedName = typed === undefined ? null : lateName(game, typed)
      if (typed !== undefined && typedName === null) return yield* new Refused('name', 400)
      const b_name = a === uid ? ask.b_name : typedName
      if (act === 'time') {
        if (!validTime(at)) return yield* new Refused('time', 400)
        yield* Effect.promise(async () =>
          db
            .update(asks)
            .set({ at, turn: other, until: Math.min(at, now + ANSWER_DAYS * DAY), b_name })
            .where(eq(asks.id, id)),
        )
        yield* inBackground(tell([other], { k: 'time', game, at }))
        return ok
      }
      if (act !== 'yes') return yield* new Refused('act', 400)
      const ended = { a_card: null, b_card: null }
      const won = yield* Effect.promise(() =>
        db
          .update(asks)
          .set({ status: 'yes', ...ended })
          .where(and(eq(asks.id, id), eq(asks.status, 'open')))
          .returning({ id: asks.id })
          .get(),
      )
      if (!won) return yield* new Refused('gone', 404)
      const duo = newId()
      yield* Effect.promise(() =>
        db.batch([
          db.insert(duos).values({
            id: duo,
            a,
            b,
            game,
            server: ask.server,
            source: 'search',
            a_name: ask.a_name,
            b_name,
            fit: ask.fit,
            next_at: ask.at,
            next_by: a,
            next_ok: true,
            created_at: now,
            updated_at: now,
          }),
          db
            .update(asks)
            .set({ status: 'closed', ...ended })
            .where(and(eq(asks.game, game), inArray(asks.status, ['open', 'no']), inArray(asks.a, [a, b]))),
        ]),
      )
      yield* inBackground(tell([other], { k: 'yes', game, at: ask.at }))
      return json({ id: duo })
    }),
  ),
])
