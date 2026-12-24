import type { Disc } from './disc.ts'
import { alongInPerspective, APPEAR, appear, END, intro } from './intro.ts'
import { BLEED } from './size.ts'
import type { Spin } from './spin.ts'
import { take } from './splash.ts'

const LONGEST_MS = 2500

export const first = intro(0).q

export function openingOf(
  canvas: HTMLCanvasElement,
  disc: Disc,
  spin: Spin,
  light: { x: number; y: number },
) {
  let rate = 1
  let clock = -APPEAR
  const scene = take(() => {
    rate = 5
  })
  if (!scene) return null
  canvas.style.transition = 'none'
  canvas.style.willChange = 'transform'

  const step = (gap: number) => {
    if (clock === END) return false
    const before = clock
    clock = Math.min(END, clock + Math.min(gap, 0.05) * rate)
    const p = intro(Math.max(0, clock))
    const here = appear(clock + APPEAR)
    const b = canvas.parentElement!.getBoundingClientRect()
    const to = { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width * (1 + 2 * BLEED) }
    const at = alongInPerspective(scene.from, to, p.travel)
    const rise = p.arc * innerHeight * 0.06
    const scale = at.scale * p.size * (0.7 + 0.3 * here)
    canvas.style.transform = `translate(${at.x - to.x}px, ${at.y - to.y - rise}px) scale(${scale})`
    canvas.style.opacity = String(Math.min(1, here * 1.6))
    if (before <= 0 && clock > 0) scene.launch()
    disc.shade(p.shade)
    disc.draw(p.q, p.lift, light.x + p.arc * 0.3, light.y)
    scene.wipe(p.wipe)
    if (clock < END) return true

    const was = intro(END - 0.008)
    spin.land(was.q, p.q, p.lift, p.lift - was.lift, 0.008)
    canvas.style.transform = canvas.style.willChange = canvas.style.opacity = ''
    clearTimeout(limit)
    scene.end()
    return false
  }
  const limit = setTimeout(() => {
    rate = Infinity
    step(1)
  }, LONGEST_MS)
  return step
}
