import { cn } from 'cn'
import { type DuoView, UNNAMED } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { useNow } from '../ui/useNow.ts'
import { AddToCalendar } from './AddToCalendar.tsx'
import type { Send } from './DuoScreen.tsx'
import { canReach, Reach } from './Reach.tsx'
import { firstGame } from './status.ts'

type Props = { duo: DuoView; busy: boolean; send: Send; say: (note: string) => void }

export function Playing({ duo, busy, send, say }: Props) {
  const { t, when } = useText()
  const { handle, hidden, mine } = duo
  const first = firstGame(duo, useNow(30_000))
  return (
    <>
      {first !== null && <p className="mt-6 text-xl font-medium">{t.set(when(first))}</p>}
      <ol className="mt-7 max-w-[40ch] list-decimal space-y-2 pl-6 text-lg leading-relaxed marker:font-bold">
        <li className="pl-1">
          {handle === UNNAMED
            ? t.stepUnnamed
            : hidden
              ? t.stepGame(handle)
              : mine
                ? t.stepWait(handle, mine)
                : t.step1(handle)}
          {canReach(duo) && (
            <span className="mt-2 mb-3 flex">
              <Reach duo={duo} main say={say} />
            </span>
          )}
        </li>
        <li className="pl-1 @max-[440px]:min-h-[3lh]">{t.step3}</li>
      </ol>
      {first !== null ? (
        <AddToCalendar duo={duo} at={first} className="mt-7" />
      ) : (
        <>
          <h2 className="wide mt-9 text-4xl">{t.ask}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Button
              className={cn('btn', canReach(duo) && 'line')}
              disabled={busy}
              onClick={() => send('answer', { again: true })}
            >
              {t.yes}
            </Button>
            <Confirm
              className="btn line"
              disabled={busy}
              ask={t.noSure}
              why={t.noWhy(handle)}
              no={t.back_}
              yes={t.noYes}
              onYes={() => send('answer', { again: false })}
            >
              {t.no}
            </Confirm>
          </div>
        </>
      )}
    </>
  )
}
