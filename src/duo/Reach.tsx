import { cn } from 'cn'
import { CopyIcon } from 'lucide-react'
import { type DuoView, UNNAMED } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { NameWrap } from '../ui/NameWrap.tsx'

type Props = { duo: DuoView; main: boolean; say: (note: string) => void }

export const canReach = (duo: DuoView) => duo.handle !== UNNAMED

/** Discord does not promise that a profile opens for two people without a server in common, so the name is copied too. */
export function Reach({ duo: { handle, hidden, profile }, main, say }: Props) {
  const { t } = useText()
  const copy = () =>
    navigator.clipboard.writeText(handle).then(
      () => say(hidden ? t.copiedGame : t.copiedDiscord),
      () => {},
    )
  const look = cn('btn', !main && 'line')
  if (profile)
    return (
      <a className={look} href={profile} target="_blank" rel="noreferrer" onClick={copy}>
        {t.open}
      </a>
    )
  return (
    <Button
      className={cn(look, 'min-w-0 gap-2.5')}
      onClick={copy}
      aria-label={`${hidden ? t.copyName : t.copy}: ${handle}`}
    >
      <span className="min-w-0 break-words">
        <NameWrap>{handle}</NameWrap>
      </span>
      <CopyIcon aria-hidden className="size-5 shrink-0" />
    </Button>
  )
}
