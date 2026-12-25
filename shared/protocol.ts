import type { Game, GAMES, Lang, Mode, Platform } from './games.ts'
import type { Filters } from './match.ts'
import type { Span } from './time.ts'

export const SAID = ['calm', 'talks', 'leads', 'quiet', 'loud', 'angry', 'left'] as const
export const RED_FLAGS: readonly Said[] = ['angry', 'left']
export type Said = (typeof SAID)[number]

export type Seen = { yes: string[]; no: string[]; open: string[]; points: number }

export type NameKind = (typeof GAMES)[Game]['nameKind']
export type Record_ = { again: number; total: number } | null
export type Prefs = {
  game: Game
  server: string
  mode: Mode
  rank: number | null
  role: string
  langs: Lang[]
  mic: boolean
  hide: boolean
  names: Partial<Record<NameKind, string>>
  text: string
  week: Span[]
  platform: Platform | null
  live: boolean
}
export type Facts = {
  record: Record_
  said: Said[]
  since: { days: number } | { year: number } | null
  flags: ReportReason[]
}
export type Asked = Omit<Seen, 'points'> & { back: number }
export type OfferCard = {
  hidden: boolean
  rank: number | null
  role: string
  mic: boolean
  /** Only the ones both speak. The rest could tell where someone is from. */
  langs: Lang[]
} & Asked &
  Facts

export type ServerMsg =
  | { t: 'count'; n: number }
  | { t: 'offer'; id: string; other: OfferCard; play: Mode; until: number }
  | { t: 'back' }
  | { t: 'removed' }
  | { t: 'replaced' }
  | { t: 'duo'; id: string }
export type ClientMsg =
  | { t: 'accept'; id: string; name?: string }
  | { t: 'decline'; id: string }
  | { t: 'rank'; rank: number }
  | { t: 'search' }

export type DuoView = {
  id: string
  handle: string
  hidden: boolean
  mine: string | null
  profile: string | null
  game: Game
  server: string
  session: number
  status: 'asked' | 'playing' | 'waiting' | 'kept'
  via: string | null
  next: { at: number; mine: boolean; ok: boolean } | null
}
export const setupOf = (p: {
  server: string
  mode: Mode
  rank: number | null
  role: string
  mic: boolean
  hide: boolean
  platform: Platform | null
}) =>
  [
    p.server,
    p.mode,
    p.mode === 'casual' ? '' : (p.rank ?? ''),
    p.role,
    p.mic,
    p.hide,
    p.platform ?? '',
  ].join()

export type Person = { id: string; play: Mode; slots: number[]; other: OfferCard }
export type Search = {
  setup: string
  text: string
  week: Span[]
  langs: Lang[]
  filters: Filters
  until: number
  asks: string[] | null
  skip: string[]
}
export type Drop = keyof Filters | 'mode' | 'when'
export type Hidden = { id: string; rank: number | null; role: string; yes: string[]; at: number }
export type Found = { search: Search | null; people: Person[]; hidden: Hidden[]; drop: Drop[] }
export type Ask = {
  id: string
  game: Game
  server: string
  at: number
  turn: boolean
  play: Mode
  other: OfferCard
}

/** Stands for a player who hides their Discord and has not typed their in-game name yet. */
export const UNNAMED = '???'

export type Me = {
  handle: string
  duos: DuoView[]
  held: '' | 'held' | 'banned'
  adult: boolean
  review: number | null
  flags: { reason: ReportReason; until: number }[]
  asks: Ask[]
  searches: { game: Game; until: number }[]
} | null

export const CONTACT_KINDS = ['privacy', 'appeal', 'minor', 'other'] as const
export type ContactKind = (typeof CONTACT_KINDS)[number]
export const URGENT_CONTACT: ContactKind = 'minor'

export type AdminView = {
  reports: {
    id: string
    reason: string
    note: string
    triage: string | null
    urgent: number
    hold: number
    at: number
    target: string
    handle: string | null
    name: string | null
    banned: number
    sender: string | null
    source: string | null
    game: Game | null
    people: number
  }[]
  messages: {
    id: string
    kind: ContactKind
    body: string
    reply: string
    at: number
    handle: string | null
  }[]
  banned: { id: string; handle: string; at: number }[]
  stats: { users: number; pairs: number; kept: number }
  lasting: { name: string; n: number; kept: number }[]
}

export const REPORT_REASONS = [
  'harassment',
  'hate',
  'sexual',
  'cheating',
  'minor',
  'noshow',
  'fake',
  'other',
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]
export const MIN_RECORD = 5
