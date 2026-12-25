import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/react/calendar'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { cn } from 'cn'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useText } from '../i18n/index.ts'
import { Button } from './Button.tsx'
import { dialogLook } from './dialogLook.ts'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './Select.tsx'
import { dayOf, firstAndLastDay, halfHours, moveTo, startOn } from './when.ts'

const TURN_LOOK =
  'grid size-11 cursor-pointer place-items-center rounded-md hover:bg-(--deep) data-disabled:pointer-events-none data-disabled:opacity-25 sm:pointer-fine:size-9'
const DAY_LOOK = cn(
  'h-10 cursor-pointer rounded-md text-center align-middle text-base font-semibold tabular-nums select-none sm:pointer-fine:h-9',
  'hover:not-aria-selected:bg-(--deep) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--text)',
  'data-today:underline data-today:decoration-2 data-today:underline-offset-4',
  'aria-selected:bg-(--fg) aria-selected:font-extrabold aria-selected:text-(--on)',
  'data-disabled:pointer-events-none data-disabled:font-normal data-disabled:text-(--soft) data-disabled:opacity-45',
)

function showInTheMiddle(chosen: HTMLElement | null) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const list = chosen?.closest('[role=listbox]')
      if (!list || !chosen) return
      const [l, c] = [list, chosen].map((e) => e.getBoundingClientRect())
      list.scrollTop += c.top + c.height / 2 - (l.top + l.height / 2)
    }),
  )
}

type Choice = { from?: number; label: string; send: (at: number) => unknown; close: () => void }

function Form({ from, label, send, close }: Choice) {
  const { t, locale, hour } = useText()
  const [now] = useState(Date.now)
  const [at, setAt] = useState(() => startOn(from, now))
  const sent = useRef(false)
  const [min, max] = firstAndLastDay(now)
  const hours = halfHours(dayOf(at), now).map((h) => ({ value: String(h), label: hour(h) }))
  return (
    <>
      <Calendar
        locale={locale}
        value={dayOf(at)}
        min={min}
        max={max}
        fixedWeeks
        onValueChange={(day) => typeof day === 'string' && setAt(moveTo(day, at, now))}
        className="mt-3"
      >
        <div className="flex items-center justify-between">
          <CalendarPrevious aria-label={t.monthBefore} className={TURN_LOOK}>
            <ChevronLeftIcon aria-hidden className="size-5" />
          </CalendarPrevious>
          <CalendarHeading className="text-base font-bold first-letter:uppercase" />
          <CalendarNext aria-label={t.monthAfter} className={TURN_LOOK}>
            <ChevronRightIcon aria-hidden className="size-5" />
          </CalendarNext>
        </div>
        <CalendarGrid className="w-full table-fixed border-separate border-spacing-0">
          <CalendarWeekdays>
            {(index) => <CalendarWeekday index={index} className="soft h-7 text-xs font-semibold" />}
          </CalendarWeekdays>
          <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} className={DAY_LOOK} />}</CalendarWeeks>
        </CalendarGrid>
      </Calendar>
      <Select
        items={hours}
        value={String(at)}
        presentation="auto"
        onValueChange={(h) => h !== null && setAt(Number(h))}
      >
        <SelectTrigger
          aria-label={t.hour}
          className="key mt-3 min-h-11 w-full items-center justify-between rounded-md border-b-2 px-4 text-base tabular-nums"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          alignItemWithTrigger={false}
          aria-label={t.hour}
          className="data-[presentation=popover]:max-h-[min(15rem,var(--available-height))] data-[presentation=sheet]:max-h-[45dvh]"
        >
          {hours.map((h) => (
            <SelectItem
              key={h.value}
              value={h.value}
              ref={h.value === String(at) ? showInTheMiddle : undefined}
              className="tabular-nums"
            >
              {h.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <DialogClose className={cn(dialogLook.button, 'key')}>{t.cancel}</DialogClose>
        <Button
          className={cn(dialogLook.button, 'go')}
          onClick={() => {
            if (sent.current) return
            sent.current = true
            close()
            send(at)
          }}
        >
          {label}
        </Button>
      </div>
    </>
  )
}

type Props = Choice & { open: boolean }

export function PickTime({ open, close, ...pick }: Props) {
  const { t } = useText()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()} presentation="auto">
      <DialogBackdrop className={dialogLook.backdrop} />
      <DialogContent
        initialFocus="[role=gridcell][aria-selected=true]"
        className="card p-5 outline-none data-[presentation=dialog]:fixed data-[presentation=dialog]:inset-0 data-[presentation=dialog]:m-auto data-[presentation=dialog]:h-fit data-[presentation=dialog]:max-h-[calc(100dvh-24px)] data-[presentation=dialog]:w-[min(360px,100vw-40px)] data-[presentation=dialog]:overflow-y-auto data-[presentation=dialog]:transition-[opacity,translate] data-[presentation=dialog]:duration-150 data-[presentation=dialog]:ease-out data-[presentation=dialog]:data-ending-style:opacity-0 data-[presentation=dialog]:data-starting-style:translate-y-2 data-[presentation=dialog]:data-starting-style:opacity-0 data-[presentation=sheet]:pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <DialogTitle className={dialogLook.title}>{t.other}</DialogTitle>
        <Form close={close} {...pick} />
      </DialogContent>
    </Dialog>
  )
}
