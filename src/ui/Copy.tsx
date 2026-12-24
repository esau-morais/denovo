import { useState } from 'react'
import { useText } from '../i18n/index.ts'
import { Button } from './Button.tsx'
import { ReserveSpace } from './ReserveSpace.tsx'

type Props = { text: string; label: string; className?: string }

export function Copy({ text, label, className = 'link font-semibold' }: Props) {
  const { t } = useText()
  const [done, setDone] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setDone(true)
    setTimeout(() => setDone(false), 2000)
  }
  return (
    <Button className={className} onClick={copy}>
      <span aria-live="polite" className="[text-decoration:inherit]">
        <ReserveSpace show={done ? t.copied : label} all={[label, t.copied]} />
      </span>
    </Button>
  )
}
