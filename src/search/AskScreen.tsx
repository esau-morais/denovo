import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { cn } from 'cn'
import { useState } from 'react'
import type { Ask } from '../../shared/protocol.ts'
import { refreshMe } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { AboutPlayer } from '../player/AboutPlayer.tsx'
import { who, why } from '../player/describe.ts'
import { sentName, usePrefs } from '../player/prefs.ts'
import { Warnings } from '../player/Warnings.tsx'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { focusSoon } from '../ui/focusSoon.ts'
import { PickTime } from '../ui/PickTime.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'

const DAY = 86_400_000

type Answer = { act: 'yes' } | { act: 'time'; at: number }

export function AskScreen({ ask }: { ask: Ask }) {
  const text = useText()
  const { t, when } = text
  const prefs = usePrefs()
  const navigate = useNavigate()
  const [moving, setMoving] = useState(false)
  const { game, server, other } = ask
  useStage({ game, turned: true, tabTitle: t.search.row })

  const reply = useMutation({
    mutationFn: (answer: (Answer | { act: 'no' }) & { name?: string }) =>
      api<{ id?: string }>(`/asks/${ask.id}`, answer),
    onSuccess: async ({ id }) => {
      await refreshMe()
      if (id) navigate({ to: '/duo/$id', params: { id }, replace: true })
    },
  })
  const { isPending: busy, error } = reply
  const refusals: Record<string, string> = { time: t.search.badTime, slow: t.slow }
  const agree = (answer: Answer) => reply.mutateAsync({ ...answer, name: sentName(prefs, game) })

  return (
    <>
      <Place game={game} server={server} />
      <Title className="mt-2 max-w-[13ch]" size="clamp(34px, 4.4vw, 64px)">
        {t.search.theyAsk}
      </Title>
      <p className="mt-3 text-3xl font-bold">{when(ask.at)}</p>
      <h2 className="mt-6 text-3xl font-bold">{who(text, game, other)}</h2>
      <p className="mt-1 max-w-[36ch] text-lg font-medium leading-relaxed">
        {t.play[ask.play]} {why(text, prefs, other)}
      </p>
      <Warnings other={other} />
      <AboutPlayer other={other} />
      {moving ? (
        <>
          <h2 id="moving" tabIndex={-1} className="mt-7 text-xl font-bold outline-none">
            {t.other}
          </h2>
          <PickTime
            slots={[ask.at + DAY, ask.at + 2 * DAY]}
            busy={busy}
            pick={(at) => agree({ act: 'time', at })}
            label={t.send_}
          />
          <Button
            className="link mt-2 font-semibold"
            onClick={() => {
              setMoving(false)
              focusSoon('move')
            }}
          >
            {t.back_}
          </Button>
        </>
      ) : (
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Button className="btn" disabled={busy} onClick={() => agree({ act: 'yes' })}>
            {t.search.yes}
          </Button>
          <Button
            id="move"
            className="btn line"
            disabled={busy}
            onClick={() => {
              setMoving(true)
              focusSoon('moving')
            }}
          >
            {t.other}
          </Button>
          <Button
            className="link font-semibold"
            disabled={busy}
            onClick={() => reply.mutateAsync({ act: 'no' })}
          >
            {t.no}
          </Button>
        </div>
      )}
      <p
        role="status"
        className={cn('mt-4 max-w-[44ch] text-sm leading-relaxed', error ? 'font-bold' : 'soft')}
      >
        {error ? (refusals[error.message] ?? t.retry) : t.search.noHow}
      </p>
    </>
  )
}
