import { useQuery } from '@tanstack/react-query'
import { Navigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { DuoView } from '../../shared/protocol.ts'
import { useMeEvery, usePlayer } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { AskName } from '../player/AskName.tsx'
import { hiddenName, needsName, usePrefs } from '../player/prefs.ts'
import { SeenAs } from '../player/SeenAs.tsx'
import { useFail } from '../stage/problem.ts'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { Copy } from '../ui/Copy.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'

export function ShareScreen({ with: id }: { with?: string }) {
  const { duos } = usePlayer()
  const prefs = usePrefs()
  const pair = duos.find((d) => d.id === id)
  const { game, server } = pair ?? prefs
  useStage({ game: pair?.game })
  useMeEvery(10_000)
  const [known] = useState(() => new Set(duos.map((d) => d.id)))
  const [changing, setChanging] = useState(false)
  const joined = duos.find((d) => !known.has(d.id))?.id
  if (joined) return <Navigate to="/duo/$id" params={{ id: joined }} replace />
  if (changing) {
    const close = () => setChanging(false)
    return <AskName game={game} server={server} back={close} done={close} />
  }
  if (!pair?.mine && needsName(prefs, game))
    return <AskName game={game} server={server} back={() => history.back()} />
  return <ShareLink id={id} pair={pair} change={() => setChanging(true)} />
}

type LinkProps = { id?: string; pair?: DuoView; change: () => void }

function ShareLink({ id, pair, change }: LinkProps) {
  const { t } = useText()
  const prefs = usePrefs()
  const fail = useFail()
  const { game, server } = pair ?? prefs
  const wanted = { game, server, duo: id, name: hiddenName(prefs, game) }
  const { data: link = '' } = useQuery({
    queryKey: ['own invite', wanted],
    queryFn: async ({ signal }) => {
      try {
        return `${location.origin}/i/${(await api<{ code: string }>('/invite', wanted)).code}`
      } catch (e) {
        if (!signal.aborted) fail('retry')
        throw e
      }
    },
    gcTime: 0,
  })
  return (
    <>
      <Place game={game} server={server} />
      <Title className="mt-2 max-w-[12ch]">{pair ? t.trioMine : t.invMine}</Title>
      <p className="mt-7 min-h-[1.5em] break-all text-xl font-bold">{link.replace(/^https?:\/\//, '')}</p>
      <div className="mt-4 flex min-h-14 flex-wrap items-center gap-x-6">
        {link && <Copy text={link} label={t.copyLink} className="btn" />}
        {link && 'share' in navigator && (
          <Button
            className="link font-semibold"
            onClick={() => navigator.share({ url: link, text: t.h1 }).catch(() => {})}
          >
            {t.shareLink}
          </Button>
        )}
      </div>
      <p role="status" className="mt-5 max-w-[42ch] text-base leading-relaxed">
        {pair ? t.trioReady(pair.handle, t.trioMode[game]) : t.invReady}
      </p>
      <SeenAs game={game} change={change} />
    </>
  )
}
