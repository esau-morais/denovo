import { cn } from 'cn'
import { useState } from 'react'
import type { DuoView } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { PickTime } from '../ui/PickTime.tsx'
import { Status } from '../ui/Status.tsx'
import { Title } from '../ui/Title.tsx'
import { useNow } from '../ui/useNow.ts'
import { sameTime } from '../ui/when.ts'
import { Actions } from './Actions.tsx'
import { AddToCalendar } from './AddToCalendar.tsx'
import type { Send } from './DuoScreen.tsx'
import { More } from './More.tsx'
import { canReach, Reach } from './Reach.tsx'
import { stepOf } from './status.ts'

type Props = { duo: DuoView; me: string; busy: boolean; send: Send; say: (note: string) => void }

export function Kept({ duo, me, busy, send, say }: Props) {
  const { t, date, hour } = useText()
  const now = useNow(30_000)
  const [first] = useState(() => sameTime(now, 1))
  const [asked, setAsked] = useState<'time' | 'reveal' | null>(null)
  const step = stepOf(duo, now)
  const at = (step !== 'none' && duo.next?.at) || (first > now ? first : sameTime(now, 1))
  const name = canReach(duo) ? duo.handle : null
  const close = () => setAsked(null)
  const another = () => setAsked('time')
  const start = () => send('start')
  const suggest = (at: number) => send('next', { at })
  /** The server reads the same time again as a new suggestion, which would undo an agreed one. */
  const suggestOther = (picked: number) => {
    if (step === 'theirs' || picked !== duo.next?.at) suggest(picked)
  }
  const main = {
    none: { label: t.send_, act: () => suggest(at) },
    theirs: { label: t.agree, act: () => suggest(at) },
    due: { label: t.start, act: start },
    mine: null,
    set: null,
  }[step]
  const planned = step === 'set' || step === 'due'
  const other = (
    <Button className={cn('btn', (main || name) && 'line')} disabled={busy} onClick={another}>
      {t.other}
    </Button>
  )
  return (
    <>
      <Title className="mt-2 tabular-nums" size="min(clamp(40px, 5.4vw, 80px), 13cqw)">
        <span className="block whitespace-nowrap first-letter:uppercase">
          {step === 'due' ? t.now : date(at)}
        </span>
        <span className="block whitespace-nowrap">
          {hour(at)}
          {!planned && '?'}
        </span>
      </Title>
      <Status className="mt-4 min-h-[2lh] max-w-[48ch] text-lg leading-snug break-words @[560px]:min-h-[1lh]">
        {t.plan[step === 'due' ? 'set' : step](name)}
      </Status>
      <Actions
        more={
          <More
            duo={duo}
            me={me}
            busy={busy}
            another={planned ? another : undefined}
            start={step === 'due' ? undefined : start}
            reveal={duo.mine ? () => setAsked('reveal') : undefined}
          />
        }
      >
        {main && (
          <Button className="btn" disabled={busy} onClick={main.act}>
            {main.label}
          </Button>
        )}
        {main && !planned && other}
        {name && <Reach duo={duo} main={!main} say={say} />}
        {step === 'mine' && other}
        {step === 'set' && <AddToCalendar duo={duo} at={at} main={!name} />}
      </Actions>
      <PickTime
        open={asked === 'time'}
        close={close}
        from={duo.next?.at}
        label={t.send_}
        send={suggestOther}
      />
      {duo.mine && (
        <Confirm
          open={asked === 'reveal'}
          close={close}
          ask={t.revealSure}
          why={t.revealWhy(duo.handle)}
          no={t.cancel}
          yes={t.revealYes}
          onYes={() => send('reveal')}
        />
      )}
    </>
  )
}
