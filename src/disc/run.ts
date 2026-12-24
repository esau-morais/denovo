import { Disc, type Face } from './disc.ts'
import { gripOn } from './grip.ts'
import { first, openingOf } from './opening.ts'
import { qualityOf } from './quality.ts'
import { Spin } from './spin.ts'
import { breathe, showing, stopShortWait, uncoverWithoutDisc } from './splash.ts'

const CALM = matchMedia('(prefers-reduced-motion: reduce)')
const SEARCH_TURN_MS = 2400
const FADE_MS = 240

export type Running = {
  write: (front: Face, back: Face) => void
  turnOver: () => void
  search: (on: boolean) => void
  picture: () => Promise<string>
}

export async function run(
  canvas: HTMLCanvasElement,
  hold: HTMLElement,
  look: () => { front: Face; back: Face; still: boolean },
  turned: boolean,
  off: AbortSignal,
): Promise<Running | null> {
  stopShortWait()
  await breathe()
  if (off.aborted) return null

  const disc = new Disc(canvas)
  off.addEventListener('abort', () => disc.dispose())
  const spin = new Spin(CALM.matches)
  if (turned) spin.face = 1
  const quality = qualityOf(canvas, disc)
  const { front, back, still } = look()
  if ((still && !showing()) || spin.calm) spin.rest()
  disc.faces(front, back)
  await breathe()
  if (off.aborted) return null

  const light = { x: -0.5, y: 0.6 }
  let opening: ReturnType<typeof openingOf> = null
  if (showing()) {
    disc.shade(0)
    const cost = await quality.lowerUntilSmooth(first)
    if (off.aborted) return null
    if (cost > 60) uncoverWithoutDisc()
    else opening = openingOf(canvas, disc, spin, light)
    if (!opening) disc.shade(1)
  }

  let raf = 0
  let last = 0
  let inView = true
  const draw = () => disc.draw(spin.q, spin.lift, light.x, light.y)
  const frame = (now: number) => {
    raf = 0
    const gap = last && now - last
    if (last) quality.pace(gap, now)
    if (opening) {
      if (!opening(gap / 1000)) opening = null
      last = now
      raf = requestAnimationFrame(frame)
      return
    }
    const dt = last ? Math.min(0.04, gap / 1000) : 0.016
    last = now
    const dx = -0.5 + spin.look.x * 0.1 - light.x
    const dy = 0.6 - spin.look.y * 0.05 - light.y
    const ease = 1 - Math.exp(-7 * dt)
    light.x += dx * ease
    light.y += dy * ease
    const moving = spin.step(dt) || (Math.abs(dx) + Math.abs(dy)) * (1 - ease) > 0.002
    draw()
    if (moving && inView) raf = requestAnimationFrame(frame)
    else {
      last = 0
      if (!moving && !spin.held && quality.tryFullQuality(spin.q)) draw()
    }
  }
  const kick = () => {
    if (!raf && (inView || opening)) raf = requestAnimationFrame(frame)
  }

  let turning = 0
  const search = (on: boolean) => {
    clearTimeout(turning)
    spin.searching = on && !spin.calm
    if (spin.searching)
      turning = window.setTimeout(() => {
        spin.searching = false
      }, SEARCH_TURN_MS)
    kick()
  }
  const settle = () => {
    spin.rest()
    kick()
  }

  const size = new ResizeObserver(() => {
    quality.fit()
    kick()
  })
  size.observe(canvas)
  const view = new IntersectionObserver((all) => {
    inView = all.at(-1)!.isIntersecting
    if (inView) kick()
  })
  view.observe(canvas)
  gripOn(hold, spin, kick, off)
  const calmChanged = () => {
    spin.calm = CALM.matches
    if (spin.calm) settle()
  }
  CALM.addEventListener('change', calmChanged, { signal: off })
  const graphicsBack = () => {
    disc.drawReflectionsAgain()
    draw()
    kick()
  }
  canvas.addEventListener('webglcontextrestored', graphicsBack, { signal: off })
  const seen = () => {
    last = 0
    quality.backFromHiddenTab()
    if (!document.hidden) kick()
  }
  document.addEventListener('visibilitychange', seen, { signal: off })
  off.addEventListener('abort', () => {
    cancelAnimationFrame(raf)
    clearTimeout(turning)
    size.disconnect()
    view.disconnect()
  })
  if (opening) frame(performance.now())
  if (still && !opening) {
    spin.rest()
    quality.fit()
    draw()
  }

  return {
    async picture() {
      if (canvas.getContext('webgl2')?.isContextLost()) throw new Error('The browser took the graphics away')
      const rest = new Spin(true)
      rest.face = spin.face
      disc.draw(rest.goal(), 0, -0.5, 0.6)
      const blob = new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.9))
      draw()
      return `data:image/webp;base64,${new Uint8Array(await (await blob)!.arrayBuffer()).toBase64()}`
    },
    write(front, back) {
      disc.faces(front, back)
      kick()
    },
    turnOver() {
      spin.turnOver()
      if (!spin.calm) return kick()
      canvas.animate({ opacity: [1, 0, 1] }, FADE_MS)
      setTimeout(() => off.aborted || settle(), FADE_MS / 2)
    },
    search,
  }
}
