import { GAMES } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { changePrefs, usePrefs } from '../player/prefs.ts'
import { RankPick } from '../player/RankPick.tsx'
import { Button } from '../ui/Button.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'

export function AskRank({ back }: { back: () => void }) {
  const { t } = useText()
  const { game, server } = usePrefs()
  return (
    <>
      <Place game={game} server={server} />
      <Title className="mt-2 max-w-[10ch]">{t.askRank}</Title>
      <p className="mt-6 max-w-[40ch] text-lg leading-relaxed @max-[340px]:min-h-[3lh]">
        {t.askRankWhy(GAMES[game].name)}
      </p>
      <div className="mt-5 text-2xl">
        <RankPick />
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-1">
        <Button className="btn line" onClick={() => changePrefs({ mode: 'casual' })}>
          {t.casualInstead}
        </Button>
        <Button className="link font-semibold" onClick={back}>
          {t.back_}
        </Button>
      </div>
    </>
  )
}
