import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'
import { currentText } from '../i18n/index.ts'
import type { Face } from './disc.ts'
import type { Running } from './run.ts'
import { BLEED } from './size.ts'
import { showing, uncoverWithoutDisc } from './splash.ts'

type Props = {
  front: Face
  back: Face
  searching: boolean
  turned: boolean
  keepPicture?: boolean
  className?: string
}

const percent = (n: number) => `${n * 100}%`
const CANVAS = { inset: percent(-BLEED), width: percent(1 + 2 * BLEED), height: percent(1 + 2 * BLEED) }

const loadFont = (text: string) => document.fonts.load("800 100px 'Archivo Variable'", text)

/** The disc takes a few hundred ms to start, and until then its picture stands there. `bun scripts/disc.ts` makes the ones in `public/disc`, and `index.html` asks for the first one. */
function pictureOf(face: string) {
  const { lang, t } = currentText()
  try {
    const kept: { of: string; src: string } = JSON.parse(sessionStorage.disc)
    if (kept.of === face) return kept.src
  } catch {}
  return face === JSON.stringify({ rim: t.rim, center: '?' }) ? `/disc/${lang}.webp` : null
}

export function Piece({ front, back, searching, turned, keepPicture = false, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const side = useRef(turned)
  const shown = JSON.stringify(turned ? back : front)
  const [disc, setDisc] = useState<Running | null>(null)
  const [failed, setFailed] = useState(false)
  const [lost, setLost] = useState(false)
  const isDrawn = disc !== null && !lost
  const picture = keepPicture && !isDrawn ? pictureOf(shown) : null
  const hadPicture = useRef(false)
  if (picture && !showing()) hadPicture.current = true
  const look = useRef({ front, back, turned, still: false })
  look.current = { front, back, turned, still: picture !== null }

  useEffect(() => {
    const off = new AbortController()
    const start = async () => {
      const { front, back } = look.current
      const [{ run }] = await Promise.all([import('./run.ts'), loadFont(front.rim + back.rim)])
      if (off.signal.aborted) return
      side.current = look.current.turned
      setDisc(await run(canvas.current!, grip.current!, () => look.current, side.current, off.signal))
    }
    start().catch((e) => {
      console.warn('disc', e)
      uncoverWithoutDisc()
      if (!off.signal.aborted) setFailed(true)
    })
    const { signal } = off
    canvas.current!.addEventListener('webglcontextlost', () => setLost(true), { signal })
    canvas.current!.addEventListener('webglcontextrestored', () => setLost(false), { signal })
    return () => off.abort()
  }, [])

  useEffect(() => {
    if (!disc || !keepPicture) return
    let stale = false
    const keep = async () => {
      if (showing()) {
        later = setTimeout(keep, 1000)
        return
      }
      try {
        const src = await disc.picture()
        if (!stale) sessionStorage.disc = JSON.stringify({ of: shown, src })
      } catch {}
    }
    let later = setTimeout(keep, 1000)
    return () => {
      stale = true
      clearTimeout(later)
    }
  }, [disc, keepPicture, shown])

  const faces = JSON.stringify([front, back])
  const written = useRef('')
  useEffect(() => {
    if (!disc || written.current === faces) return
    const [front, back]: Face[] = JSON.parse(faces)
    let stale = false
    loadFont(front.rim + back.rim).then(() => {
      if (stale) return
      written.current = faces
      disc.write(front, back)
    })
    return () => {
      stale = true
    }
  }, [disc, faces])

  useEffect(() => {
    if (!disc || side.current === turned) return
    side.current = turned
    disc.turnOver()
  }, [disc, turned])

  useEffect(() => disc?.search(searching), [disc, searching])

  return (
    <div aria-hidden className={cn('relative aspect-square select-none', className)}>
      {failed && !picture ? (
        <img src="/icon.svg" alt="" data-ready className="size-full p-[5%]" />
      ) : (
        <>
          <canvas
            ref={canvas}
            className={cn(
              'absolute max-w-none',
              !hadPicture.current && 'transition-opacity duration-300',
              isDrawn ? 'opacity-100' : 'opacity-0',
            )}
            style={CANVAS}
          />
          {picture && (
            <img
              src={picture}
              alt=""
              decoding="sync"
              className="absolute max-w-none"
              style={CANVAS}
              ref={(img) => {
                if (img?.complete) img.dataset.ready = ''
              }}
              onLoad={(e) => {
                e.currentTarget.dataset.ready = ''
              }}
            />
          )}
        </>
      )}
      <div
        ref={grip}
        data-grip
        className="pointer-events-auto absolute inset-[5%] cursor-grab touch-pan-y rounded-full active:cursor-grabbing"
      />
    </div>
  )
}
