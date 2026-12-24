/** Hours a player is free. Days count from Sunday, 0. `to` goes past 24 when the night runs into the next day, so 22 to 26 on Friday ends on Saturday at 2:00. */
export type Span = { days: number[]; from: number; to: number }

export const FIRST_HOUR = 6
export const LAST_HOUR = 30
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
const MOST_SPANS = 28

function spanOf(x: unknown): Span | null {
  const { days, from, to } = (x ?? {}) as Record<string, unknown>
  const own = ALL_DAYS.filter((d) => Array.isArray(days) && days.includes(d))
  const hours = [from, to].every(Number.isInteger) && Number(from) >= FIRST_HOUR && Number(to) <= LAST_HOUR
  if (!own.length || own.length !== new Set(days as number[]).size || !hours) return null
  return Number(from) < Number(to) ? { days: own, from: Number(from), to: Number(to) } : null
}

/** An empty week means any time. */
export function weekOf(list: unknown): Span[] | null {
  if (!Array.isArray(list) || list.length > MOST_SPANS) return null
  const spans = list.map(spanOf)
  return spans.every((s) => s !== null) ? spans : null
}

export function tidy(spans: Span[]): Span[] {
  const byHours = new Map<string, Span>()
  for (const day of ALL_DAYS) {
    const joined: Omit<Span, 'days'>[] = []
    for (const { from, to } of spans.filter((s) => s.days.includes(day)).sort((a, b) => a.from - b.from)) {
      const last = joined.at(-1)
      if (last && from <= last.to) last.to = Math.max(last.to, to)
      else joined.push({ from, to })
    }
    for (const { from, to } of joined) {
      const same = byHours.get(`${from}-${to}`)
      if (same) same.days.push(day)
      else byHours.set(`${from}-${to}`, { days: [day], from, to })
    }
  }
  return [...byHours.values()]
}

const HOUR = 3_600_000,
  DAY = 86_400_000
const WAKES = 8
export const SOONEST_PLAN_MS = HOUR / 2
export const LATEST_PLAN_MS = 14 * DAY
export const isZone = (tz: unknown): tz is string => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: String(tz) })
    return typeof tz === 'string' && tz.length < 40
  } catch {
    return false
  }
}

const offsets = new Map<string, Map<number, number>>()
function offset(tz: string, at: number) {
  let days = offsets.get(tz)
  if (!days) {
    if (offsets.size > 500) offsets.clear()
    days = new Map()
    offsets.set(tz, days)
  }
  const day = Math.floor(at / DAY)
  let ms = days.get(day)
  if (ms === undefined) {
    const noon = day * DAY + DAY / 2
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      })
        .formatToParts(noon)
        .map((x) => [x.type, Number(x.value)]),
    )
    ms = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - noon
    days.set(day, ms)
  }
  return ms
}
const local = (tz: string, at: number) => at + offset(tz, at)
const hourOf = (ms: number) => Math.floor(ms / HOUR) % 24
const weekdayOf = (ms: number) => (Math.floor(ms / DAY) + 4) % 7

export type Free = { week: Span[]; tz: string }
function isFree({ week, tz }: Free, at: number) {
  if (!week.length) return true
  const ms = local(tz, at)
  const hour = hourOf(ms),
    day = weekdayOf(ms),
    before = (day + 6) % 7
  return week.some(
    ({ days, from, to }) =>
      (days.includes(day) && hour >= from && hour < to) ||
      (days.includes(before) && hour + 24 >= from && hour + 24 < to),
  )
}

export function freeTimes(f: Free, now: number) {
  const first = Math.ceil((now + 2 * HOUR) / HOUR) * HOUR
  return Array.from({ length: 7 * 24 }, (_, i) => first + i * HOUR).filter((t) => isFree(f, t))
}
export const alsoFree = (times: number[], f: Free) => times.filter((t) => isFree(f, t))

/** Someone who gave no hours can play any time, but is not asked to at night when another hour is possible. */
export function suggest(shared: number[], me: Free, them: Free) {
  const days = new Map<number, number>()
  const { tz } = me
  const asleep = (t: number) => [me, them].some((f) => !f.week.length && hourOf(local(f.tz, t)) < WAKES)
  const far = (t: number) => {
    const away = Math.abs(hourOf(local(tz, t)) - 20)
    return Math.min(away, 24 - away) + (asleep(t) ? 24 : 0)
  }
  for (const t of shared.filter((t) => shared.includes(t + HOUR))) {
    const day = Math.floor(local(tz, t) / DAY),
      best = days.get(day)
    if (best === undefined || far(t) < far(best)) days.set(day, t)
  }
  return [...days.values()].slice(0, 3)
}
