import { BLEED, FILL } from './size.ts'

const root = document.documentElement
const el = document.getElementById('splash')
const panel = el?.querySelector('i'),
  ring = el?.querySelector('b')
let skip = () => uncoverWithoutDisc()
let here = false,
  flying = false
const off = new AbortController()

export const showing = () => root.classList.contains('intro')

let done = () => {}
const gone = new Promise<void>((ok) => {
  done = ok
})

function end() {
  off.abort()
  done()
  root.classList.remove('intro', 'lit')
  el?.remove()
}

function wipe(n: number) {
  panel!.style.transform = `translateX(${n * 100}%) skewX(-14deg)`
  root.classList.toggle('lit', n > 0.86)
}

export function uncoverWithoutDisc() {
  if (!showing() || flying || off.signal.aborted) return
  off.abort()
  root.classList.add('launch')
  setTimeout(() => root.classList.add('lit'), 290)
  ring!.animate({ opacity: [1, 0] }, { duration: 180, fill: 'forwards' })
  panel!
    .animate(
      { transform: ['translateX(0) skewX(-14deg)', 'translateX(100%) skewX(-14deg)'] },
      { duration: 520, easing: 'cubic-bezier(0.6, 0, 0.15, 1)', fill: 'forwards' },
    )
    .finished.then(end, end)
}

export async function breathe() {
  await new Promise((ok) => setTimeout(ok))
  if (showing() && off.signal.aborted) await gone
}

export const stopShortWait = () => {
  here = true
}

const canvasWidthOverRing = () => (ring!.offsetWidth / FILL) * (1 + 2 * BLEED)

export const widest = (w: number) => (showing() ? Math.max(w, canvasWidthOverRing()) : w)

export function take(onSkip: () => void) {
  if (!showing() || off.signal.aborted) return null
  skip = onSkip
  flying = true
  const from = { x: el!.clientWidth / 2, y: el!.clientHeight / 2, w: canvasWidthOverRing() }
  ring!.animate({ opacity: [1, 0] }, { duration: 160, fill: 'forwards' })
  return { from, launch: () => root.classList.add('launch'), wipe, end }
}

if (showing()) {
  history.scrollRestoration = 'manual'
  setTimeout(() => {
    if (!here) uncoverWithoutDisc()
  }, 3000)
  setTimeout(uncoverWithoutDisc, 5500)
  const on = { capture: true, passive: true, signal: off.signal }
  for (const type of ['pointerdown', 'wheel', 'touchmove']) addEventListener(type, () => skip(), on)
  addEventListener(
    'keydown',
    (e) => {
      if (!e.ctrlKey && !e.altKey && !e.metaKey && /^(Escape|Enter| |Tab|Arrow.+|Page.+)$/.test(e.key)) skip()
    },
    on,
  )
}
