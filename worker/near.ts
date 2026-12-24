import { and, desc, eq, gt, isNull, lt, lte, ne, notExists, notInArray, or, sql } from 'drizzle-orm'
import type { Mode } from '../shared/games.ts'
import { common, compare, misses, score, type Seeker } from '../shared/match.ts'
import type { Drop, Said, Seen } from '../shared/protocol.ts'
import { alsoFree, freeTimes, suggest } from '../shared/time.ts'
import { db, includes, inList, partner } from './db.ts'
import { likesOf, saidOf } from './facts.ts'
import { DAYS_APART_AFTER_ASKING, heldPlayers } from './people.ts'
import { NOTHING } from './read.ts'
import { asks, duos, reads, searches, users } from './schema.ts'

const DAY = 86_400_000
const POOL = 300
const CHECKED_AT_ONCE = 10
const MOST_FOR_LIKES = 0.08
export const MAX_ASKS = 3

export type Row = typeof searches.$inferSelect
type Read = { seen: Seen; points: number }
type Plan = { row: Row; play: Mode; lost: Drop[]; hours: number[] }
export type Match = Plan & { value: number; suits: number; mine: Seen; theirs: Seen }
export type Near = {
  me: Row
  self: Seeker
  plans: Plan[]
  /** Someone is here, but their language, role, platform or rank can never go with mine. */
  othersDiffer: boolean
  /** Someone I hid can still see me and ask me. If I left their list, they would know. */
  hid: Set<string>
  mine: Map<string, Read>
  theirs: Map<string, Read>
  /** `null` is someone nobody may ask now. Who is missing was not looked up yet. */
  known: Map<string, { recentAsks: number; said: Said[] } | null>
}

export const seeker = (r: Row, said: Said[] = [], likes: Said[] = []): Seeker => ({
  ...r,
  joinedAt: 0,
  avoid: [],
  said,
  likes,
})

/** D1 bills every row it reads, so this reads each search in the room once. `best` looks up the rest for a few. */
export async function lookAround(me: Row, only?: string): Promise<Near> {
  const now = Date.now()
  const uid = me.user_id
  const [[rows, mine, theirs, met, between], said, likes] = await Promise.all([
    db.batch([
      db
        .select()
        .from(searches)
        .where(
          and(
            eq(searches.game, me.game),
            eq(searches.server, me.server),
            gt(searches.expires_at, now),
            ne(searches.user_id, uid),
            only === undefined ? undefined : eq(searches.id, only),
          ),
        )
        .orderBy(desc(searches.seen_at))
        .limit(POOL),
      db.select().from(reads).where(eq(reads.reader, me.id)),
      db.select().from(reads).where(eq(reads.other, me.id)),
      db
        .select({ id: partner(duos, uid) })
        .from(duos)
        .where(includes(duos, uid)),
      db
        .select({
          id: partner(asks, uid).as('them'),
          a: asks.a,
          game: asks.game,
          status: asks.status,
        })
        .from(asks)
        .where(and(includes(asks, uid), gt(asks.created_at, now - DAYS_APART_AFTER_ASKING * DAY))),
    ]),
    saidOf([uid]),
    likesOf(uid),
  ])
  const apart = new Set([...met, ...between.filter((k) => k.status !== 'skip')].map((x) => x.id))
  const mySkips = between.filter((k) => k.status === 'skip' && k.a === uid && k.game === me.game)
  const self = seeker(me, said.get(uid), likes)
  const times = freeTimes(me, now)
  const others = rows.filter((row) => !apart.has(row.user_id))
  const plans = others.flatMap((row): Plan[] => {
    const other = seeker(row)
    const open = { ...self, filters: {} }
    const inMyMode = common(me, open, other, now)
    const play = inMyMode ?? common(me, { ...open, mode: 'any' }, other, now)
    if (!play) return []
    const hours = alsoFree(times, row)
    const lost: Drop[] = misses(self.filters, other)
    if (!inMyMode) lost.push('mode')
    if (!suggest(hours, me, row).length) lost.push('when')
    return [{ row, play, lost, hours }]
  })
  return {
    me,
    self,
    plans,
    othersDiffer: plans.length < others.length,
    hid: new Set(mySkips.map((x) => x.id)),
    mine: new Map(mine.map((r) => [r.other, r])),
    theirs: new Map(theirs.map((r) => [r.reader, r])),
    known: new Map(),
  }
}

async function lookUp(near: Near, rows: Row[]) {
  const unknown = rows.filter((r) => !near.known.has(r.id))
  if (!unknown.length) return
  const now = Date.now()
  const tooManyOpen = and(eq(asks.b, searches.user_id), eq(asks.status, 'open'), gt(asks.until, now))
  const leftUnanswered = and(
    eq(asks.turn, searches.user_id),
    eq(asks.status, 'open'),
    lte(asks.until, now),
    gt(asks.created_at, searches.seen_at),
  )
  const playingNow = db
    .select({ id: duos.id })
    .from(duos)
    .where(
      and(
        or(eq(duos.a, searches.user_id), eq(duos.b, searches.user_id)),
        eq(duos.game, searches.game),
        eq(duos.status, 'playing'),
        sql`MAX(${duos.updated_at}, COALESCE(${duos.next_at}, 0)) > ${now - DAY}`,
      ),
    )
  const [free, said] = await Promise.all([
    db
      .select({
        id: searches.id,
        recentAsks: db.$count(
          asks,
          and(eq(asks.b, searches.user_id), ne(asks.status, 'skip'), gt(asks.created_at, now - 7 * DAY)),
        ),
      })
      .from(searches)
      .innerJoin(users, eq(users.id, searches.user_id))
      .where(
        and(
          inList(
            searches.id,
            unknown.map((r) => r.id),
          ),
          isNull(users.banned_at),
          notInArray(searches.user_id, heldPlayers()),
          lt(db.$count(asks, tooManyOpen), MAX_ASKS),
          lt(db.$count(asks, leftUnanswered), 2),
          notExists(playingNow),
        ),
      ),
    saidOf(unknown.map((r) => r.user_id)),
  ])
  for (const r of unknown) {
    const recentAsks = free.find((x) => x.id === r.id)?.recentAsks
    near.known.set(r.id, recentAsks === undefined ? null : { recentAsks, said: said.get(r.user_id) ?? [] })
  }
}

function valued(near: Near, plan: Plan): Match {
  const { me, self } = near
  const { row, hours } = plan
  const { recentAsks = 0, said = [] } = near.known.get(row.id) ?? {}
  const [mine, theirs] = [near.mine.get(row.id), near.theirs.get(row.id)]
  const other = seeker(row, said)
  const fit = (reader: string) => (reader === me.id ? mine : theirs)?.points ?? 0
  return {
    ...plan,
    value: score(self, other, fit) + 0.2 * Math.min(1, hours.length / 12) - 0.06 * recentAsks,
    suits: compare(self, other, fit).style,
    mine: mine?.seen ?? NOTHING,
    theirs: theirs?.seen ?? NOTHING,
  }
}

export const fits = (p: Plan) => !p.lost.length
export const inOrder = (a: Match, b: Match) =>
  a.lost.length - b.lost.length ||
  Number(a.mine.no.length > 0) - Number(b.mine.no.length > 0) ||
  b.value - a.value ||
  b.row.seen_at - a.row.seen_at

/** Looking someone up can only lower their value, or raise it by what I like. So it stops when nobody left can be better. */
export async function best(near: Near, most: number, wanted: (p: Plan) => boolean) {
  const left = near.plans
    .filter(wanted)
    .map((p) => valued(near, p))
    .sort(inOrder)
  const maybe = near.self.likes.length ? MOST_FOR_LIKES : 0
  const found: Match[] = []
  while (left.length) {
    const [next, last] = [left[0], found[most - 1]]
    if (last && inOrder({ ...next, value: next.value + maybe }, last) >= 0) break
    const some = left.splice(0, CHECKED_AT_ONCE)
    await lookUp(
      near,
      some.map((p) => p.row),
    )
    found.push(...some.filter((p) => near.known.get(p.row.id)).map((p) => valued(near, p)))
    found.sort(inOrder)
  }
  return found.slice(0, most)
}
