import type { DuoView } from '../../shared/protocol.ts'
import type { Text } from '../i18n/index.ts'

const EARLY = 30 * 60_000

const isDue = (d: DuoView, now = Date.now()) => Boolean(d.next?.ok && d.next.at - EARLY <= now)

type Step = 'none' | 'mine' | 'theirs' | 'set' | 'due'
export function stepOf(d: DuoView, now: number): Step {
  if (!d.next || (!d.next.ok && d.next.at <= now)) return 'none'
  if (isDue(d, now)) return 'due'
  if (d.next.ok) return 'set'
  return d.next.mine ? 'mine' : 'theirs'
}

export const firstGame = (d: DuoView, now = Date.now()) =>
  d.status === 'playing' && d.next && d.next.at - EARLY > now ? d.next.at : null

export function needsYou(d: DuoView) {
  if (d.status === 'asked') return true
  if (d.status === 'playing') return firstGame(d) === null
  return d.status === 'kept' && (!d.next || isDue(d) || (!d.next.ok && !d.next.mine))
}

/** What the list on the home page shows as waiting for you. "Play again?" must never depend on what they did. */
export function standsOut(d: DuoView) {
  if (d.status === 'kept') return isDue(d) || (d.next !== null && !d.next.ok && !d.next.mine)
  return d.status === 'asked' || (d.status === 'playing' && firstGame(d) === null)
}

const agreedAt = (d: DuoView) => (d.next?.ok && d.status !== 'waiting' ? d.next.at : Infinity)
const place = (d: DuoView) => (standsOut(d) ? 0 : agreedAt(d))

export const inOrder = (duos: DuoView[]) =>
  duos.toSorted((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))

/** Discord allows a name of only dots and underscores, which nobody recognises in a list. */
export const isReadable = (name: string) => /[\p{L}\p{N}]/u.test(name)

export function statusLine({ t, when }: Text, d: DuoView) {
  const first = firstGame(d)
  if (first !== null) return when(first)
  if (d.status === 'asked') return t.st.asked
  if (d.status === 'playing') return t.st.answer
  if (d.status === 'waiting') return t.st.waiting
  if (!d.next) return t.st.pick
  if (d.next.ok) return isDue(d) ? t.now : when(d.next.at)
  return d.next.mine ? t.st.mine : t.st.theirs
}
