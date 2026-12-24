/// <reference types="node" />
import { GAMES } from '../shared/games.ts'
import { counted } from './cloudflare.ts'

const WORDS = new Set([
  '',
  ...['visit', 'signin', 'account', 'join', 'match', 'leave', 'search', 'invite', 'open'],
  ...['any', 'ranked', 'casual', 'double', 'duo', 'trio'],
  ...['found', 'nobody', 'choices', 'filters', 'times'],
  ...Object.keys(GAMES),
  ...Object.values(GAMES).flatMap((g) => Object.keys(g.servers)),
])

export function checkCounts() {
  for (const point of counted) {
    const odd = [...(point.indexes ?? []), ...(point.blobs ?? [])].find((x) => !WORDS.has(String(x)))
    if (odd !== undefined) throw new Error(`Counted something about a player: ${JSON.stringify(point)}`)
  }
}
