import type { Game } from '../../shared/games.ts'
import type { OfferCard } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Title } from '../ui/Title.tsx'
import { roleOf } from './describe.ts'

type Props = { game: Game; other: OfferCard; unranked: string; size?: string }

export function PlayerTitle({ game, other, unranked, size }: Props) {
  const text = useText()
  const role = roleOf(text, other)
  return (
    <Title className="mt-2" size={size}>
      {other.rank === null
        ? unranked
        : text.rankName(game, other.rank).replace(/^(\S+) (\S+)$/, '$1\u00a0$2')}
      {role && <span className="block text-[0.5em]">{role}</span>}
    </Title>
  )
}
