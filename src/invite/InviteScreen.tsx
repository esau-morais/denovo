import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { Game } from '../../shared/games.ts'
import { refreshMe, useMe } from '../account/me.ts'
import { signIn } from '../account/signIn.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { HideCheck } from '../player/HideCheck.tsx'
import { sentName, usePrefs } from '../player/prefs.ts'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'

type Invitation = { handle: string; game: Game; server: string; trio: number }

const isExpired = (e: Error | null) => e?.message === 'expired'

export function InviteScreen({ code }: { code: string }) {
  const { t } = useText()
  const me = useMe()
  const prefs = usePrefs()
  const navigate = useNavigate()
  const invitation = useQuery({
    queryKey: ['invite', code],
    queryFn: () => api<Invitation>(`/invite/${code}`),
    gcTime: 0,
    retry: (times, e) => times < 2 && !isExpired(e),
  })
  const inv = invitation.data
  useStage({ game: inv?.game })
  const join = useMutation({
    mutationFn: (name: string | undefined) => api<{ id: string }>(`/invite/${code}/accept`, { name }),
    onSuccess: async ({ id }) => {
      await refreshMe()
      navigate({ to: '/duo/$id', params: { id }, replace: true })
    },
  })

  const failed = (e: Error) => (e.message === 'slow' ? t.slow : t.retry)
  if (invitation.isError || isExpired(join.error))
    return (
      <>
        <Title className="max-w-[16ch]" size="clamp(32px, 4vw, 56px)">
          {invitation.error && !isExpired(invitation.error) ? failed(invitation.error) : t.invBad}
        </Title>
        <Button className="btn mt-8" onClick={() => navigate({ to: '/' })}>
          {t.find}
        </Button>
      </>
    )
  if (!inv || me === undefined) return <div className="h-40" />
  const { game, server, handle, trio } = inv

  const accept = async () => {
    if (!me) signIn(`/i/${code}`)
    else await join.mutateAsync(sentName(prefs, game))
  }
  return (
    <>
      <Place game={game} server={server} />
      <Title className="mt-2 max-w-[13ch]">{trio ? t.trioH(handle) : t.invH(handle)}</Title>
      <p className="mt-6 max-w-[44ch] text-lg leading-relaxed">{t.invHow}</p>
      {trio > 0 && <p className="mt-3 max-w-[44ch] text-lg leading-relaxed">{t.trioSees(handle)}</p>}
      <Button className="btn mt-7" onClick={accept}>
        {me ? t.invGo : t.login}
      </Button>
      {join.error && (
        <p role="alert" className="mt-3 font-semibold">
          {failed(join.error)}
        </p>
      )}
      <HideCheck className="mt-2" />
      {!me && <p className="mt-3 text-sm font-medium">{t.adult}</p>}
    </>
  )
}
