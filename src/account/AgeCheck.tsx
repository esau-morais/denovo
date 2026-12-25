import { useMutation } from '@tanstack/react-query'
import { createDateInputController, DateInput, DateInputSegment } from '@ui-sdk/react/date-input'
import { cn } from 'cn'
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { remember } from '../home/lastVisit.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { queryClient } from '../lib/query.ts'
import { useFail } from '../stage/problem.ts'
import { useStage } from '../stage/show.ts'
import { Button } from '../ui/Button.tsx'
import { Title } from '../ui/Title.tsx'
import { meQuery, refreshMe } from './me.ts'

const AUTO = { day: 'bday-day', month: 'bday-month', year: 'bday-year' }
type Part = keyof typeof AUTO

export function AgeCheck() {
  const { t } = useText()
  const fail = useFail()
  const [bad, setBad] = useState('')
  const [date] = useState(createDateInputController)
  const [keyboard] = useState(() => matchMedia('(pointer: fine)').matches)
  const typed = useRef(false)
  const moved = useRef<EventTarget | null>(null)
  useStage({})
  useEffect(() => {
    if (keyboard) date.focus()
  }, [date, keyboard])

  const check = useMutation({
    mutationFn: (birth: string) => api<{ adult: boolean }>('/age', { birth }),
    onSuccess: async ({ adult }) => {
      if (adult) return refreshMe()
      remember(null)
      queryClient.setQueryData(meQuery.queryKey, null)
      fail('under')
    },
    onError: (e) => setBad(e.message === 'date' ? t.ageBad : e.message === 'slow' ? t.slow : t.retry),
  })
  const send = (e: FormEvent) => {
    e.preventDefault()
    const birth = date.getValue()
    setBad(birth ? '' : t.ageBad)
    if (birth) check.mutate(birth)
  }
  /** UI SDK moves on when a part is full, so a Tab pressed out of habit must not skip the next part. */
  const keys = (e: KeyboardEvent) => {
    const justMoved = moved.current === e.target && !(e.target as HTMLInputElement).value
    if (e.key === 'Tab' && !e.shiftKey && justMoved) e.preventDefault()
    moved.current = null
    typed.current = /^\d$/.test(e.key)
  }

  return (
    <form noValidate onSubmit={send}>
      <Title quiet={keyboard} className="max-w-[11ch]">
        {t.ageH}
      </Title>
      <p id="age-why" className="mt-6 max-w-[40ch] text-lg leading-relaxed">
        {t.ageWhy}
      </p>
      <DateInput
        controller={date}
        locale={navigator.language}
        min="1900-01-01"
        aria-label={t.ageH}
        aria-describedby="age-why"
        onValueChange={() => setBad('')}
        onKeyDown={keys}
        onPointerDown={() => {
          typed.current = false
        }}
        onFocus={(e) => {
          moved.current = typed.current ? e.target : null
        }}
        className="mt-6 flex w-fit cursor-text overflow-hidden rounded-md border-2 border-current"
      >
        {({ segments }) =>
          segments
            .filter((s) => s.editable)
            .map((s) => (
              <label
                key={s.key}
                className="block cursor-text border-current not-first:border-l-2 px-3.5 pt-2 pb-1.5 focus-within:bg-(--fg) focus-within:text-(--bg)"
              >
                <span className="block text-xs font-semibold">{t[s.type as Part]}</span>
                <DateInputSegment
                  segment={s}
                  aria-label={t[s.type as Part]}
                  autoComplete={AUTO[s.type as Part]}
                  className={cn(
                    'block bg-transparent text-3xl font-bold tabular-nums outline-none selection:bg-(--bg) selection:text-(--fg) placeholder:font-medium placeholder:text-current placeholder:opacity-45',
                    s.type === 'year' ? 'w-[2.9em]' : 'w-[1.9em]',
                  )}
                />
              </label>
            ))
        }
      </DateInput>
      <div className="mt-6 flex items-center gap-4">
        <Button type="submit" className="btn" disabled={check.isPending}>
          {t.ageGo}
        </Button>
        <p role="alert" className="font-semibold">
          {bad}
        </p>
      </div>
    </form>
  )
}
