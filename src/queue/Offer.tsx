import { cn } from 'cn'
import { OFFER_SECONDS } from '../../shared/match.ts'
import { useText } from '../i18n/index.ts'
import { AboutPlayer } from '../player/AboutPlayer.tsx'
import { why } from '../player/describe.ts'
import { PlayerTitle } from '../player/PlayerTitle.tsx'
import { usePrefs } from '../player/prefs.ts'
import { Warnings } from '../player/Warnings.tsx'
import { Button } from '../ui/Button.tsx'
import { ReserveSpace } from '../ui/ReserveSpace.tsx'
import { BIG } from '../ui/Title.tsx'
import { useNow } from '../ui/useNow.ts'
import type { OpenOffer } from './useQueue.ts'

const LONG_RANK_SIZE = 'clamp(34px, 4.2vw, 64px)'

const toTop = (e: HTMLElement | null) => {
  if (e) scrollTo(0, 0)
}

type Props = { offer: OpenOffer; accept: () => void; decline: () => void }

export function Offer({ offer: { other, play, until, accepted }, accept, decline }: Props) {
  const text = useText()
  const { t } = text
  const prefs = usePrefs()
  const left = Math.max(0, Math.ceil((until - useNow(250)) / 1000))
  const longRank = other.rank !== null && text.rankName(prefs.game, other.rank).split(' ').length > 2
  return (
    <>
      <p ref={toTop} role="alert" className="text-lg font-semibold">
        {t.found}
      </p>
      <PlayerTitle
        game={prefs.game}
        other={other}
        size={longRank ? LONG_RANK_SIZE : BIG}
        unranked={play === 'double' ? t.doubleDuo : t.casualDuo}
      />
      <Warnings other={other} />
      <p className="mt-4 max-w-[36ch] text-lg leading-normal font-medium md:mt-6 md:text-xl md:leading-relaxed">
        {t.play[play]} {why(text, prefs, other)}
      </p>
      <AboutPlayer other={other} />
      <div className="sticky bottom-0 mt-8 bg-(--bg) pb-[max(--spacing(4),env(safe-area-inset-bottom))] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-linear-to-t before:from-(--bg) before:to-transparent">
        <div className="flex flex-wrap items-center gap-4">
          <Button className="btn" disabled={accepted} onClick={accept}>
            <ReserveSpace show={accepted ? t.accepted : t.accept} all={[t.accept, t.accepted]} />
          </Button>
          <Button className={cn('btn line', accepted && 'invisible')} onClick={decline}>
            {t.decline}
          </Button>
        </div>
        <p className="mt-4 h-1.5 max-w-[300px] overflow-hidden rounded-full bg-(--fg)/25" aria-hidden>
          <span
            className="block h-full origin-left bg-(--fg) transition-transform duration-300 ease-linear"
            style={{ transform: `scaleX(${Math.min(1, left / OFFER_SECONDS)})` }}
          />
        </p>
        <p className="soft mt-2 tabular-nums">{t.sec(left)}</p>
      </div>
    </>
  )
}
