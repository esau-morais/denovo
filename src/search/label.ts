import { type Game, GAMES, hasPlatforms } from '../../shared/games.ts'
import type { Drop } from '../../shared/protocol.ts'
import { ALL_DAYS, type Span } from '../../shared/time.ts'
import type { Wish } from '../../shared/words.ts'
import type { Text } from '../i18n/index.ts'

const HOUR = 3_600_000
const SUNDAY = Date.UTC(2023, 0, 1)

export const dayName = ({ locale }: Text, day: number, weekday: 'short' | 'long') =>
  new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' })
    .format(SUNDAY + day * 24 * HOUR)
    .replace('.', '')

export const hourName = ({ locale }: Text, hour: number) =>
  new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(SUNDAY + (hour % 24) * HOUR)
    .replace(/\s/, '\u00a0')

function shortHour(text: Text, hour: number) {
  const name = hourName(text, hour)
  if (/[AP]M$/i.test(name)) return name.replace(':00', '')
  return text.lang === 'pt-BR' ? `${hour % 24}h` : name
}

export function weekOrder({ locale }: Text) {
  const known = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } }
  const first = (known.getWeekInfo?.().firstDay ?? 7) % 7
  return ALL_DAYS.map((i) => (first + i) % 7)
}

export function daysLabel(text: Text, days: number[]) {
  const { everyDay, weekdays, weekend } = text.t.search
  const named: Record<string, string> = { '0123456': everyDay, '12345': weekdays, '06': weekend }
  return (
    named[ALL_DAYS.filter((d) => days.includes(d)).join('')] ??
    weekOrder(text)
      .filter((d) => days.includes(d))
      .map((d) => dayName(text, d, 'short'))
      .join(', ')
  )
}

export function weekLabel(text: Text, week: Span[]) {
  const label = week
    .map((s) => text.t.search.span(daysLabel(text, s.days), shortHour(text, s.from), shortHour(text, s.to)))
    .join('; ')
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function ranksLabel(text: Text, game: Game, [low, high]: [number, number]) {
  const { ranks } = GAMES[game]
  const tier = (r: number) => ranks[r]?.split(' ')[0]
  const whole = tier(low - 1) !== tier(low) && tier(high + 1) !== tier(high)
  const name = (r: number) => (whole ? (text.t.tiers[tier(r)] ?? tier(r)) : text.rankName(game, r))
  return text.t.range(name(low), name(high))
}

export type Kind = Exclude<Drop, 'when'> | 'platform' | 'langs'
/** These always have a value, so they cannot be taken off. */
export const isFixed = (kind: Kind): kind is 'platform' | 'langs' => kind === 'platform' || kind === 'langs'

export const langLabel = ({ langName, locale }: Text, l: string) => {
  const name = langName(l)
  return name[0].toLocaleUpperCase(locale) + name.slice(1)
}

export const kindsOf = (game: Game): Kind[] => [
  'ranks',
  ...(GAMES[game].roles.length ? (['roles'] as const) : []),
  'mic',
  'mode',
  ...(hasPlatforms(game) ? (['platform'] as const) : []),
  'langs',
]

export function labelOf(text: Text, game: Game, kind: Kind | 'when', wish: Wish): string | null {
  const { t, roleName } = text
  const { ranks, roles, mic } = wish.filters
  switch (kind) {
    case 'when':
      return weekLabel(text, wish.week) || t.search.anyTime
    case 'ranks':
      return ranks ? ranksLabel(text, game, ranks) : null
    case 'roles':
      return roles
        ? new Intl.ListFormat(text.locale, { type: 'disjunction' }).format(roles.map(roleName))
        : null
    case 'mic':
      return mic === undefined ? null : mic ? t.search.withMic : t.search.noMic
    case 'mode':
      return wish.mode === 'any' ? null : t.modes[wish.mode]
    case 'platform':
      return wish.platform && t.search.platforms[wish.platform]
    case 'langs':
      return new Intl.ListFormat(text.locale, { type: 'disjunction' }).format(
        wish.langs.map((l, i) => (i ? text.langName(l) : langLabel(text, l))),
      )
  }
}

export function without(wish: Wish, kind: Drop): Wish {
  if (kind === 'when') return { ...wish, week: [] }
  if (kind === 'mode') return { ...wish, mode: 'any' }
  const { [kind]: _, ...filters } = wish.filters
  return { ...wish, filters }
}
