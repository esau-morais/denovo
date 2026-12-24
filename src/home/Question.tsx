import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import { cn } from 'cn'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Piece } from '../disc/Piece.tsx'
import { useText } from '../i18n/index.ts'

export type Said = '' | 'yes' | 'no'

export function Question({ said, say }: { said: Said; say: (s: Said) => void }) {
  const { t } = useText()
  useEffect(() => () => say(''), [say])
  const lines = { '': t.tryIt, yes: t.ifYes, no: t.ifNo }
  return (
    <section className="relative z-10 py-16 md:col-start-1 md:row-start-2 md:flex md:min-h-dvh md:flex-col md:justify-center">
      <p className="max-w-[30ch] text-xl leading-snug text-pretty md:text-2xl">{t.after}</p>
      <h2 className="slim mt-5 max-w-[11ch] text-[clamp(64px,min(8.4vw,17dvh),128px)]">{t.ask}</h2>
      <ToggleGroup
        aria-label={t.ask}
        deselectable={false}
        value={said ? [said] : []}
        onValueChange={([v]) => say(v as Said)}
        className="mt-9 flex gap-3"
      >
        {(['yes', 'no'] as const).map((k) => (
          <Toggle
            key={k}
            value={k}
            className="key min-h-14 max-w-32 flex-1 cursor-pointer rounded-md text-lg font-bold"
          >
            {t[k]}
          </Toggle>
        ))}
      </ToggleGroup>
      <div aria-live="polite" className="mt-7 grid max-w-[38ch] text-lg leading-relaxed md:text-xl">
        {(Object.keys(lines) as Said[]).map((k) => (
          <p
            key={k}
            aria-hidden={k !== said}
            className={cn('[grid-area:1/1] text-pretty', k === said ? 'rise' : 'invisible', !k && 'soft')}
          >
            {lines[k]}
          </p>
        ))}
      </div>
      <Narrow className="piece pointer-events-none mt-10 -mr-16 ml-auto aspect-square w-[78vw] md:hidden">
        <Piece
          className="w-full"
          searching={false}
          turned={said === 'yes'}
          front={{ rim: t.rim, center: '?' }}
          back={{ rim: t.rim, center: '!' }}
        />
      </Narrow>
    </section>
  )
}

function Narrow({ className, children }: { className: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true)
          stop()
        }
      },
      { rootMargin: '300px' },
    )
    const begin = () => o.observe(box.current!)
    const stop = () => {
      o.disconnect()
      removeEventListener('scroll', begin)
    }
    addEventListener('scroll', begin, { once: true, passive: true })
    return stop
  }, [])
  return (
    <div ref={box} className={className}>
      {on && children}
    </div>
  )
}
