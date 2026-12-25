import { and, desc, eq, exists, gt, inArray, isNull, lt, lte, max, ne, notExists, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import * as Effect from 'effect/Effect'
import { addAll, params, route } from 'effect/http/HttpRouter'
import { jsonUnsafe as json } from 'effect/http/HttpServerResponse'
import * as Schema from 'effect/Schema'
import { gameName, isRoom, lateName } from '../shared/games.ts'
import { type DuoView, REPORT_REASONS, SAID, UNNAMED } from '../shared/protocol.ts'
import { LATEST_PLAN_MS } from '../shared/time.ts'
import { adult, player } from './auth.ts'
import { count } from './count.ts'
import { db, includes, newId, partner } from './db.ts'
import { bodyOf, inBackground, ok, Refused } from './http.ts'
import { dismissedBefore } from './people.ts'
import { alertOwner, tell } from './push.ts'
import { answers, duos, invites, reports, users } from './schema.ts'
import { endSearches } from './search.ts'
import { isAlwaysUrgent, sortForReview } from './triage.ts'

const MINUTE = 60_000
const DAY = 1440 * MINUTE
const CRON_EVERY = 30 * MINUTE
const REMIND_AHEAD = 15 * MINUTE
const REPORTS_A_DAY = 10

export async function duoViews(uid: string): Promise<DuoView[]> {
  const invitedBy = alias(users, 'invited_by')
  const lastTouched = sql<number>`MAX(${duos.updated_at}, COALESCE(${duos.next_at}, 0), COALESCE(${answers.created_at}, 0))`
  const rows = await db
    .select({ duo: duos, other: users, invitedBy: invitedBy.handle, again: answers.again })
    .from(duos)
    .innerJoin(users, eq(users.id, partner(duos, uid)))
    .leftJoin(invitedBy, eq(invitedBy.id, duos.via))
    .leftJoin(
      answers,
      and(eq(answers.duo_id, duos.id), eq(answers.session, duos.session), eq(answers.user_id, uid)),
    )
    .where(
      and(
        includes(duos, uid),
        ne(duos.status, 'closed'),
        or(ne(duos.status, 'asked'), eq(duos.a, uid)),
        or(eq(duos.status, 'kept'), gt(lastTouched, Date.now() - DAY)),
      ),
    )
    .orderBy(desc(lastTouched))
    .limit(20)
  return rows
    .filter(({ duo, again }) => duo.status === 'kept' || again !== false)
    .map(({ duo, other, invitedBy, again }) => {
      const [shown, mine] = duo.a === uid ? [duo.b_name, duo.a_name] : [duo.a_name, duo.b_name]
      const asked = duo.status === 'asked'
      return {
        id: duo.id,
        handle: (shown ?? other.handle) || UNNAMED,
        hidden: shown !== null,
        mine,
        game: duo.game,
        server: duo.server,
        profile:
          shown === null && other.provider === 'discord' && !asked
            ? `https://discord.com/users/${other.provider_id}`
            : null,
        session: duo.session,
        via: asked ? (duo.via_name ?? invitedBy) : null,
        status: duo.status === 'kept' || duo.status === 'asked' ? duo.status : again ? 'waiting' : 'playing',
        next: duo.next_at ? { at: duo.next_at, mine: duo.next_by === uid, ok: duo.next_ok } : null,
      }
    })
}

export const remind = Effect.fnUntraced(function* (now: number) {
  const soon = yield* Effect.promise(async () =>
    db
      .select({ a: duos.a, b: duos.b, game: duos.game, at: sql<number>`${duos.next_at}` })
      .from(duos)
      .where(
        and(
          eq(duos.next_ok, true),
          inArray(duos.status, ['kept', 'playing']),
          gt(duos.next_at, now + REMIND_AHEAD),
          lte(duos.next_at, now + REMIND_AHEAD + CRON_EVERY),
        ),
      ),
  )
  yield* Effect.forEach(soon, ({ a, b, game, at }) => tell([a, b], { k: 'soon', game, at }))
})

const mine = Effect.fnUntraced(function* (uid: string) {
  const { id = '' } = yield* params
  const which = and(eq(duos.id, id), includes(duos, uid))
  return yield* Effect.promise(() => db.select().from(duos).where(which).get())
})

const typedName = Schema.optional(Schema.Unknown)
const Invite = Schema.Struct({
  game: Schema.optional(Schema.String),
  server: Schema.optional(Schema.String),
  duo: Schema.optional(Schema.String),
  name: typedName,
})

export const duoRoutes = addAll([
  route(
    'GET',
    '/api/invite/:code',
    Effect.gen(function* () {
      const { code = '' } = yield* params
      const invite = yield* Effect.promise(() =>
        db
          .select({
            handle: sql<string>`COALESCE(${invites.name}, ${users.handle})`,
            game: invites.game,
            server: invites.server,
            trio: sql<number>`${invites.duo_id} IS NOT NULL`,
          })
          .from(invites)
          .innerJoin(users, eq(users.id, invites.user_id))
          .where(and(eq(invites.code, code), gt(invites.expires_at, Date.now())))
          .get(),
      )
      if (invite) count('open', { game: invite.game, server: invite.server })
      return invite ? json(invite) : yield* new Refused('expired', 404)
    }),
  ),

  route(
    'POST',
    '/api/invite',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const body = yield* bodyOf(Invite, 'room')
      const duo =
        body.duo &&
        (yield* Effect.promise(() =>
          db
            .select()
            .from(duos)
            .where(and(eq(duos.id, body.duo!), includes(duos, uid), eq(duos.status, 'kept')))
            .get(),
        ))
      if (body.duo && !duo) return yield* new Refused('duo', 400)
      const { game = '', server = '' } = duo || body
      if (!isRoom(game, server)) return yield* new Refused('room', 400)
      const typed = body.name === undefined ? null : gameName(game, body.name)
      if (body.name !== undefined && !typed) return yield* new Refused('name', 400)
      const name = typed ?? (duo ? (duo.a === uid ? duo.a_name : duo.b_name) : null)
      if (name === '') return yield* new Refused('name', 400)
      const code = newId(8)
      const now = Date.now()
      yield* Effect.promise(() =>
        db.batch([
          db.delete(invites).where(or(eq(invites.user_id, uid), lt(invites.expires_at, now))),
          db.insert(invites).values({
            code,
            user_id: uid,
            game,
            server,
            expires_at: now + DAY,
            duo_id: duo ? duo.id : null,
            name,
          }),
        ]),
      )
      count('invite', { game, server, detail: duo ? 'trio' : 'duo' })
      return json({ code })
    }),
  ),

  route(
    'POST',
    '/api/invite/:code/accept',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const { code = '' } = yield* params
      const body = yield* bodyOf(Schema.Struct({ name: typedName }), 'name')
      const invite = eq(invites.code, code)
      const at = yield* Effect.promise(() =>
        db.select({ game: invites.game }).from(invites).where(invite).get(),
      )
      if (!at) return yield* new Refused('expired', 404)
      const name = body.name === undefined ? null : lateName(at.game, body.name)
      if (body.name !== undefined && name === null) return yield* new Refused('name', 400)
      const now = Date.now()
      const othersDuo = db
        .select({ id: duos.id })
        .from(duos)
        .where(
          and(
            eq(duos.id, invites.duo_id),
            inArray(duos.status, ['kept', 'playing']),
            ne(duos.a, uid),
            ne(duos.b, uid),
          ),
        )
      const inv = yield* Effect.promise(() =>
        db
          .delete(invites)
          .where(
            and(
              invite,
              gt(invites.expires_at, now),
              ne(invites.user_id, uid),
              or(isNull(invites.duo_id), exists(othersDuo)),
            ),
          )
          .returning()
          .get(),
      )
      if (!inv) return yield* new Refused('expired', 404)
      const { game, server } = inv
      const kept =
        inv.duo_id &&
        (yield* Effect.promise(() =>
          db
            .select({ id: duos.id })
            .from(duos)
            .where(
              and(
                eq(duos.status, 'kept'),
                eq(duos.game, game),
                eq(duos.server, server),
                includes(duos, uid),
                includes(duos, inv.user_id),
              ),
            )
            .get(),
        ))
      const id = kept ? kept.id : newId()
      const newDuo = db.insert(duos).values({
        id,
        a: inv.user_id,
        b: uid,
        game,
        server,
        source: 'invite',
        created_at: now,
        updated_at: now,
        a_name: inv.name,
        b_name: name,
      })
      const alreadyMet = alias(duos, 'already_met')
      const third = partner(duos, inv.user_id)
      const introduceThird = db.insert(duos).select(
        db
          .select({
            id: sql<string>`${newId()}`.as('id'),
            a: third.as('a'),
            b: sql<string>`${uid}`.as('b'),
            game: duos.game,
            server: duos.server,
            source: sql<'trio'>`'trio'`.as('source'),
            status: sql<'asked'>`'asked'`.as('status'),
            session: sql<number>`1`.as('session'),
            next_at: sql<null>`NULL`.as('next_at'),
            next_by: sql<null>`NULL`.as('next_by'),
            next_ok: sql<boolean>`0`.as('next_ok'),
            created_at: sql<number>`${now}`.as('created_at'),
            updated_at: sql<number>`${now}`.as('updated_at'),
            via: sql<string>`${inv.user_id}`.as('via'),
            a_name: sql`CASE WHEN ${duos.a} = ${inv.user_id} THEN ${duos.b_name} ELSE ${duos.a_name} END`.as(
              'a_name',
            ),
            b_name: sql`${name}`.as('b_name'),
            via_name: sql`${inv.name}`.as('via_name'),
            fit: sql<null>`NULL`.as('fit'),
          })
          .from(duos)
          .where(
            and(
              eq(duos.id, inv.duo_id ?? ''),
              notExists(
                db
                  .select({ id: alreadyMet.id })
                  .from(alreadyMet)
                  .where(and(includes(alreadyMet, uid), sql`${third} IN (${alreadyMet.a}, ${alreadyMet.b})`)),
              ),
            ),
          ),
      )
      yield* Effect.promise(async () => {
        if (!inv.duo_id) await newDuo
        else if (kept) await introduceThird
        else await db.batch([newDuo, introduceThird])
      })
      return json({ id })
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/meet',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { ok: wants, name: typed } = yield* bodyOf(
        Schema.Struct({ ok: Schema.Unknown, name: typedName }),
        'name',
      )
      const { id = '' } = yield* params
      const duo = yield* mine(uid)
      const name = duo && typed !== undefined ? lateName(duo.game, typed) : null
      if (typed !== undefined && name === null) return yield* new Refused('name', 400)
      const met = yield* Effect.promise(() =>
        db
          .update(duos)
          .set({
            status: wants === true ? 'playing' : 'closed',
            updated_at: Date.now(),
            ...(name !== null && { a_name: name }),
          })
          .where(and(eq(duos.id, id), eq(duos.a, uid), eq(duos.status, 'asked')))
          .returning({ id: duos.id })
          .get(),
      )
      return met ? ok : yield* new Refused('duo', 404)
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/name',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { name: typed } = yield* bodyOf(Schema.Struct({ name: typedName }), 'name')
      const duo = yield* mine(uid)
      if (!duo) return yield* new Refused('duo', 404)
      const name = typed === undefined ? null : gameName(duo.game, typed)
      if (typed !== undefined && !name) return yield* new Refused('name', 400)
      const own = duo.a === uid ? duos.a_name : duos.b_name
      const set = duo.a === uid ? { a_name: name } : { b_name: name }
      yield* Effect.promise(async () =>
        db
          .update(duos)
          .set(set)
          .where(and(eq(duos.id, duo.id), eq(own, ''))),
      )
      return ok
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/reveal',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { id = '' } = yield* params
      const shown = yield* Effect.promise(() =>
        db
          .update(duos)
          .set({
            a_name: sql`CASE WHEN ${duos.a} = ${uid} THEN NULL ELSE ${duos.a_name} END`,
            b_name: sql`CASE WHEN ${duos.b} = ${uid} THEN NULL ELSE ${duos.b_name} END`,
          })
          .where(and(eq(duos.id, id), includes(duos, uid), eq(duos.status, 'kept')))
          .returning({ id: duos.id })
          .get(),
      )
      return shown ? ok : yield* new Refused('duo', 404)
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/answer',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { again } = yield* bodyOf(Schema.Struct({ again: Schema.Boolean }), 'duo', 404)
      const duo = yield* mine(uid)
      if (duo?.status !== 'playing') return yield* new Refused('duo', 404)
      const now = Date.now()
      yield* Effect.promise(async () => {
        await db
          .insert(answers)
          .values({
            duo_id: duo.id,
            session: duo.session,
            user_id: uid,
            about: duo.a === uid ? duo.b : duo.a,
            again,
            created_at: now,
          })
          .onConflictDoNothing()
        const yes = await db.$count(
          answers,
          and(eq(answers.duo_id, duo.id), eq(answers.session, duo.session), eq(answers.again, true)),
        )
        if (yes === 2)
          await db.batch([
            db
              .update(duos)
              .set({ status: 'kept', next_at: null, next_by: null, next_ok: false, updated_at: now })
              .where(eq(duos.id, duo.id)),
            ...endSearches([duo.a, duo.b], duo.game),
          ])
      })
      return ok
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/tags',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { id = '' } = yield* params
      const { tags } = yield* bodyOf(Schema.Struct({ tags: Schema.optional(Schema.Unknown) }), 'duo', 404)
      const list = SAID.filter((x) => Array.isArray(tags) && tags.includes(x))
      const own = and(eq(answers.duo_id, id), eq(answers.user_id, uid))
      const latest = db
        .select({ session: max(answers.session) })
        .from(answers)
        .where(own)
      const answer = yield* Effect.promise(() =>
        db
          .update(answers)
          .set({ tags: list })
          .where(and(own, eq(answers.session, latest)))
          .returning({ duo_id: answers.duo_id })
          .get(),
      )
      return answer ? ok : yield* new Refused('duo', 404)
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/next',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { at } = yield* bodyOf(Schema.Struct({ at: Schema.Int }), 'time')
      const duo = yield* mine(uid)
      if (duo?.status !== 'kept' || at < Date.now() || at > Date.now() + LATEST_PLAN_MS)
        return yield* new Refused('time', 400)
      const agreed = duo.next_at === at && duo.next_by !== uid
      yield* Effect.promise(async () =>
        db
          .update(duos)
          .set({
            next_at: at,
            next_by: agreed ? duo.next_by : uid,
            next_ok: agreed,
            updated_at: Date.now(),
          })
          .where(eq(duos.id, duo.id)),
      )
      return ok
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/start',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const duo = yield* mine(uid)
      if (duo?.status !== 'kept') return yield* new Refused('duo', 404)
      yield* Effect.promise(async () =>
        db
          .update(duos)
          .set({
            status: 'playing',
            session: sql`${duos.session} + 1`,
            next_at: null,
            next_by: null,
            next_ok: false,
            updated_at: Date.now(),
          })
          .where(and(eq(duos.id, duo.id), eq(duos.status, 'kept'))),
      )
      return ok
    }),
  ),

  route(
    'POST',
    '/api/duos/:id/report',
    Effect.gen(function* () {
      const { id: uid } = yield* player
      const { reason, note = '' } = yield* bodyOf(
        Schema.Struct({
          reason: Schema.Literals(REPORT_REASONS),
          note: Schema.optional(Schema.String),
        }),
        'report',
      )
      const duo = yield* mine(uid)
      if (!duo || duo.status === 'asked') return yield* new Refused('report', 400)
      const today = and(eq(reports.reporter, uid), gt(reports.created_at, Date.now() - DAY))
      if ((yield* Effect.promise(() => db.$count(reports, today))) >= REPORTS_A_DAY)
        return yield* new Refused('slow', 429)
      const text = note.slice(0, 280)
      const target = duo.a === uid ? duo.b : duo.a
      const session = duo.status === 'kept' ? duo.session + 1 : duo.session
      const id = newId()
      const now = Date.now()
      yield* Effect.promise(() =>
        db.batch([
          db.insert(reports).values({
            id,
            duo_id: duo.id,
            reporter: uid,
            target,
            reason,
            note: text,
            urgent: Number(isAlwaysUrgent(reason)),
            created_at: now,
            repeat: dismissedBefore({ reporter: uid, target, reason }),
          }),
          ...(duo.status === 'kept'
            ? [
                db
                  .update(duos)
                  .set({
                    status: 'playing',
                    session,
                    next_at: null,
                    next_by: null,
                    next_ok: false,
                    updated_at: now,
                  })
                  .where(eq(duos.id, duo.id)),
              ]
            : []),
          db
            .insert(answers)
            .values({ duo_id: duo.id, session, user_id: uid, about: target, again: false, created_at: now })
            .onConflictDoUpdate({
              target: [answers.duo_id, answers.session, answers.user_id],
              set: { again: false },
            }),
        ]),
      )
      if (isAlwaysUrgent(reason)) yield* inBackground(alertOwner)
      yield* inBackground(
        Effect.gen(function* () {
          const { category, urgent } = yield* sortForReview(reason, text)
          yield* Effect.promise(async () =>
            db
              .update(reports)
              .set({ triage: category, urgent: Number(urgent) })
              .where(eq(reports.id, id)),
          )
          if (urgent && !isAlwaysUrgent(reason)) yield* alertOwner
        }),
      )
      return ok
    }),
  ),
])
