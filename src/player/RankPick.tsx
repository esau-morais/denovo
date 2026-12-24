import { type Game, GAMES } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { Pick } from '../ui/Pick.tsx'
import { changeRank, usePrefs, useRankOf } from './prefs.ts'
import { rankIcon } from './rankIcon.ts'

const LINE = 'relative w-[16em] max-w-full px-2 before:absolute before:inset-x-0 before:-inset-y-2.5'

export function RankPick({ className = LINE, game: other }: { className?: string; game?: Game }) {
  const { t, rankName } = useText()
  const prefs = usePrefs()
  const game = other ?? prefs.game
  const rank = useRankOf(game)
  const casual = !other && prefs.mode === 'casual'
  const { ranks } = GAMES[game]
  const tier = (i: number) => ranks[i].split(' ')[0]
  return (
    <Pick
      className={className}
      label={other ? `${t.rankLabel}, ${GAMES[game].name}` : t.rankLabel}
      placeholder={casual ? t.anyRank : other ? t.profile.choose : t.rankLabel}
      disabled={casual}
      value={rank === null || casual ? null : String(rank)}
      onChange={(v) => changeRank(game, Number(v))}
      note={game === 'lol' ? t.lolTop : undefined}
      options={ranks.map((_, i) => ({
        value: String(i),
        label: rankName(game, i),
        icon: rankIcon(game, i),
        line: i > 0 && tier(i) !== tier(i - 1),
      }))}
    />
  )
}
