import type { DuoView } from '../../shared/protocol.ts'
import type { Text } from '../i18n/index.ts'

const EARLY = 30 * 60_000

export const isDue = (d: DuoView, now = Date.now()) => Boolean(d.next?.ok && d.next.at - EARLY <= now)

export const firstGame = (d: DuoView, now = Date.now()) =>
  d.status === 'playing' && d.next && d.next.at - EARLY > now ? d.next.at : null

export function needsYou(d: DuoView) {
  if (d.status === 'asked') return true
  if (d.status === 'playing') return firstGame(d) === null
  return d.status === 'kept' && (!d.next || isDue(d) || (!d.next.ok && !d.next.mine))
}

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
