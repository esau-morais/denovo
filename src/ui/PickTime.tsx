import { Input } from '@ui-sdk/react/input'
import { type FormEvent, type ReactNode, useState } from 'react'
import { LATEST_PLAN_MS, SOONEST_PLAN_MS } from '../../shared/time.ts'
import { useText } from '../i18n/index.ts'
import { Button } from './Button.tsx'

const DAY = 86_400_000
const SOONEST = SOONEST_PLAN_MS + 60_000
const LATEST = LATEST_PLAN_MS - DAY

const forDatetimeLocal = (ms: number) =>
  new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

type Props = {
  slots: number[]
  busy: boolean
  pick: (at: number) => Promise<unknown>
  label: string
  children?: ReactNode
}

export function PickTime({ slots, busy, pick, label, children }: Props) {
  const { t, when } = useText()
  const [custom, setCustom] = useState<string | null>(null)
  const [closed, setClosed] = useState(false)
  const now = Date.now()
  const close = () => {
    setCustom(null)
    setClosed(true)
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    close()
    pick(new Date(custom!).getTime()).catch(() => {})
  }
  return (
    <>
      <div className="mt-4 flex max-w-[620px] flex-wrap items-center gap-x-5 gap-y-3">
        {slots.map((s) => (
          <Button key={s} className="btn line" disabled={busy} onClick={() => pick(s)}>
            {when(s)}
          </Button>
        ))}
        {children}
        {custom === null && (
          <Button
            autoFocus={closed}
            className="link font-semibold"
            onClick={() => setCustom(forDatetimeLocal(slots[0] ?? now + DAY))}
          >
            {t.other}
          </Button>
        )}
      </div>
      {custom !== null && (
        <form className="mt-4 flex flex-wrap items-center gap-4" onSubmit={send}>
          <Input
            type="datetime-local"
            autoFocus
            required
            aria-label={t.other}
            value={custom}
            min={forDatetimeLocal(now + SOONEST)}
            max={forDatetimeLocal(now + LATEST)}
            onChange={(e) => setCustom(e.target.value)}
            className="min-h-14 rounded-md border-2 border-(--line) bg-transparent px-4 text-lg font-semibold"
          />
          <Button type="submit" className="btn" disabled={busy}>
            {label}
          </Button>
          <Button className="link" onClick={close}>
            {t.cancel}
          </Button>
        </form>
      )}
    </>
  )
}
