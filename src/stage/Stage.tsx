import { Outlet, useMatch } from '@tanstack/react-router'
import { cn } from 'cn'
import { useEffect, useState } from 'react'
import { AgeCheck } from '../account/AgeCheck.tsx'
import { useConfig, useMe, useMeEvery } from '../account/me.ts'
import { subscribe, useNotify } from '../account/push.ts'
import { Piece } from '../disc/Piece.tsx'
import { standsOut } from '../duo/status.ts'
import { DISCORD_URL } from '../home/discord.ts'
import { DiscordInvite } from '../home/DiscordInvite.tsx'
import { countOf } from '../home/lastVisit.ts'
import { Question, type Said } from '../home/Question.tsx'
import { useSignedOut } from '../home/useView.ts'
import { useText } from '../i18n/index.ts'
import { usePrefs } from '../player/prefs.ts'
import { Footer } from './Footer.tsx'
import { Header } from './Header.tsx'
import { Ring, Scene } from './Scene.tsx'
import { useShow } from './show.ts'

export function Stage() {
  const { t } = useText()
  const me = useMe()
  const prefs = usePrefs()
  const show = useShow()
  const home = useMatch({ from: '/_stage/', shouldThrow: false }) !== undefined
  const search = useMatch({ from: '/_stage/_player/queue', shouldThrow: false }) !== undefined
  const profile = useMatch({ from: '/_stage/_player/profile', shouldThrow: false }) !== undefined
  const centred = show.centred ?? search
  const [said, setSaid] = useState<Said>('')

  useMeEvery(me && countOf(me) > 0 ? 60_000 : false)

  const signedOut = useSignedOut()
  const push = useConfig()?.push
  const signedIn = Boolean(me)
  const notify = useNotify()
  useEffect(() => {
    if (signedIn && notify === 'on') subscribe(push)
  }, [signedIn, notify, push])

  const todo = me ? me.duos.filter(standsOut).length + me.asks.filter((k) => k.turn).length : 0
  useEffect(() => {
    const mark = show.tabMark ?? (todo || '')
    document.title = `${mark && `(${mark}) `}${show.tabTitle ? `${show.tabTitle} | denovo` : home ? t.title : 'denovo'}`
    try {
      sessionStorage.title = JSON.stringify([location.pathname, document.title])
    } catch {}
  }, [show.tabTitle, show.tabMark, todo, home, t.title])

  const game = show.game ?? prefs.game
  return (
    <div className="stage min-h-dvh">
      <Scene game={game} centred={centred} />
      {DISCORD_URL && home && me?.adult && <DiscordInvite duos={me.duos} />}
      <Header />
      <main
        className={cn(
          'mx-auto w-full',
          !centred && 'grid max-w-[1320px] grid-cols-1 content-start page-sides md:grid-cols-2 md:gap-x-14',
        )}
      >
        <div
          className={cn(
            'piece pointer-events-none relative z-10 -mr-3 mt-3 w-[min(56vw,27dvh)] justify-self-end md:sticky md:top-0 md:col-start-2 md:row-span-2 md:row-start-1 md:m-0 md:-ml-6 md:flex md:h-dvh md:w-[min(44vw,100dvh-60px,900px)] md:items-center md:justify-self-start',
            centred && 'hidden md:hidden',
          )}
        >
          <Ring game={game} />
          <Piece
            keepPicture={!centred}
            className="w-full"
            searching={show.searching ?? false}
            turned={show.turned || said === 'yes'}
            front={{ rim: t.rim, center: '?' }}
            back={show.back ?? { rim: t.rim, center: '!' }}
          />
        </div>
        <section
          className={cn(
            'relative z-10',
            !centred && '@container pb-10 md:col-start-1 md:row-start-1 md:min-h-dvh md:pb-8',
            !centred &&
              (home ? 'md:flex md:flex-col md:justify-center md:pt-20' : 'md:pt-[max(5rem,50dvh-14rem)]'),
          )}
        >
          {me && !me.adult && !profile ? <AgeCheck /> : <Outlet />}
        </section>
        {home && signedOut && <Question said={said} say={setSaid} />}
      </main>
      {home && <Footer />}
    </div>
  )
}
