import { env } from 'cloudflare:workers'
import { and, desc, eq, gt, inArray, isNotNull, ne, or, type SQL, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import * as Effect from 'effect/Effect'
import { addAll, middleware, params, route } from 'effect/http/HttpRouter'
import { jsonUnsafe as json } from 'effect/http/HttpServerResponse'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import { type AdminView, URGENT_CONTACT } from '../shared/protocol.ts'
import { player } from './auth.ts'
import { db, includes } from './db.ts'
import { bodyOf, ok, Refused } from './http.ts'
import { block, leaveSearch, markRepeats, scrambledLoginOf } from './people.ts'
import { ownerSaw } from './push.ts'
import { answers, blocked, duos, messages, reports, users } from './schema.ts'

const WEEK = 7 * 86_400_000
const compared = (key: string) => sql`json_extract(fit, ${`$.${key}`})`
const SPLITS: Record<string, SQL> = {
  'All pairs': sql`true`,
  'Rank 0 or 1 apart': sql`${compared('gap')} <= 1`,
  'Rank 2 or more apart': sql`${compared('gap')} >= 2`,
  'Same mic setting': sql`${compared('mic')} = 1`,
  'Different mic setting': sql`${compared('mic')} = 0`,
  'Same first language': sql`${compared('lang')} = 1`,
  'Different first language': sql`${compared('lang')} = 0`,
  'What they asked for fits': sql`${compared('style')} > 0`,
  'Nothing known about fit': sql`${compared('style')} = 0`,
  'What they asked for clashes': sql`${compared('style')} < 0`,
  'Met in the live queue': sql`source = 'queue'`,
  'Met through a search': sql`source = 'search'`,
}

export const isOwner = (user: typeof users.$inferSelect) =>
  user.provider === 'discord' && !!env.OWNER_DISCORD_ID && user.provider_id === env.OWNER_DISCORD_ID

export async function openCount() {
  const [open, unread] = await Promise.all([
    db.$count(reports, eq(reports.cleared, false)),
    db.$count(messages, eq(messages.done, false)),
  ])
  return open + unread
}

async function view(): Promise<AdminView> {
  const sender = alias(users, 'sender')
  const other = alias(reports, 'other')
  const thisWeek = gt(duos.created_at, Date.now() - WEEK)
  const urgent = sql<number>`COALESCE(${reports.urgent}, 0)`
  const answeredByBoth = db
    .select({ fit: duos.fit, source: duos.source, kept: sql`SUM(${answers.again}) = 2`.as('kept') })
    .from(duos)
    .innerJoin(answers, and(eq(answers.duo_id, duos.id), eq(answers.session, 1)))
    .where(and(inArray(duos.source, ['queue', 'search']), isNotNull(duos.fit)))
    .groupBy(duos.id)
    .having(sql`COUNT(*) = 2`)
    .as('answered')
  const splits = Object.fromEntries(
    Object.entries(SPLITS).map(([name, where]) => [
      name,
      {
        n: sql<number>`COUNT(CASE WHEN ${where} THEN 1 END)`,
        kept: sql<number>`COUNT(CASE WHEN ${where} AND kept THEN 1 END)`,
      },
    ]),
  )
  const [open, letters, banned, players, met, kept, [lasting]] = await Promise.all([
    db
      .select({
        id: reports.id,
        reason: reports.reason,
        note: reports.note,
        triage: reports.triage,
        urgent,
        hold: reports.hold,
        at: reports.created_at,
        target: reports.target,
        handle: users.handle,
        name: sql<
          string | null
        >`CASE WHEN ${duos.a} = ${reports.target} THEN ${duos.a_name} ELSE ${duos.b_name} END`,
        banned: sql<number>`${users.banned_at} IS NOT NULL`,
        sender: sender.handle,
        source: duos.source,
        game: duos.game,
        people: sql<number>`(SELECT COUNT(DISTINCT ${other.reporter}) FROM ${reports} ${other} WHERE ${other.target} = ${reports.target} AND ${other.cleared} = 0)`,
      })
      .from(reports)
      .leftJoin(users, eq(users.id, reports.target))
      .leftJoin(sender, eq(sender.id, reports.reporter))
      .leftJoin(duos, eq(duos.id, reports.duo_id))
      .where(eq(reports.cleared, false))
      .orderBy(desc(urgent), desc(reports.created_at))
      .limit(100),
    db
      .select({
        id: messages.id,
        kind: messages.kind,
        body: messages.body,
        reply: messages.reply,
        at: messages.created_at,
        handle: users.handle,
      })
      .from(messages)
      .leftJoin(users, eq(users.id, messages.user_id))
      .where(eq(messages.done, false))
      .orderBy(desc(eq(messages.kind, URGENT_CONTACT)), messages.created_at)
      .limit(100),
    db
      .select({ id: users.id, handle: users.handle, at: sql<number>`${users.banned_at}` })
      .from(users)
      .where(isNotNull(users.banned_at))
      .orderBy(desc(users.banned_at))
      .limit(100),
    db.$count(users),
    db.$count(duos, thisWeek),
    db.$count(duos, and(thisWeek, or(eq(duos.status, 'kept'), gt(duos.session, 1)))),
    db.select(splits).from(answeredByBoth),
  ])
  return {
    reports: open,
    messages: letters,
    banned,
    stats: { users: players, pairs: met, kept },
    lasting: Object.entries(lasting).map(([name, count]) => ({ name, ...count })),
  }
}

const ownerOnly = middleware((page) =>
  Effect.gen(function* () {
    if (!isOwner(yield* player)) return yield* new Refused('missing', 404)
    return yield* page
  }),
).layer

export const adminRoutes = addAll([
  route(
    'GET',
    '/api/admin',
    Effect.gen(function* () {
      const { id } = yield* player
      const seen = yield* Effect.promise(view)
      yield* Effect.promise(async () => ownerSaw(id))
      return json(seen)
    }),
  ),

  route(
    'POST',
    '/api/admin/report/:id',
    Effect.gen(function* () {
      const { id = '' } = yield* params
      const { act } = yield* bodyOf(Schema.Struct({ act: Schema.String }), 'act')
      const report = eq(reports.id, id)
      const found = yield* Effect.promise(() =>
        db
          .select({ reporter: reports.reporter, target: reports.target, reason: reports.reason })
          .from(reports)
          .where(report)
          .get(),
      )
      if (!found) return yield* new Refused('missing', 404)
      const { target } = found
      const update = (set: Partial<typeof reports.$inferInsert> | { hold: SQL }) =>
        Effect.promise(async () => db.update(reports).set(set).where(report))
      if (act === 'warn') yield* update({ cleared: true, upheld_at: Date.now() })
      else if (act === 'clear')
        yield* Effect.promise(() =>
          db.batch([db.update(reports).set({ cleared: true }).where(report), markRepeats(found)]),
        )
      else if (act === 'hold') yield* update({ hold: sql`1 - ${reports.hold}` })
      else if (act === 'ban')
        yield* Effect.promise(async () => {
          const key = await scrambledLoginOf(target)
          await db.batch([
            db.update(users).set({ banned_at: Date.now() }).where(eq(users.id, target)),
            db.update(reports).set({ cleared: true }).where(eq(reports.target, target)),
            ...leaveSearch(target),
            db
              .update(duos)
              .set({ status: 'closed', updated_at: Date.now() })
              .where(and(includes(duos, target), ne(duos.status, 'closed'))),
            ...(key ? [block(key, 'banned')] : []),
          ])
        })
      else return yield* new Refused('act', 400)
      return ok
    }),
  ),

  route(
    'POST',
    '/api/admin/unban/:id',
    Effect.gen(function* () {
      const { id = '' } = yield* params
      const key = yield* Effect.promise(() => scrambledLoginOf(id))
      if (!key) return yield* new Refused('missing', 404)
      yield* Effect.promise(() =>
        db.batch([
          db.delete(blocked).where(eq(blocked.id, key)),
          db.update(users).set({ banned_at: null }).where(eq(users.id, id)),
        ]),
      )
      return ok
    }),
  ),

  route(
    'POST',
    '/api/admin/message/:id',
    Effect.gen(function* () {
      const { id = '' } = yield* params
      yield* Effect.promise(async () => db.update(messages).set({ done: true }).where(eq(messages.id, id)))
      return ok
    }),
  ),
]).pipe(Layer.provide(ownerOnly))
