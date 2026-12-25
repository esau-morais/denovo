import { env } from 'cloudflare:workers'
import { and, eq, gt, inArray, isNotNull, isNull, lt, ne, not, or, type SQL, sql } from 'drizzle-orm'
import { db, includes } from './db.ts'
import {
  ai_uses,
  answers,
  asks,
  blocked,
  duos,
  invites,
  messages,
  push,
  reads,
  reports,
  searches,
  users,
} from './schema.ts'

const DAY = 86_400_000
const REPORTERS_TO_HOLD = 3
export const DAYS_APART_AFTER_ASKING = 30
const PROMISED_DAYS = {
  asks: DAYS_APART_AFTER_ASKING + 14,
  messages: 182,
  reports: 365,
  minors: 365,
  idlePlayers: 730,
}

const waitsForReview = sql<number>`SUM(${reports.reason} = 'minor') > 0
  OR COUNT(DISTINCT CASE WHEN ${duos.source} IN ('queue', 'search') THEN ${reports.reporter} END) >= ${REPORTERS_TO_HOLD}`
const openReports = () =>
  and(
    eq(reports.cleared, false),
    or(eq(reports.reason, 'minor'), gt(reports.created_at, Date.now() - 30 * DAY)),
    eq(reports.repeat, false),
  )
const holdsPlayerUntilReview = and(
  eq(reports.reason, 'minor'),
  eq(reports.cleared, false),
  inArray(reports.target, db.select({ id: users.id }).from(users)),
)!

type Report = Pick<typeof reports.$inferSelect, 'reporter' | 'target' | 'reason'>
const fromTo = ({ reporter, target }: Report) =>
  and(eq(reports.reporter, reporter), eq(reports.target, target))

/** A first report that someone may be under 18 is new, whatever else this sender reported before. */
export const dismissedBefore = (report: Report) =>
  sql<boolean>`EXISTS ${db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        fromTo(report),
        report.reason === 'minor' ? eq(reports.reason, 'minor') : undefined,
        or(eq(reports.repeat, true), and(eq(reports.cleared, true), isNull(reports.upheld_at))),
      ),
    )}`

/** Stays true after the dismissed report itself is deleted, with its sender's account or for its age. */
export const markRepeats = (dismissed: Report) =>
  db
    .update(reports)
    .set({ repeat: true })
    .where(
      and(
        fromTo(dismissed),
        eq(reports.cleared, false),
        dismissed.reason === 'minor' ? undefined : ne(reports.reason, 'minor'),
      ),
    )

export const heldPlayers = () =>
  db
    .select({ id: reports.target })
    .from(reports)
    .leftJoin(duos, eq(duos.id, reports.duo_id))
    .where(openReports())
    .groupBy(reports.target)
    .having(waitsForReview)

export async function standing(uid: string): Promise<'' | 'held' | 'banned'> {
  const [[user], [review]] = await db.batch([
    db.select({ banned_at: users.banned_at }).from(users).where(eq(users.id, uid)),
    db
      .select({ held: waitsForReview.as('held') })
      .from(reports)
      .leftJoin(duos, eq(duos.id, reports.duo_id))
      .where(and(eq(reports.target, uid), openReports())),
  ])
  return user?.banned_at ? 'banned' : review.held ? 'held' : ''
}

export async function scrambledLogin(provider: string, providerId: string) {
  const enc = new TextEncoder()
  const hmac = { name: 'HMAC', hash: 'SHA-256' }
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), hmac, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`block:${provider}:${providerId}`))
  return new Uint8Array(mac).toHex()
}

export async function scrambledLoginOf(uid: string) {
  const user = await db.select().from(users).where(eq(users.id, uid)).get()
  return user && scrambledLogin(user.provider, user.provider_id)
}

export const block = (id: string, reason: 'banned' | 'minor') => {
  const latest = { reason, created_at: Date.now() }
  return db
    .insert(blocked)
    .values({ id, ...latest })
    .onConflictDoUpdate({ target: blocked.id, set: latest })
}

export const dropSearches = (which: SQL | undefined) => {
  const gone = db.select({ id: searches.id }).from(searches).where(which)
  return [
    db.delete(reads).where(or(inArray(reads.reader, gone), inArray(reads.other, gone))),
    db.delete(searches).where(which),
  ] as const
}

export const leaveSearch = (uid: string) =>
  [...dropSearches(eq(searches.user_id, uid)), db.delete(asks).where(includes(asks, uid))] as const

export const removal = (uid: string) =>
  [
    db.delete(answers).where(or(eq(answers.user_id, uid), eq(answers.about, uid))),
    db.delete(invites).where(eq(invites.user_id, uid)),
    db
      .delete(reports)
      .where(and(eq(reports.reporter, uid), eq(reports.hold, 0), not(holdsPlayerUntilReview))),
    db.delete(duos).where(includes(duos, uid)),
    db.update(duos).set({ via: null }).where(eq(duos.via, uid)),
    db.update(messages).set({ user_id: null }).where(eq(messages.user_id, uid)),
    ...leaveSearch(uid),
    db.delete(push).where(eq(push.user_id, uid)),
    db.delete(ai_uses).where(eq(ai_uses.id, uid)),
    db.delete(users).where(eq(users.id, uid)),
  ] as const

export async function cleanup() {
  const now = Date.now()
  const ago = (days: number) => now - days * DAY
  await db.batch([
    db.delete(invites).where(lt(invites.expires_at, now)),
    ...dropSearches(lt(searches.expires_at, now)),
    db
      .update(asks)
      .set({ a_card: null, b_card: null })
      .where(and(lt(asks.until, now), isNotNull(asks.a_card))),
    db.delete(asks).where(lt(asks.created_at, ago(PROMISED_DAYS.asks))),
    db.delete(ai_uses).where(lt(ai_uses.day, new Date(ago(1)).toISOString().slice(0, 10))),
    db.delete(messages).where(lt(messages.created_at, ago(PROMISED_DAYS.messages))),
    db
      .delete(reports)
      .where(
        and(
          eq(reports.hold, 0),
          lt(reports.created_at, ago(PROMISED_DAYS.reports)),
          not(holdsPlayerUntilReview),
        ),
      ),
    db
      .delete(blocked)
      .where(and(eq(blocked.reason, 'minor'), lt(blocked.created_at, ago(PROMISED_DAYS.minors)))),
  ])
  const idle = await db
    .select({ id: users.id })
    .from(users)
    .where(lt(sql`COALESCE(${users.seen_at}, ${users.created_at})`, ago(PROMISED_DAYS.idlePlayers)))
    .limit(100)
  for (const { id } of idle) await db.batch(removal(id))
}
