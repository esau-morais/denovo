import { useMutation } from '@tanstack/react-query'
import { Link, useCanGoBack, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { type Game, GAMES } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { HideCheck } from '../player/HideCheck.tsx'
import { changeName, hiddenName, usePrefs } from '../player/prefs.ts'
import { RankPick } from '../player/RankPick.tsx'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { Title } from '../ui/Title.tsx'
import { usePlayer } from './me.ts'
import { askToNotify, useNotify, whereToAllow } from './push.ts'
import { deleteAccount, signOut } from './signIn.ts'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 max-w-md">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

export function ProfileScreen() {
  const { t } = useText()
  const { handle, review } = usePlayer()
  const prefs = usePrefs()
  const { hide } = prefs
  const notify = useNotify()
  const back = useCanGoBack()
  const { history } = useRouter()
  const leave = useMutation({ mutationFn: signOut })
  const remove = useMutation({ mutationFn: deleteAccount })
  useStage({ tabTitle: t.profile.h })
  return (
    <>
      <div className="flex max-w-md items-baseline justify-between gap-4 text-base font-semibold">
        <p>{t.profile.h}</p>
        {back && (
          <Button className="link -my-2.5" onClick={() => history.back()}>
            {t.back_}
          </Button>
        )}
      </div>
      <Title className="mt-2">{handle}</Title>
      <p className="mt-4 min-h-[2lh] max-w-[40ch] text-base leading-relaxed">
        {hide ? t.profile.hidden : t.profile.name}
      </p>
      <HideCheck className="mt-2" />
      {(['valorant', 'overwatch'] as const).map((game) => {
        const name = hiddenName(prefs, game)
        return (
          name && (
            <p key={game} className="mt-2 flex max-w-md items-baseline gap-4 text-base">
              <span className="min-w-0 truncate">
                {GAMES[game].nameKind}: <b>{name}</b>
              </span>
              <Button
                aria-label={`${t.profile.forget} ${name}`}
                className="link -my-2.5 shrink-0"
                onClick={() => changeName(game, undefined)}
              >
                {t.profile.forget}
              </Button>
            </p>
          )
        )
      })}

      <Section title={t.profile.ranks}>
        <ul className="mt-2 border-t-2 border-(--line)">
          {(Object.keys(GAMES) as Game[]).map((game) => (
            <li
              key={game}
              className="grid min-h-16 grid-cols-[minmax(0,1fr)_10.5rem] items-center gap-3 border-b-2 border-(--hair)"
            >
              <span className="leading-snug font-semibold">{GAMES[game].name}</span>
              <RankPick game={game} className="min-h-11 items-center border-b-0 px-2" />
            </li>
          ))}
        </ul>
      </Section>

      {notify !== 'none' && (
        <Section title={t.profile.alerts}>
          <p className="mt-1 text-base leading-relaxed">{t.profile.alertsWhy}</p>
          <div className="mt-3 flex min-h-12 items-center">
            {notify === 'ask' ? (
              <Button className="btn line" onClick={askToNotify}>
                {t.profile.turnOn}
              </Button>
            ) : (
              <p role="status" className="font-semibold">
                {notify === 'blocked' ? t.profile.blocked[whereToAllow()] : t.profile.on}
              </p>
            )}
          </div>
        </Section>
      )}

      <Section title={t.profile.account}>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button className="btn line" onClick={() => leave.mutate()}>
            {t.signOut}
          </Button>
          <Confirm
            className="link font-semibold"
            ask={t.delSure}
            why={t.delWhy}
            no={t.cancel}
            yes={t.search.end}
            onYes={() => remove.mutate()}
          >
            {t.del}
          </Confirm>
          {review !== null && (
            <Link className="link font-semibold" to="/review">
              Review ({review})
            </Link>
          )}
        </div>
        {(leave.isError || remove.isError) && (
          <p role="alert" className="mt-3 font-semibold">
            {t.retry}
          </p>
        )}
      </Section>
    </>
  )
}
