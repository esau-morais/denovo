import type { Player } from '../account/me.ts'
import { store } from '../lib/store.ts'

export const DISCORD_URL: string = ''

const KEY = 'discordInvite'

function read() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
const answer = store(read)
export const useInviteAnswer = answer.use

export function answerInvite(said: 'closed' | 'joined') {
  try {
    localStorage.setItem(KEY, said)
  } catch {}
  answer.set(said)
}

export const playedTogether = ({ duos }: Pick<Player, 'duos'>) =>
  duos.some((d) => d.status === 'kept' || d.session > 1)
