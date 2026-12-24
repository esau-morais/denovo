import { cn } from 'cn'
import { OFFER_SECONDS } from '../../shared/match.ts'
import { useText } from '../i18n/index.ts'
import { AboutPlayer } from '../player/AboutPlayer.tsx'
import { why } from '../player/describe.ts'
import { PlayerTitle } from '../player/PlayerTitle.tsx'
import { usePrefs } from '../player/prefs.ts'
import { Button } from '../ui/Button.tsx'
import { ReserveSpace } from '../ui/ReserveSpace.tsx'
import { BIG } from '../ui/Title.tsx'
import { useNow } from '../ui/useNow.ts'
import type { OpenOffer } from './useQueue.ts'

type Props = { offer: OpenOffer; accept: () => void; decline: () => void }

export function Offer({ offer: { other, play, until, accepted }, accept, decline }: Props) {
  const text = useText()
  const { t } = text
  const prefs = usePrefs()
  const left = Math.max(0, Math.ceil((until - useNow(250)) / 1000))
  return (
    <>
      <p role="alert" className="text-lg font-semibold">
        {t.found}
      </p>
      <PlayerTitle
        game={prefs.game}
        other={other}
        size={BIG}
        unranked={play === 'double' ? t.doubleDuo : t.casualDuo}
      />
      <p className="mt-6 max-w-[36ch] text-xl font-medium leading-relaxed">
        {t.play[play]} {why(text, prefs, other)}
      </p>
      <AboutPlayer other={other} />
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Button className="btn" disabled={accepted} onClick={accept}>
          <ReserveSpace show={accepted ? t.accepted : t.accept} all={[t.accept, t.accepted]} />
        </Button>
        <Button className={cn('btn line', accepted && 'invisible')} onClick={decline}>
          {t.decline}
        </Button>
      </div>
      <p className="mt-5 h-1.5 max-w-[300px] overflow-hidden rounded-full bg-(--fg)/25" aria-hidden>
        <span
          className="block h-full origin-left bg-(--fg) transition-transform duration-300 ease-linear"
          style={{ transform: `scaleX(${Math.min(1, left / OFFER_SECONDS)})` }}
        />
      </p>
      <p className="soft mt-2 tabular-nums">{t.sec(left)}</p>
    </>
  )
}
