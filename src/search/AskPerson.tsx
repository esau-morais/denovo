import { useMutation } from '@tanstack/react-query'
import { cn } from 'cn'
import { ArrowLeftIcon } from 'lucide-react'
import { useState } from 'react'
import type { Found, Person } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { AboutPlayer } from '../player/AboutPlayer.tsx'
import { why } from '../player/describe.ts'
import { PlayerTitle } from '../player/PlayerTitle.tsx'
import { sentName, usePrefs } from '../player/prefs.ts'
import { Warnings } from '../player/Warnings.tsx'
import { Button } from '../ui/Button.tsx'
import { PickTime } from '../ui/PickTime.tsx'

type Props = {
  person: Person
  back: () => void
  done: (f: Found) => void
  hide: () => Promise<void>
  gone: () => void
}

export function AskPerson({ person: { id, play, slots, other }, back, done, hide, gone }: Props) {
  const text = useText()
  const { t, when } = text
  const [picking, setPicking] = useState(false)
  const prefs = usePrefs()
  const { game } = prefs
  const answer = useMutation({
    mutationFn: (at: number) => api<Found>('/asks', { to: id, name: sentName(prefs, game), at }),
    onSuccess: done,
    onError: (e) => e.message === 'gone' && gone(),
  })
  const hiding = useMutation({
    mutationFn: hide,
    onError: (e) => e.message === 'gone' && gone(),
  })
  const busy = answer.isPending || hiding.isPending
  const error = answer.error ?? hiding.error
  const refusals: Record<string, string> = { many: t.search.many, time: t.search.badTime, slow: t.slow }
  return (
    <>
      <Button className="link inline-flex items-center gap-1.5 font-semibold" onClick={back}>
        <ArrowLeftIcon aria-hidden className="size-4" />
        {t.back_}
      </Button>
      <PlayerTitle game={game} other={other} unranked={t.anyRank} size="clamp(34px, 3.6vw, 52px)" />
      <p className="mt-4 max-w-[40ch] text-lg leading-relaxed font-medium">
        {t.play[play]} {why(text, prefs, other)}
      </p>
      <Warnings other={other} />
      <AboutPlayer other={other} />
      <h2 className="mt-6 text-xl font-bold">{t.search.askWhen}</h2>
      <div className="mt-4 grid max-w-[400px] gap-3 [&_.btn]:px-3! [&_.btn]:text-base!">
        {slots.map((at) => (
          <Button key={at} className="btn line" disabled={busy} onClick={() => answer.mutate(at)}>
            {when(at)}
          </Button>
        ))}
        <Button className="btn line" disabled={busy} onClick={() => setPicking(true)}>
          {t.other}
        </Button>
      </div>
      <PickTime
        open={picking}
        close={() => setPicking(false)}
        from={slots[0]}
        label={t.search.ask}
        send={(at) => answer.mutate(at)}
      />
      <p
        role="status"
        className={cn('mt-4 max-w-[44ch] text-sm leading-relaxed', error ? 'font-bold' : 'soft')}
      >
        {error ? (refusals[error.message] ?? t.retry) : t.search.askHow}
      </p>
      <Button className="link mt-2 font-semibold" disabled={busy} onClick={() => hiding.mutate()}>
        {t.search.hide}
      </Button>
    </>
  )
}
