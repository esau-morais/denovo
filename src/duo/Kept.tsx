import { useNavigate } from '@tanstack/react-router'
import { cn } from 'cn'
import type { DuoView } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { PickTime } from '../ui/PickTime.tsx'
import { Status } from '../ui/Status.tsx'
import { useNow } from '../ui/useNow.ts'
import { AddToCalendar } from './AddToCalendar.tsx'
import type { Send } from './DuoScreen.tsx'
import { Reach } from './Reach.tsx'
import { saveShareImage } from './shareImage.ts'
import { isDue } from './status.ts'

const DAY = 86_400_000

function sameTime(now: number, days: number) {
  const at = new Date(now + days * DAY)
  return at.setMinutes(at.getMinutes() < 30 ? 0 : 30, 0, 0)
}

type Props = { duo: DuoView; me: string; busy: boolean; send: Send }

export function Kept({ duo, me, busy, send }: Props) {
  const { t, when } = useText()
  const navigate = useNavigate()
  const now = useNow(30_000)
  const { next } = duo
  const due = isDue(duo, now)

  const plan = () => {
    if (due) return t.now
    if (!next) return t.pickNext
    if (next.ok) return t.set(when(next.at))
    return next.mine ? t.proposed(when(next.at)) : t.theirs(when(next.at))
  }
  const start = (
    <Button className={cn(due ? 'btn' : 'link font-semibold')} disabled={busy} onClick={() => send('start')}>
      {t.start}
    </Button>
  )
  return (
    <>
      <Status className="mt-6 text-xl font-medium">{plan()}</Status>
      <PickTime
        slots={next ? [] : [1, 2, 7].map((days) => sameTime(now, days))}
        busy={busy}
        pick={(at) => send('next', { at })}
        label={t.send_}
      >
        {due && start}
        {next && !next.ok && !next.mine && (
          <Button className="btn" disabled={busy} onClick={() => send('next', { at: next.at })}>
            {t.agree}
          </Button>
        )}
        {next?.ok && !due && <AddToCalendar duo={duo} at={next.at} className="btn" />}
      </PickTime>
      <div className="mt-6 flex flex-wrap items-center gap-x-6">
        <Reach duo={duo} />
        {!due && start}
        <Button
          className="link font-semibold"
          onClick={() => navigate({ to: '/share/$duo', params: { duo: duo.id } })}
        >
          {t.bring}
        </Button>
        {duo.mine && (
          <Confirm
            className="link font-semibold"
            disabled={busy}
            ask={t.revealSure}
            why={t.revealWhy(duo.handle)}
            no={t.cancel}
            yes={t.revealYes}
            onYes={() => send('reveal')}
          >
            {t.reveal}
          </Confirm>
        )}
        <Button
          className="link font-semibold"
          onClick={() => saveShareImage(me, duo.session + 1, t.shareLine)}
        >
          {t.share}
        </Button>
      </div>
    </>
  )
}
