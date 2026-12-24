import { canQueue, type Game, GAMES, type Lang, type Mode, type Platform } from './games.ts'
import type { Said } from './protocol.ts'

export type Filters = { ranks?: [low: number, high: number]; roles?: string[]; mic?: boolean }

export type Room = { game: Game; server: string }
export type Seeker = {
  id: string
  mode: Mode
  rank: number | null
  langs: Lang[]
  mic: boolean
  role: string
  joinedAt: number
  avoid: string[]
  said: Said[]
  likes: Said[]
  filters: Filters
  platform: Platform | null
}

export type Fit = (me: string, them: string) => number
const unknown: Fit = () => 0
export function suits(a: Seeker, b: Seeker, fit: Fit = unknown) {
  const liked = [...b.said.filter((x) => a.likes.includes(x)), ...a.said.filter((x) => b.likes.includes(x))]
    .length
  return Math.max(-1, Math.min(1, (fit(a.id, b.id) + fit(b.id, a.id)) / 2 + Math.min(0.2, 0.1 * liked)))
}

const REACHES = [2, 3, 4, 5]
export const reach = (waitMs: number) => REACHES[Math.min(Math.floor(waitMs / 20_000), 3)]

export const OFFER_SECONDS = 25

const ANY_RANK_MS = 60_000

export const CLASH_MS = 45_000
export const CLASH = -0.4

export function misses({ ranks, roles, mic }: Filters, them: Seeker): (keyof Filters)[] {
  const missed: (keyof Filters)[] = []
  if (ranks && (them.rank === null || them.rank < ranks[0] || them.rank > ranks[1])) missed.push('ranks')
  if (roles && them.role !== 'fill' && !roles.includes(them.role)) missed.push('roles')
  if (mic !== undefined && them.mic !== mic) missed.push('mic')
  return missed
}

export const sharedLangs = (a: Seeker, b: Seeker) => a.langs.filter((l) => b.langs.includes(l))

export function common(room: Room, a: Seeker, b: Seeker, now: number, fit?: Fit): Mode | null {
  if (a.id === b.id || a.avoid.includes(b.id) || b.avoid.includes(a.id)) return null
  if (!sharedLangs(a, b).length) return null
  if (GAMES[room.game].rolesClash(a.role, b.role)) return null
  if (a.platform && b.platform && a.platform !== b.platform) return null
  if (misses(a.filters, b).length || misses(b.filters, a).length) return null
  const wait = now - Math.min(a.joinedAt, b.joinedAt)
  if (wait < CLASH_MS && suits(a, b, fit) <= CLASH) return null
  const known = a.rank !== null && b.rank !== null
  const near = known && Math.abs(a.rank! - b.rank!) <= reach(wait)
  const takes = (m: Mode) => [a, b].every((s) => s.mode === 'any' || s.mode === m)
  const loose = !known || near || wait >= ANY_RANK_MS
  if (GAMES[room.game].double && takes('double') && loose) return 'double'
  const ranked = near && takes('ranked') && canQueue(room.game, room.server, a.rank!, b.rank!)
  const casual = takes('casual') && loose
  return ranked && casual ? 'any' : ranked ? 'ranked' : casual ? 'casual' : null
}

export const compare = (a: Seeker, b: Seeker, fit?: Fit) => ({
  gap: a.rank === null || b.rank === null ? null : Math.abs(a.rank - b.rank),
  mic: Number(a.mic === b.mic),
  lang: Number(a.langs[0] === b.langs[0]),
  style: Math.round(suits(a, b, fit) * 100) / 100,
})

export function score(a: Seeker, b: Seeker, fit?: Fit) {
  const rank = a.rank === null || b.rank === null ? 0.5 : Math.max(0, 1 - Math.abs(a.rank - b.rank) / 6)
  const sameRole = a.role === b.role && a.role !== 'fill' && a.role !== ''
  return (
    0.6 * rank +
    0.25 * Number(a.mic === b.mic) +
    0.15 * Number(a.langs[0] === b.langs[0]) -
    0.1 * Number(sameRole) +
    0.4 * suits(a, b, fit)
  )
}

export function pairUp<T extends Seeker>(room: Room, seekers: T[], now: number, fit?: Fit): [T, T][] {
  const free = [...seekers].sort((a, b) => a.joinedAt - b.joinedAt)
  const pairs: [T, T][] = []
  while (free.length > 1) {
    const me = free.shift()!
    const best = free
      .filter((o) => common(room, me, o, now, fit))
      .sort((x, y) => score(me, y, fit) - score(me, x, fit))[0]
    if (!best) continue
    free.splice(free.indexOf(best), 1)
    pairs.push([me, best])
  }
  return pairs
}
