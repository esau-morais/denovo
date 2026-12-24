import { env } from 'cloudflare:workers'
import type { Game } from '../shared/games.ts'

export type Counted =
  'visit' | 'signin' | 'account' | 'join' | 'match' | 'leave' | 'search' | 'invite' | 'open'
type About = { game?: Game; server?: string; detail?: string; seconds?: number }

export const sourceOf = (from: string | null = '') => (/^[a-z]{1,12}$/.test(from ?? '') ? from! : '')

/** The first `/api/me` of a page has a fixed address, so the word from the link is in the address of the page. */
export const sourceIn = (page = '') => URL.parse(page)?.searchParams.get('utm_source') ?? ''

export function count(what: Counted, { game, server = '', detail = '', seconds = 0 }: About = {}) {
  env.COUNTS?.writeDataPoint({
    indexes: [what],
    blobs: [what, game ?? '', server, detail],
    doubles: [Math.round(seconds)],
  })
}
