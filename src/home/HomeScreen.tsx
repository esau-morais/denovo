import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useMe } from '../account/me.ts'
import { signIn } from '../account/signIn.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { HideCheck } from '../player/HideCheck.tsx'
import { usePrefs } from '../player/prefs.ts'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { Title } from '../ui/Title.tsx'
import { Notice } from './Notice.tsx'
import { Plans } from './Plans.tsx'
import { Setup } from './Setup.tsx'

export function HomeScreen() {
  const { t, serverName } = useText()
  const me = useMe()
  const { game, server } = usePrefs()
  const navigate = useNavigate()
  const words = t.h1.split(' ')
  const lines = [words.slice(0, -2), words.slice(-2)].map((l) => l.join(' '))
  const busy = me && me.duos.length + me.searches.length + me.asks.length > 0
  useStage({})

  const live = useQuery({
    queryKey: ['live', game, server],
    queryFn: () => api<{ n: number }>(`/live?game=${game}&server=${server}`),
    staleTime: 0,
  }).data?.n

  const start = (to: '/queue' | '/share') => (me ? navigate({ to }) : signIn(to))

  return (
    <div>
      <Notice />
      {busy && <Plans me={me} />}
      <Title quiet size={busy ? '7.4cqw' : 'min(88px, 10dvh, 13.6cqw)'}>
        {(busy ? [t.h1] : lines).map((line) => (
          <span key={line} className="block whitespace-nowrap">
            {line}{' '}
          </span>
        ))}
      </Title>
      {!busy && (
        <p className="mt-[clamp(10px,2dvh,20px)] max-w-[44ch] text-base leading-relaxed text-pretty">
          {t.sub}
        </p>
      )}
      <Setup />
      <Button
        id="start"
        className="go mt-3 min-h-[clamp(54px,7.6dvh,62px)] w-full cursor-pointer rounded-lg border-2 border-(--fg) px-4 text-lg font-bold"
        disabled={me === undefined}
        onClick={() => start('/queue')}
      >
        {me === null ? t.login : t.find}
      </Button>
      <div className="mt-1 grid @min-[480px]:grid-cols-2 @min-[480px]:items-center">
        <Button
          className="link block text-left text-sm font-medium"
          disabled={me === undefined}
          onClick={() => start('/share')}
        >
          {t.invite}
        </Button>
        {!me && <HideCheck />}
      </div>
      {me === null && <p className="text-xs">{t.adult}</p>}
      <p className="soft mt-1 min-h-[1.625em] text-xs leading-relaxed">
        {live ? `${t.live(live, `${t.s.in(server)} ${serverName(server)}`)}.` : ''}
      </p>
    </div>
  )
}
