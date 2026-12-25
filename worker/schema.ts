import { index, integer, primaryKey, real, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import type { Game, Lang, Mode, Platform } from '../shared/games.ts'
import type { compare, Filters } from '../shared/match.ts'
import type { ContactKind, OfferCard, ReportReason, Said, Seen } from '../shared/protocol.ts'
import type { Span } from '../shared/time.ts'
import type { Note } from './push.ts'

type Compared = ReturnType<typeof compare> & { yes?: number; hours?: number }
export type Card = Omit<OfferCard, 'record' | 'said' | 'since' | 'flags'>

export const users = sqliteTable(
  'users',
  {
    id: text().primaryKey(),
    provider: text({ enum: ['discord', 'dev'] }).notNull(),
    provider_id: text().notNull(),
    handle: text().notNull(),
    created_at: integer().notNull(),
    adult_at: integer(),
    seen_at: integer(),
    banned_at: integer(),
  },
  (t) => [unique().on(t.provider, t.provider_id)],
)

export const duos = sqliteTable(
  'duos',
  {
    id: text().primaryKey(),
    a: text().notNull(),
    b: text().notNull(),
    game: text().$type<Game>().notNull(),
    server: text().notNull(),
    source: text({ enum: ['queue', 'search', 'invite', 'trio'] }).notNull(),
    status: text({ enum: ['asked', 'playing', 'kept', 'closed'] })
      .notNull()
      .default('playing'),
    session: integer().notNull().default(1),
    next_at: integer(),
    next_by: text(),
    next_ok: integer({ mode: 'boolean' }).notNull().default(false),
    created_at: integer().notNull(),
    updated_at: integer().notNull(),
    via: text(),
    a_name: text(),
    b_name: text(),
    via_name: text(),
    fit: text({ mode: 'json' }).$type<Compared>(),
  },
  (t) => [index('duos_a').on(t.a, t.updated_at), index('duos_b').on(t.b, t.updated_at)],
)

export const answers = sqliteTable(
  'answers',
  {
    duo_id: text().notNull(),
    session: integer().notNull(),
    user_id: text().notNull(),
    about: text().notNull(),
    again: integer({ mode: 'boolean' }).notNull(),
    created_at: integer().notNull(),
    tags: text({ mode: 'json' }).$type<Said[]>(),
  },
  (t) => [primaryKey({ columns: [t.duo_id, t.session, t.user_id] }), index('answers_about').on(t.about)],
)

export const invites = sqliteTable('invites', {
  code: text().primaryKey(),
  user_id: text().notNull(),
  game: text().$type<Game>().notNull(),
  server: text().notNull(),
  expires_at: integer().notNull(),
  duo_id: text(),
  name: text(),
})

export const reports = sqliteTable(
  'reports',
  {
    id: text().primaryKey(),
    duo_id: text().notNull(),
    reporter: text().notNull(),
    target: text().notNull(),
    reason: text().$type<ReportReason>().notNull(),
    note: text().notNull().default(''),
    triage: text(),
    urgent: integer(),
    cleared: integer({ mode: 'boolean' }).notNull().default(false),
    created_at: integer().notNull(),
    hold: integer().notNull().default(0),
    upheld_at: integer(),
    /** A person already dismissed this from the same sender about the same player. */
    repeat: integer({ mode: 'boolean' }).notNull().default(false),
  },
  (t) => [index('reports_target').on(t.target)],
)

export const blocked = sqliteTable('blocked', {
  id: text().primaryKey(),
  reason: text({ enum: ['banned', 'minor'] }).notNull(),
  created_at: integer().notNull(),
})

export const messages = sqliteTable('messages', {
  id: text().primaryKey(),
  kind: text().$type<ContactKind>().notNull(),
  body: text().notNull(),
  reply: text().notNull().default(''),
  user_id: text(),
  done: integer({ mode: 'boolean' }).notNull().default(false),
  created_at: integer().notNull(),
})

export const searches = sqliteTable(
  'searches',
  {
    id: text().primaryKey(),
    user_id: text().notNull(),
    game: text().$type<Game>().notNull(),
    server: text().notNull(),
    mode: text().$type<Mode>().notNull(),
    rank: integer(),
    role: text().notNull(),
    lang: text().$type<Lang>().notNull(),
    mic: integer({ mode: 'boolean' }).notNull(),
    hide: integer({ mode: 'boolean' }).notNull(),
    text: text().notNull(),
    /** The six parts of the week that the page saved before `week`. Now always empty. */
    hours: text({ mode: 'json' }).$type<[]>().notNull(),
    tz: text().notNull(),
    asks: text({ mode: 'json' }).$type<string[]>(),
    skip: text({ mode: 'json' }).$type<string[]>(),
    expires_at: integer().notNull(),
    seen_at: integer().notNull(),
    told_at: integer().notNull().default(0),
    week: text({ mode: 'json' }).$type<Span[]>().notNull().default([]),
    filters: text({ mode: 'json' }).$type<Filters>().notNull().default({}),
    platform: text().$type<Platform>(),
    langs: text({ mode: 'json' }).$type<Lang[]>().notNull().default([]),
  },
  (t) => [unique().on(t.user_id, t.game), index('searches_room').on(t.game, t.server, t.seen_at)],
)

export const reads = sqliteTable(
  'reads',
  {
    reader: text().notNull(),
    other: text().notNull(),
    seen: text({ mode: 'json' }).$type<Seen>().notNull(),
    points: real().notNull(),
  },
  (t) => [primaryKey({ columns: [t.reader, t.other] }), index('reads_other').on(t.other)],
)

export const asks = sqliteTable(
  'asks',
  {
    id: text().primaryKey(),
    a: text().notNull(),
    b: text().notNull(),
    game: text().$type<Game>().notNull(),
    server: text().notNull(),
    play: text().$type<Mode>().notNull(),
    a_name: text(),
    b_name: text(),
    at: integer().notNull(),
    turn: text().notNull(),
    status: text({ enum: ['open', 'no', 'yes', 'skip', 'closed'] })
      .notNull()
      .default('open'),
    until: integer().notNull(),
    a_card: text({ mode: 'json' }).$type<Card>(),
    b_card: text({ mode: 'json' }).$type<Card>(),
    fit: text({ mode: 'json' }).$type<Compared>(),
    created_at: integer().notNull(),
  },
  (t) => [
    index('asks_a').on(t.a, t.created_at),
    index('asks_b').on(t.b, t.created_at),
    index('asks_turn').on(t.turn, t.created_at),
  ],
)

export const push = sqliteTable(
  'push',
  {
    endpoint: text().primaryKey(),
    user_id: text().notNull(),
    note: text({ mode: 'json' }).$type<Note>(),
    created_at: integer().notNull(),
  },
  (t) => [index('push_user').on(t.user_id)],
)

export const ai_uses = sqliteTable(
  'ai_uses',
  { day: text().notNull(), id: text().notNull(), n: integer().notNull() },
  (t) => [primaryKey({ columns: [t.day, t.id] })],
)
