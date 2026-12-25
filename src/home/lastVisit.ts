import type { Me } from '../../shared/protocol.ts'
import { store } from '../lib/store.ts'
import { hasPrefs } from '../player/prefs.ts'

/** What the home page showed in this tab: how many plans, or the title of someone signed out. */
export type LastVisit = number | 'out' | 'unsure'

/** A tab that is not sure shows neither the title nor a list, but only for so long. */
export const longWait = store(() => false)

/** Someone new has no choices saved yet, and has to see the title at once. */
export function lastVisit(): LastVisit {
  try {
    return JSON.parse(sessionStorage.home)
  } catch {
    return hasPrefs() ? 'unsure' : 'out'
  }
}

export const countOf = (me: NonNullable<Me>) => me.duos.length + me.asks.length + me.searches.length

function viewOf(me: Me): LastVisit {
  if (!me) return 'out'
  // The age check and a notice above the form would push the rest away, so this tab waits for them.
  return me.adult && !me.flags.length ? countOf(me) : 'unsure'
}

let leaving = false

export function remember(me: Me) {
  if (leaving) return
  try {
    sessionStorage.home = JSON.stringify(viewOf(me))
  } catch {}
}

/** For signing in and out. An account that is still on its way must not bring the memory back. */
export function forget() {
  leaving = true
  try {
    sessionStorage.removeItem('home')
  } catch {}
}
