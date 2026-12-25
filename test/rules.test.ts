import { expect, it } from 'bun:test'
import { canQueue, type Game, GAMES, type Lang, type Mode } from '../shared/games.ts'
import { CLASH_MS, common, type Filters, pairUp, type Seeker } from '../shared/match.ts'
import type { DuoView } from '../shared/protocol.ts'
import {
  alsoFree,
  type Free,
  freeTimes,
  isZone,
  LATEST_PLAN_MS,
  SOONEST_PLAN_MS,
  suggest,
  tidy,
  weekOf,
} from '../shared/time.ts'
import { inOrder, isReadable, standsOut } from '../src/duo/status.ts'
import { playedTogether } from '../src/home/discord.ts'
import { guessLangs, langsFromOldPage } from '../src/player/guess.ts'
import { dayOf, firstAndLastDay, halfHours, moveTo, sameTime, startOn } from '../src/ui/when.ts'

const room = { game: 'valorant', server: 'br' } as const
const at = (game: Game, name: string) => {
  const i = GAMES[game].ranks.indexOf(name)
  if (i < 0) throw new Error(name)
  return i
}
it('invites to Discord only after two players both said yes', () => {
  const after = (status: DuoView['status'], session = 1) =>
    playedTogether({ duos: [{ status, session } as DuoView] })
  expect(playedTogether({ duos: [] })).toBe(false)
  expect([after('asked'), after('playing'), after('waiting')]).toEqual([false, false, false])
  expect([after('kept'), after('playing', 2)]).toEqual([true, true])
})

const seeker = (id: string, rank: string, over: Partial<Seeker> = {}): Seeker => ({
  id,
  mode: 'ranked',
  rank: at('valorant', rank),
  langs: ['en'],
  mic: true,
  role: '',
  joinedAt: 0,
  avoid: [],
  said: [],
  likes: [],
  filters: {},
  platform: null,
  ...over,
})

it.each<{ game: Game; server: string; pairs: [string, string, boolean][] }>([
  {
    game: 'valorant',
    server: 'br',
    pairs: [
      ['Iron 1', 'Silver 3', true],
      ['Bronze 3', 'Gold 1', false],
      ['Silver 1', 'Gold 3', true],
      ['Silver 3', 'Platinum 1', false],
      ['Gold 1', 'Platinum 3', true],
      ['Platinum 2', 'Diamond 2', true],
      ['Platinum 2', 'Diamond 3', false],
      ['Immortal 1', 'Radiant', true],
      ['Ascendant 3', 'Radiant', false],
    ],
  },
  {
    game: 'lol',
    server: 'br',
    pairs: [
      ['Iron IV', 'Silver I', true],
      ['Bronze I', 'Gold IV', false],
      ['Platinum IV', 'Emerald I', true],
      ['Emerald III', 'Diamond IV', false],
      ['Emerald II', 'Diamond III', true],
      ['Diamond III', 'Diamond I', true],
      ['Diamond I', 'Master under 200 LP', true],
      ['Diamond II', 'Master under 200 LP', false],
      ['Diamond I', 'Master over 200 LP', false],
    ],
  },
  {
    game: 'tft',
    server: 'br',
    pairs: [
      ['Iron IV', 'Gold I', true],
      ['Silver I', 'Platinum IV', false],
      ['Gold IV', 'Platinum I', true],
      ['Gold I', 'Emerald IV', false],
      ['Diamond IV', 'Master', true],
      ['Emerald I', 'Master', false],
      ['Master', 'Grandmaster', false],
      ['Challenger', 'Challenger', true],
    ],
  },
  {
    game: 'overwatch',
    server: 'europe',
    pairs: [
      ['Gold 5', 'Platinum 5', true],
      ['Gold 5', 'Platinum 4', false],
      ['Diamond 2', 'Master 5', true],
      ['Diamond 3', 'Master 5', false],
      ['Grandmaster 2', 'Champion 5', false],
    ],
  },
  { game: 'lol', server: 'kr', pairs: [['Diamond I', 'Master under 200 LP', false]] },
])('allows the pairs that $game on $server allows', ({ game, server, pairs }) => {
  for (const [a, b, ok] of pairs) {
    expect(canQueue(game, server, at(game, a), at(game, b)), `${a}, ${b}`).toBe(ok)
    expect(canQueue(game, server, at(game, b), at(game, a)), `${b}, ${a}`).toBe(ok)
  }
})

it('keeps two players of a role that a team has once apart, and lets every other pair meet', () => {
  const meet = (game: Game, server: string, role: string) =>
    common({ game, server }, { ...seeker('a', 'Gold 1'), role }, { ...seeker('b', 'Gold 1'), role }, 0) !==
    null
  expect([meet('overwatch', 'europe', 'tank'), meet('overwatch', 'europe', 'support')]).toEqual([false, true])
  expect([meet('lol', 'br', 'mid'), meet('lol', 'br', 'fill')]).toEqual([false, true])
  expect(meet('valorant', 'br', 'duelist')).toBe(true)
})
it('pairs two duelists, but picks a controller for a duelist first', () => {
  const p = (id: string, role: string, joinedAt: number) => ({ ...seeker(id, 'Gold 1'), role, joinedAt })
  const a = p('a', 'duelist', 0),
    b = p('b', 'duelist', 1),
    c = p('c', 'controller', 2)
  expect(pairUp(room, [a, b], 10).map((x) => x.map((s) => s.id))).toEqual([['a', 'b']])
  expect(pairUp(room, [a, b, c], 10).map((x) => x.map((s) => s.id))).toEqual([['a', 'c']])
})
it('needs a shared language', () => {
  expect(common(room, seeker('a', 'Gold 1', { langs: ['pt'] }), seeker('b', 'Gold 1'), 0)).toBeNull()
  expect(common(room, seeker('a', 'Gold 1', { langs: ['pt', 'en'] }), seeker('b', 'Gold 1'), 0)).toBe(
    'ranked',
  )
})
it('never repeats someone already met, in either direction', () => {
  expect(common(room, seeker('a', 'Gold 1', { avoid: ['b'] }), seeker('b', 'Gold 1'), 0)).toBeNull()
  expect(common(room, seeker('b', 'Gold 1'), seeker('a', 'Gold 1', { avoid: ['b'] }), 0)).toBeNull()
})
it('widens with the wait but stays inside the party rules', () => {
  const a = seeker('a', 'Gold 1'),
    b = seeker('b', 'Platinum 1')
  expect(common(room, a, b, 0)).toBeNull()
  expect(common(room, a, b, 20_000)).toBe('ranked')
  expect(common(room, seeker('c', 'Platinum 1'), seeker('d', 'Diamond 2'), 1e9)).toBeNull()
})
it('never needs a rank for casual, and never does ranked without one', () => {
  const any = seeker('a', 'Gold 1', { mode: 'any', rank: null }),
    casual = seeker('b', 'Radiant', { mode: 'casual', rank: null })
  expect(common(room, any, casual, 0)).toBe('casual')
  expect(common(room, any, seeker('c', 'Gold 1'), 1e9)).toBeNull()
  expect(common(room, casual, seeker('c', 'Gold 1'), 1e9)).toBeNull()
})
it('lets two open players choose when their ranks fit, and falls back to casual when they do not', () => {
  const a = seeker('a', 'Gold 1', { mode: 'any' })
  expect(common(room, a, seeker('b', 'Gold 2', { mode: 'any' }), 0)).toBe('any')
  expect(common(room, a, seeker('b', 'Gold 2'), 0)).toBe('ranked')
  const far = seeker('b', 'Radiant', { mode: 'any' })
  expect(common(room, a, far, 59_000)).toBeNull()
  expect(common(room, a, far, 60_000)).toBe('casual')
})
it('gives two open TFT players Double Up, and ranked or casual only to someone who asked for it', () => {
  const tft = { game: 'tft', server: 'br' } as const
  const p = (id: string, mode: Mode, rank: string | null = 'Gold IV') =>
    ({ ...seeker(id, 'Gold 1'), mode, rank: rank && GAMES.tft.ranks.indexOf(rank) }) as Seeker
  expect(common(tft, p('a', 'any'), p('b', 'any'), 0)).toBe('double')
  expect(common(tft, p('a', 'any', null), p('b', 'double', null), 0)).toBe('double')
  expect(common(tft, p('a', 'any'), p('b', 'ranked'), 0)).toBe('ranked')
  expect(common(tft, p('a', 'any'), p('b', 'casual', null), 0)).toBe('casual')
  expect(common(tft, p('a', 'double'), p('b', 'ranked'), 1e9)).toBeNull()
  expect(common(tft, p('a', 'double'), p('b', 'double', 'Challenger'), 59_000)).toBeNull()
  expect(common(tft, p('a', 'double'), p('b', 'double', 'Challenger'), 60_000)).toBe('double')
  expect(common(tft, p('a', 'ranked'), p('b', 'ranked', 'Challenger'), 1e9)).toBeNull()
})
it('pairs two players only when each has what the other must have', () => {
  const lol = { game: 'lol', server: 'br' } as const
  const p = (id: string, over: Partial<Seeker>) =>
    seeker(id, 'Gold 1', { mode: 'casual', rank: at('lol', 'Gold IV'), role: 'mid', ...over })
  const meets = (filters: Filters, over: Partial<Seeker>) => {
    const [a, b] = [p('a', { filters }), p('b', { role: 'support', ...over })]
    expect(common(lol, a, b, 1e9)).toBe(common(lol, b, a, 1e9))
    return common(lol, a, b, 1e9) !== null
  }
  const gold: Filters = { ranks: [at('lol', 'Gold IV'), at('lol', 'Gold I')] }
  expect(meets({}, {})).toBe(true)
  expect(meets(gold, { rank: at('lol', 'Gold I') })).toBe(true)
  expect(meets(gold, { rank: at('lol', 'Platinum IV') })).toBe(false)
  expect(meets(gold, { rank: null })).toBe(false)
  expect(meets({ roles: ['bot', 'support'] }, {})).toBe(true)
  expect(meets({ roles: ['bot', 'support'] }, { role: 'fill' })).toBe(true)
  expect(meets({ roles: ['bot'] }, {})).toBe(false)
  expect(meets({ mic: true }, { mic: false })).toBe(false)
  expect(meets({ mic: false }, { mic: false })).toBe(true)
})
it('keeps PC and console apart, and lets in who has not said which', () => {
  const overwatch = { game: 'overwatch', server: 'europe' } as const
  const p = (id: string, platform: Seeker['platform']) => seeker(id, 'Gold 1', { rank: 10, platform })
  expect(common(overwatch, p('a', 'pc'), p('b', 'pc'), 0)).toBe('ranked')
  expect(common(overwatch, p('a', 'pc'), p('b', 'console'), 1e9)).toBeNull()
  expect(common(overwatch, p('a', 'pc'), p('b', null), 0)).toBe('ranked')
})
it('gives the longest wait the closest rank', () => {
  const pairs = pairUp(
    room,
    [
      seeker('new', 'Gold 2', { joinedAt: 5 }),
      seeker('old', 'Gold 1', { joinedAt: 1 }),
      seeker('same', 'Gold 1', { joinedAt: 9 }),
    ],
    10,
  )
  expect(pairs.map((p) => p.map((s) => s.id))).toEqual([['old', 'same']])
})

const fit = (known: Record<string, number>) => (a: string, b: string) => known[`${a}>${b}`] ?? 0
it('picks the person who fits over someone equally close in rank', () => {
  const pairs = pairUp(
    room,
    [
      seeker('me', 'Gold 1'),
      seeker('plain', 'Gold 1', { joinedAt: 1 }),
      seeker('fits', 'Gold 1', { joinedAt: 2 }),
    ],
    10,
    fit({ 'me>fits': 1 }),
  )
  expect(pairs[0].map((s) => s.id)).toEqual(['me', 'fits'])
})
it('keeps opposites apart for a while, then lets them meet rather than nobody', () => {
  const bad = fit({ 'a>b': -1 })
  expect(common(room, seeker('a', 'Gold 1'), seeker('b', 'Gold 1'), CLASH_MS - 1, bad)).toBeNull()
  expect(common(room, seeker('a', 'Gold 1'), seeker('b', 'Gold 1'), CLASH_MS, bad)).toBe('ranked')
})
it('counts a little when someone is like past duos you enjoyed', () => {
  const pairs = pairUp(
    room,
    [
      seeker('me', 'Gold 1', { likes: ['calm'] }),
      seeker('plain', 'Gold 1', { joinedAt: 1 }),
      seeker('calm', 'Gold 1', { said: ['calm'], joinedAt: 2 }),
    ],
    10,
  )
  expect(pairs[0].map((s) => s.id)).toEqual(['me', 'calm'])
})

const HOUR = 3_600_000
const wed = Date.UTC(2026, 11, 23, 12)
const WEEKDAYS = [1, 2, 3, 4, 5]
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
it("counts a night that runs past midnight as the day it began, in the player's own time zone", () => {
  const at = (tz: string, days: number[], from: number, to: number) =>
    freeTimes({ tz, week: [{ days, from, to }] }, wed).map((t) =>
      new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', hourCycle: 'h23' })
        .format(t)
        .replace(',', ''),
    )
  expect(at('America/Sao_Paulo', WEEKDAYS, 21, 23).slice(0, 5)).toEqual([
    'Wed 21',
    'Wed 22',
    'Thu 21',
    'Thu 22',
    'Fri 21',
  ])
  expect(at('Asia/Tokyo', [5], 22, 26)).toEqual(['Fri 22', 'Fri 23', 'Sat 00', 'Sat 01'])
  expect(at('Asia/Kolkata', [6], 28, 30)).toEqual(['Sun 04', 'Sun 05'])
})
it('suggests one time a day, near 20:00, that leaves two shared hours', () => {
  const evening = [{ days: EVERY_DAY, from: 18, to: 23 }]
  const a = { tz: 'America/Sao_Paulo', week: evening },
    b = { tz: 'America/New_York', week: evening }
  const hours = (a: Free, b: Free) =>
    suggest(alsoFree(freeTimes(a, wed), b), a, b).map((t) => new Date(t - 3 * HOUR).getUTCHours())
  expect(hours(a, b)).toEqual([20, 20, 20])
  const night = { tz: 'Asia/Tokyo', week: [{ days: [0, 1, 2, 3, 4], from: 23, to: 28 }] }
  expect(hours(a, night)).toEqual([])

  const anyTime = (tz: string) => ({ tz, week: [] })
  expect(hours(anyTime(a.tz), anyTime(a.tz))).toEqual([20, 20, 20])
  expect(hours(a, anyTime('Asia/Tokyo'))).toEqual([20, 20, 20])
  expect(hours(anyTime(a.tz), anyTime('Europe/Paris'))).toEqual([19, 19, 19])
  const lateNight = { tz: a.tz, week: [{ days: EVERY_DAY, from: 26, to: 30 }] }
  expect(hours(lateNight, anyTime(a.tz))).toEqual([2, 2, 2])
  expect([isZone('America/Sao_Paulo'), isZone('nope'), isZone(undefined)]).toEqual([true, false, false])
})
it('accepts only hours that a week has', () => {
  const good = { days: [5, 1], from: 21, to: 26 }
  expect(weekOf([good])).toEqual([{ days: [1, 5], from: 21, to: 26 }])
  expect(weekOf([])).toEqual([])
  for (const bad of [
    null,
    'we',
    ['we'],
    [good, { ...good, days: [] }],
    [{ ...good, days: [7] }],
    [{ ...good, from: 26, to: 26 }],
    [{ ...good, from: 5 }],
    [{ ...good, to: 31 }],
    [{ ...good, from: 20.5 }],
    Array.from({ length: 29 }, () => good),
  ])
    expect(weekOf(bad), JSON.stringify(bad)).toBeNull()
})
it('joins hours that touch, and days with the same hours', () => {
  expect(
    tidy([
      { days: WEEKDAYS, from: 18, to: 23 },
      { days: [0, 6], from: 18, to: 23 },
      { days: [5, 6], from: 23, to: 28 },
    ]),
  ).toEqual([
    { days: [0, 1, 2, 3, 4], from: 18, to: 23 },
    { days: [5, 6], from: 18, to: 28 },
  ])
})

it.each<[browser: string, tz: string, server: string, Lang[]]>([
  ['pt-BR', 'America/Sao_Paulo', 'br', ['pt']],
  ['fr-FR', 'America/Sao_Paulo', 'br', ['fr', 'pt']],
  ['en-US', 'America/Sao_Paulo', 'br', ['en', 'pt']],
  ['en-US', 'America/Sao_Paulo', 'americas', ['en', 'pt']],
  ['pt-BR', 'America/Sao_Paulo', 'na', ['pt']],
  ['de-DE', 'Europe/Berlin', 'euw', ['de']],
  ['nl-NL', 'Europe/Amsterdam', 'euw', ['en']],
  ['nl-NL', 'America/Fortaleza', 'br', ['pt']],
  ['en-US', 'America/Bogota', 'latam', ['en', 'es']],
  ['en-US', 'Asia/Saigon', 'vn', ['en', 'vi']],
  ['en-US', 'Asia/Seoul', 'kr', ['en', 'ko']],
  ['zh-TW', 'Asia/Taipei', 'tw', ['zh']],
  ['en-GB', 'Australia/Sydney', 'oce', ['en']],
])('guesses the languages of a %s browser in %s on %s', (browser, tz, server, langs) => {
  expect(guessLangs(server, tz, browser)).toEqual(langs)
})

it('keeps the one language that someone picked on the old page', () => {
  const kept = (lang: Lang, browser: string, server = 'br') => {
    const tz = 'America/Sao_Paulo'
    return langsFromOldPage(lang, guessLangs(server, tz, browser), tz, browser)
  }
  expect(kept('pt', 'fr-FR')).toEqual(['fr', 'pt'])
  expect(kept('en', 'pt-BR')).toEqual(['en'])
  expect(kept('en', 'en-US')).toEqual(['en'])
  expect(kept('pt', 'fr-FR', 'na')).toEqual(['pt'])
})

const duo = (id: string, status: DuoView['status'], next: DuoView['next'] = null): DuoView => ({
  id,
  handle: id,
  hidden: false,
  mine: null,
  profile: null,
  game: 'valorant',
  server: 'br',
  session: 1,
  status,
  via: null,
  next,
})
const inHours = (h: number, over: { mine: boolean; ok: boolean }) => ({ at: Date.now() + h * HOUR, ...over })

it('puts the duos that need an answer first, then the agreed games by time', () => {
  const duos = [
    duo('pick', 'kept'),
    duo('later', 'kept', inHours(50, { mine: true, ok: true })),
    duo('waiting', 'waiting', inHours(-3, { mine: true, ok: true })),
    duo('again', 'playing'),
    duo('yours', 'kept', inHours(5, { mine: true, ok: false })),
    duo('soon', 'playing', inHours(4, { mine: false, ok: true })),
    duo('theirs', 'kept', inHours(5, { mine: false, ok: false })),
    duo('now', 'kept', inHours(0, { mine: true, ok: true })),
    duo('third', 'asked'),
  ]
  expect(inOrder(duos).map((d) => d.id)).toEqual([
    'again',
    'theirs',
    'now',
    'third',
    'soon',
    'later',
    'pick',
    'waiting',
    'yours',
  ])
  expect(duos.filter(standsOut).map((d) => d.id)).toEqual(['again', 'theirs', 'now', 'third'])
})

it('describes a player whose name has no letter or number', () => {
  expect(['???', '_____________', '._.'].filter(isReadable)).toEqual([])
  expect(['4417', 'jo', '_л_'].filter(isReadable)).toHaveLength(3)
})

it.each(['2026-12-24T21:07', '2026-12-31T23:45', '2026-03-07T12:00', '2026-10-31T00:10', '2028-02-28T18:29'])(
  'offers only times to play that the server takes, seen at %s',
  (night) => {
    const now = new Date(night).getTime()
    const [first, last] = firstAndLastDay(now)
    const days = Array.from({ length: 16 }, (_, i) => dayOf(sameTime(now, i))).filter(
      (day) => day >= first && day <= last,
    )
    expect(days.length).toBeGreaterThan(13)
    const usual = [1, 2, 7].map((n) => sameTime(now, n))
    const starts = [undefined, now - 1, now + 400 * 3_600_000].map((wanted) => startOn(wanted, now))
    for (const at of [...days.flatMap((day) => halfHours(day, now)), ...usual, ...starts]) {
      expect(at - now).toBeGreaterThan(SOONEST_PLAN_MS)
      expect(at - now).toBeLessThan(LATEST_PLAN_MS)
      expect(new Date(at).getMinutes() % 30).toBe(0)
    }
    for (const day of days) expect(dayOf(moveTo(day, usual[0], now))).toBe(day)
  },
)

it('keeps the hour when someone picks another day, and moves it only when it is too late for that', () => {
  const now = new Date('2026-12-24T21:07').getTime()
  const at = new Date('2026-12-25T20:30').getTime()
  expect(moveTo('2026-12-28', at, now)).toBe(new Date('2026-12-28T20:30').getTime())
  expect(moveTo('2026-12-24', at, now)).toBe(new Date('2026-12-24T22:00').getTime())
})
