import { GAMES } from '../../shared/games.ts'
import type { DuoView } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'

const HOUR = 3_600_000
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '')

type Props = { duo: DuoView; at: number; className: string }

export function AddToCalendar({ duo, at, className }: Props) {
  const { t } = useText()
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${GAMES[duo.game].name}: ${duo.handle}`,
    dates: `${stamp(at)}/${stamp(at + 2 * HOUR)}`,
    details: location.origin,
  })
  return (
    <a
      className={className}
      href={`https://calendar.google.com/calendar/render?${q}`}
      target="_blank"
      rel="noreferrer"
    >
      {t.cal}
    </a>
  )
}
