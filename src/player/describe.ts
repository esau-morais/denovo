import type { Game } from '../../shared/games.ts'
import type { OfferCard, Prefs } from '../../shared/protocol.ts'
import type { Text } from '../i18n/index.ts'
import { rankOf } from './prefs.ts'

type Played = Pick<OfferCard, 'rank' | 'role'>

export const roleOf = ({ roleName }: Text, o: Played) =>
  o.role && o.role !== 'fill' ? roleName(o.role) : null

export const who = (text: Text, game: Game, o: Played) =>
  [o.rank === null ? text.t.anyRank : text.rankName(game, o.rank), roleOf(text, o)].filter(Boolean).join(', ')

export function why({ t, langName, locale }: Text, p: Prefs, o: OfferCard) {
  const mine = rankOf(p)
  const gap = mine === null || o.rank === null ? null : Math.abs(o.rank - mine)
  const parts = [p.mic && o.mic ? t.why.mic : p.mic || o.mic ? t.why.mixed : t.why.nomic]
  parts.push(t.why.lang(new Intl.ListFormat(locale).format(o.langs.map(langName))))
  if (gap !== null) parts.unshift(gap ? t.why.near(gap) : t.why.same)
  const line = `${parts.join(', ')}.`
  return line[0].toUpperCase() + line.slice(1)
}
