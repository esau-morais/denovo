import { useEffect, useLayoutEffect, useState } from 'react'
import { type Game, GAMES } from '../../shared/games.ts'

const ALL = Object.keys(GAMES) as Game[]
const WIDE = matchMedia('(min-width: 48rem)')

const Picture = ({ src, atOnce }: { src: string; atOnce: boolean }) => (
  <img
    src={src}
    alt=""
    decoding={atOnce ? 'sync' : 'async'}
    ref={(img) => {
      // `complete` can still be false here for a picture that the browser already has.
      if (img && performance.getEntriesByName(img.src).length) img.dataset.ready = ''
    }}
    onLoad={(e) => {
      e.currentTarget.dataset.ready = ''
    }}
  />
)

export function Scene({ game, centred = false }: { game: Game; centred?: boolean }) {
  const [wide, setWide] = useState(WIDE.matches)
  const [rest, setRest] = useState(false)
  useLayoutEffect(() => {
    document.documentElement.dataset.game = game
    try {
      sessionStorage.game = game
    } catch {}
    // getComputedStyle makes the browser recalculate styles at once, which would delay the click.
    const next = requestAnimationFrame(() => {
      const page = getComputedStyle(document.documentElement).getPropertyValue('--bg')
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', page)
    })
    return () => cancelAnimationFrame(next)
  }, [game])
  useEffect(() => {
    const on = () => setWide(WIDE.matches)
    const later = setTimeout(() => {
      setRest(true)
      document.documentElement.classList.add('fades')
    }, 1200)
    WIDE.addEventListener('change', on)
    return () => {
      WIDE.removeEventListener('change', on)
      clearTimeout(later)
    }
  }, [])
  return (
    <>
      <div className="paint" aria-hidden>
        {ALL.map((g) => (
          <i key={g} data-game={g} data-on={g === game || undefined} />
        ))}
      </div>
      <div className="scene" data-centred={centred || undefined} aria-hidden>
        {ALL.map((g) => (
          <div key={g} data-game={g} data-on={g === game || undefined}>
            {(rest || g === game) && (
              <Picture key={String(wide)} src={`/scene/${g}${wide ? '' : '-phone'}.webp`} atOnce={!rest} />
            )}
            {centred && wide && g === game && <Picture src={`/scene/${g}.webp`} atOnce={!rest} />}
          </div>
        ))}
      </div>
    </>
  )
}

export const Ring = ({ game }: { game: Game }) => (
  <img
    src="/scene/ring.svg"
    alt=""
    aria-hidden
    decoding="async"
    className="halo"
    data-on={game === 'lol' || undefined}
  />
)
