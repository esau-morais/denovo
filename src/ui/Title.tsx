import { cn } from 'cn'
import { Children, type ReactNode, useEffect, useRef } from 'react'
import { nameParts, NameWrap } from './NameWrap.tsx'

export const BIG = 'clamp(44px, 6.4vw, 96px)'

const words = (x: ReactNode) =>
  Children.toArray(x).flatMap((c) => (typeof c === 'string' ? c.split(' ').flatMap(nameParts) : []))

const WIDEST_ARCHIVO_LETTER_EM = 0.72
const LONGEST_UNBROKEN_WORD = 14
const LINE_HEIGHT = 0.98

function fit(size: string, text: ReactNode) {
  const letters = Math.min(LONGEST_UNBROKEN_WORD, Math.max(1, ...words(text).map((w) => w.length)))
  return {
    fontSize: `min(${size}, ${(100 / (WIDEST_ARCHIVO_LETTER_EM * letters)).toFixed(1)}cqw)`,
    lineHeight: LINE_HEIGHT,
    minHeight: `calc(${size} * ${LINE_HEIGHT})`,
  }
}

type Props = { children: ReactNode; className?: string; size?: string; quiet?: boolean }

export function Title({ children, className, size = 'clamp(40px, 5.4vw, 80px)', quiet = false }: Props) {
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!quiet) h.current?.focus({ preventScroll: true })
  }, [quiet])
  return (
    <h1
      ref={h}
      tabIndex={-1}
      style={fit(size, children)}
      className={cn('wide break-words outline-none', className)}
    >
      {Children.map(children, (c) => (typeof c === 'string' ? <NameWrap>{c}</NameWrap> : c))}
    </h1>
  )
}
