import { cn } from 'cn'
import { CalendarPlusIcon } from 'lucide-react'
import { GAMES } from '../../shared/games.ts'
import type { DuoView } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'

const HOUR = 3_600_000
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '')

type Props = { duo: DuoView; at: number; main?: boolean; className?: string }

export function AddToCalendar({ duo, at, main, className }: Props) {
  const { t } = useText()
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${GAMES[duo.game].name}: ${duo.handle}`,
    dates: `${stamp(at)}/${stamp(at + 2 * HOUR)}`,
    details: location.origin,
  })
  return (
    <a
      className={cn('btn gap-2 whitespace-nowrap', !main && 'line', className)}
      href={`https://calendar.google.com/calendar/render?${q}`}
      target="_blank"
      aria-label={t.addTo}
      rel="noreferrer"
    >
      <CalendarPlusIcon aria-hidden className="size-5 shrink-0" />
      {t.cal}
    </a>
  )
}
