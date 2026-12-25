import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { type DuoView, UNNAMED } from '../../shared/protocol.ts'
import { refreshMe, useMeEvery, usePlayer } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { AskName } from '../player/AskName.tsx'
import { sentName, usePrefs } from '../player/prefs.ts'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'
import { Kept } from './Kept.tsx'
import { Playing } from './Playing.tsx'
import { Rate } from './Rate.tsx'
import { Report } from './Report.tsx'
import { needsYou } from './status.ts'

export type Send = (path: string, body?: object) => Promise<unknown>

const withoutTag = (name: string) => name.split('#')[0]

type Props = { duo: DuoView; rating: boolean; setRating: (on: boolean) => void }

export function DuoScreen({ duo, rating, setRating }: Props) {
  const { t } = useText()
  const navigate = useNavigate()
  const [note, setNote] = useState('')
  const { handle } = usePlayer()
  const prefs = usePrefs()
  const me = duo.mine || handle
  const { game, server, session, status } = duo
  useMeEvery(needsYou(duo) && duo.handle !== UNNAMED ? false : 10_000)
  useStage({
    game,
    turned: true,
    tabTitle: t.duoWith(duo.handle),
    back: {
      rim: `${withoutTag(me)} · ${withoutTag(duo.handle)}`.toUpperCase().slice(0, 40),
      center: String(session),
    },
  })

  const change = useMutation({
    mutationFn: ({ path, body = {} }: { path: string; body?: { again?: boolean } }) =>
      api(`/duos/${duo.id}/${path}`, body),
    onSuccess: async (_, { path, body }) => {
      const askForRating = path === 'answer' && !(body?.again && session > 1)
      if (askForRating) setRating(true)
      else await refreshMe()
    },
  })
  const busy = change.isPending
  const send: Send = (path, body) => {
    setNote('')
    return change.mutateAsync({ path, body }).catch(() => {})
  }
  const say = (text: string) => {
    if (change.isError) change.reset()
    setNote(text)
  }
  const rate = async (tags: string[]) => {
    if (tags.length) await send('tags', { tags })
    else await refreshMe()
    setRating(false)
  }

  if (rating) return <Rate busy={busy} done={rate} />
  const end = (
    <>
      <p role="alert" className="mt-4 min-h-[1.5em] font-semibold">
        {change.isError ? (change.error.message === 'slow' ? t.slow : t.retry) : note}
      </p>
      {status !== 'asked' && <Report id={duo.id} />}
    </>
  )
  if (duo.mine === '' && status !== 'asked')
    return (
      <>
        <AskName
          game={game}
          server={server}
          busy={busy}
          back={() => navigate({ to: '/' })}
          done={(name) => send('name', { name })}
        />
        {end}
      </>
    )
  return (
    <>
      <Place game={game} server={server}>
        . {t.session(session)}.
      </Place>
      {status !== 'kept' && (
        <Title key={status} className="mt-2 max-w-[12ch]">
          {status === 'asked' ? t.brought(duo.via, duo.handle) : t.duoWith(duo.handle)}
        </Title>
      )}
      {status === 'asked' && (
        <>
          <p className="mt-6 max-w-[42ch] text-lg leading-relaxed">{t.meetWhy(duo.handle)}</p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Button
              className="btn"
              disabled={busy}
              onClick={() => send('meet', { ok: true, name: duo.mine ?? sentName(prefs, game) })}
            >
              {t.meet}
            </Button>
            <Button className="btn line" disabled={busy} onClick={() => send('meet', { ok: false })}>
              {t.no}
            </Button>
          </div>
        </>
      )}
      {status === 'playing' && <Playing duo={duo} busy={busy} send={send} say={say} />}
      {status === 'waiting' && (
        <>
          <p className="mt-6 max-w-[42ch] text-lg leading-relaxed">{t.waiting}</p>
          <Button className="btn line mt-6" onClick={() => navigate({ to: '/' })}>
            {t.findNew}
          </Button>
        </>
      )}
      {status === 'kept' && <Kept duo={duo} me={me} busy={busy} send={send} say={say} />}
      {end}
    </>
  )
}
