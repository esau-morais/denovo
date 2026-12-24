import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import { useState } from 'react'
import { ALL_DAYS, FIRST_HOUR, LAST_HOUR, type Span, tidy } from '../../shared/time.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { focusSoon } from '../ui/focusSoon.ts'
import { Pick } from '../ui/Pick.tsx'
import { dayName, hourName, weekOrder } from './label.ts'

const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i)
const EVENING: Span = { days: [], from: 19, to: 23 }
const MOST = 7

type Props = { week: Span[]; change: (week: Span[]) => void }

export function HoursForm({ week, change }: Props) {
  const text = useText()
  const { t } = text
  const [rows, setRows] = useState(() => (week.length ? week : [EVENING]))
  const put = (next: Span[]) => {
    setRows(next)
    change(tidy(next.filter((r) => r.days.length)))
  }
  const set = (i: number, part: Partial<Span>) => put(rows.map((r, k) => (k === i ? { ...r, ...part } : r)))
  const setHours = (i: number, part: Partial<Span>) =>
    set(i, { ...part, ...(!rows[i].days.length && { days: ALL_DAYS }) })
  const hour = (h: number) => ({ value: String(h), label: hourName(text, h), line: h === 24 })
  const some = rows.some((r) => r.days.length)
  return (
    <>
      {rows.map((row, i) => (
        <div key={i} className={cn(i > 0 && 'mt-4 border-t-2 border-(--hair) pt-4')}>
          <ToggleGroup
            multiple
            aria-label={t.search.days}
            value={row.days.map(String)}
            onValueChange={(v) =>
              set(i, { days: ALL_DAYS.filter((d) => (v as string[]).includes(String(d))) })
            }
            className="grid grid-cols-7 gap-1.5"
          >
            {weekOrder(text).map((d) => (
              <Toggle
                key={d}
                value={String(d)}
                aria-label={dayName(text, d, 'long')}
                className="key min-h-11 min-w-0 cursor-pointer rounded-md text-xs font-bold"
              >
                {dayName(text, d, 'short')}
              </Toggle>
            ))}
          </ToggleGroup>
          <div className="mt-2 flex items-center gap-2 text-base font-semibold">
            <Pick
              className="min-h-11 w-30 items-center border-b-2 px-2 text-lg tabular-nums"
              label={t.search.hourFrom}
              value={String(row.from)}
              onChange={(v) => setHours(i, { from: Number(v), to: Math.max(row.to, Number(v) + 1) })}
              options={HOURS.slice(0, -1).map(hour)}
            />
            <span className="soft">{t.search.hourBetween}</span>
            <Pick
              className="min-h-11 w-30 items-center border-b-2 px-2 text-lg tabular-nums"
              label={t.search.hourTo}
              value={String(row.to)}
              onChange={(v) => setHours(i, { to: Number(v) })}
              options={HOURS.filter((h) => h > row.from).map(hour)}
            />
            {rows.length > 1 && (
              <Button
                aria-label={t.search.removeHours}
                className="-mr-2 ml-auto grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-(--fg)/10"
                onClick={() => {
                  put(rows.filter((_, k) => k !== i))
                  focusSoon('addHours')
                }}
              >
                <XIcon aria-hidden className="size-5" />
              </Button>
            )}
          </div>
        </div>
      ))}
      <div className="mt-3 flex items-center justify-between gap-4 text-sm font-semibold">
        <Button
          id="addHours"
          className={cn('link text-left', rows.length >= MOST && 'invisible')}
          onClick={() => put([...rows, { ...rows.at(-1)!, days: [] }])}
        >
          {t.search.addHours}
        </Button>
        <Button
          className={cn('link', !some && 'invisible')}
          onClick={() => {
            put([EVENING])
            focusSoon('addHours')
          }}
        >
          {t.search.anyTime}
        </Button>
      </div>
    </>
  )
}
