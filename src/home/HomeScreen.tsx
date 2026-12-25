import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { cn } from 'cn'
import { refreshMe } from '../account/me.ts'
import { signIn } from '../account/signIn.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { HideCheck } from '../player/HideCheck.tsx'
import { usePrefs } from '../player/prefs.ts'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { focusSoon } from '../ui/focusSoon.ts'
import { Title } from '../ui/Title.tsx'
import { Notice } from './Notice.tsx'
import { Plans, PlansToCome } from './Plans.tsx'
import { Setup } from './Setup.tsx'
import { useView } from './useView.ts'

export function HomeScreen() {
  const { t, serverName } = useText()
  const { noAnswer, signedIn, forNewPeople, view } = useView()
  const { game, server } = usePrefs()
  const navigate = useNavigate()
  const words = t.h1.split(' ')
  const lines = [words.slice(0, -2), words.slice(-2)].map((l) => l.join(' '))
  useStage({})

  const live = useQuery({
    queryKey: ['live', game, server],
    queryFn: () => api<{ n: number }>(`/live?game=${game}&server=${server}`),
    staleTime: 0,
  }).data?.n

  const start = (to: '/queue' | '/share') => (signedIn && !noAnswer ? navigate({ to }) : signIn(to))
  const retry = () => {
    refreshMe()
    focusSoon('plans')
  }
  const isTitle = view.is === 'title'

  if (view.is === 'blank') return <div aria-busy className="min-h-dvh" />

  return (
    <div>
      <Notice />
      {view.is === 'plans' && <Plans me={view.me} room={view.room} />}
      {view.is === 'plans to come' && (
        <PlansToCome
          room={view.room}
          instead={
            noAnswer
              ? { say: t.retry, go: retry }
              : signedIn
                ? undefined
                : { say: t.login, go: () => signIn('/') }
          }
        />
      )}
      <Title quiet size={isTitle ? 'min(88px, 10dvh, 13.6cqw)' : '7.4cqw'}>
        {(isTitle ? lines : [t.h1]).map((line) => (
          <span key={line} className="block whitespace-nowrap">
            {line}{' '}
          </span>
        ))}
      </Title>
      {view.is === 'title' && (
        <div className="relative mt-[clamp(10px,2dvh,20px)] max-w-[44ch]">
          <p className={cn('text-base leading-relaxed text-pretty', view.waiting && 'invisible')}>{t.sub}</p>
          {view.waiting > 0 && (
            <Button
              className="btn line absolute top-0 left-0 min-h-11 text-base"
              onClick={() => {
                view.open()
                focusSoon('plans')
              }}
            >
              {`${t.duos} (${view.waiting})`}
            </Button>
          )}
        </div>
      )}
      <Setup />
      <Button
        id="start"
        className="go mt-3 min-h-[clamp(54px,7.6dvh,62px)] w-full cursor-pointer rounded-lg border-2 border-(--fg) px-4 text-lg font-bold"
        onClick={() => start('/queue')}
      >
        {signedIn ? t.find : t.login}
      </Button>
      <div className="mt-1 grid @min-[480px]:grid-cols-2 @min-[480px]:items-center">
        <Button className="link block text-left text-sm font-medium" onClick={() => start('/share')}>
          {t.invite}
        </Button>
        {forNewPeople && <HideCheck className={cn(signedIn && 'invisible')} />}
      </div>
      {forNewPeople && <p className={cn('text-xs', signedIn && 'invisible')}>{t.adult}</p>}
      <p className="soft mt-1 min-h-[1.625em] text-xs leading-relaxed">
        {live ? `${t.live(live, `${t.s.in(server)} ${serverName(server)}`)}.` : ''}
      </p>
    </div>
  )
}
