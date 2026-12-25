import { LATEST_PLAN_MS, SOONEST_PLAN_MS } from '../../shared/time.ts'

const HALF_HOURS = 48
const DAYS = 15
/** A time picked now still has to be far enough away when it reaches the server. */
const SPARE_MS = 60_000

export function sameTime(now: number, days: number) {
  const at = new Date(now)
  at.setDate(at.getDate() + days)
  return at.setMinutes(at.getMinutes() < 30 ? 0 : 30, 0, 0)
}

const two = (n: number) => String(n).padStart(2, '0')
export function dayOf(at: number) {
  const d = new Date(at)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

const isOpen = (at: number, now: number) =>
  at > now + SOONEST_PLAN_MS + SPARE_MS && at < now + LATEST_PLAN_MS - SPARE_MS

export function halfHours(day: string, now: number) {
  const all = Array.from({ length: HALF_HOURS }, (_, i) =>
    new Date(`${day}T00:00`).setHours(Math.floor(i / 2), (i % 2) * 30),
  )
  return [...new Set(all)].filter((at) => isOpen(at, now))
}

export function firstAndLastDay(now: number) {
  const days = Array.from({ length: DAYS }, (_, i) => dayOf(sameTime(now, i))).filter(
    (day) => halfHours(day, now).length,
  )
  return [days[0], days[days.length - 1]]
}

/** Keeps the hour when the day changes, or takes the nearest one that is still open. */
export function moveTo(day: string, at: number, now: number) {
  const before = new Date(at)
  const wanted = new Date(`${day}T00:00`).setHours(before.getHours(), before.getMinutes())
  const open = halfHours(day, now)
  return open.find((h) => h >= wanted) ?? open[open.length - 1]
}

export const startOn = (wanted: number | undefined, now: number) =>
  wanted !== undefined && isOpen(wanted, now) ? moveTo(dayOf(wanted), wanted, now) : sameTime(now, 1)
