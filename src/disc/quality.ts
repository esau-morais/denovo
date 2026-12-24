import type { Quaternion } from 'three'
import type { Disc } from './disc.ts'
import { widest } from './splash.ts'

const LOWEST = 0.3

export function qualityOf(canvas: HTMLCanvasElement, disc: Disc) {
  let detail = 1
  let slow = 0
  let px = 0
  let awake = 0

  const fit = () => {
    const sharp = Math.max(1.5, Math.min(2, devicePixelRatio))
    const next = Math.round(Math.min(1800, widest(canvas.clientWidth) * sharp) * detail)
    if (next === px) return
    px = next
    disc.resize(px)
  }
  const lower = () => {
    if (detail === 1) disc.simplify()
    detail *= 0.65
    slow = 0
    fit()
  }

  return {
    fit,
    async lowerUntilSmooth(q: Quaternion) {
      fit()
      let cost = await disc.warm(q)
      while (cost > 20 && detail > LOWEST) {
        lower()
        disc.cost(q)
        cost = disc.cost(q)
      }
      return cost
    },
    pace(gap: number, now: number) {
      if (now < awake) return
      slow = gap > 30 ? slow + (gap > 200 ? 12 : gap > 90 ? 4 : 1) : Math.max(0, slow - 1)
      if (slow >= 12 && detail >= LOWEST) lower()
    },
    backFromHiddenTab() {
      slow = 0
      awake = performance.now() + 1000
    },
    tryFullQuality(q: Quaternion) {
      if (detail === 1) return false
      const was = detail
      detail = 1
      slow = 0
      disc.simplify(false)
      fit()
      disc.cost(q)
      if (Math.min(disc.cost(q), disc.cost(q)) < 14) return true
      detail = was
      disc.simplify()
      fit()
      return true
    },
  }
}
