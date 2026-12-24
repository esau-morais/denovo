import { Quaternion, Vector3 } from 'three'
import { facing, REST } from './disc.ts'

const WIND = 0.2,
  TRAVEL = 0.95,
  TURN = TRAVEL + 0.2
export const END = WIND + TRAVEL
const out = new Vector3(0, 0, 1),
  roll = new Quaternion()

export const APPEAR = 0.3
export const appear = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t / APPEAR))) ** 4

const smooth = (u: number) => u * u * (3 - 2 * u)
const easeLaunch = (u: number) => (u >= 1 ? 1 : 1 - (1 - Math.max(0, u) ** 1.55) ** 2.4)

export function intro(t: number) {
  const wound = smooth(Math.min(1, t / WIND)),
    u = Math.max(0, t - WIND)
  const travel = easeLaunch(u / TRAVEL),
    arc = Math.sin(Math.PI * travel)
  const turn = -0.32 * wound + (Math.PI * 2 + 0.32) * easeLaunch(u / TURN)
  const q = facing(REST.yaw + turn, REST.pitch + 0.34 * arc).premultiply(
    roll.setFromAxisAngle(out, -0.2 * arc),
  )
  return {
    q,
    travel,
    arc,
    size: 1 - 0.07 * wound * (1 - travel),
    lift: 0.3 * Math.sin(Math.PI * Math.min(1, u / TRAVEL) ** 1.2),
    wipe: easeLaunch(u / (TRAVEL * 0.9)),
    shade: smooth(Math.max(0, travel - 0.75) / 0.25),
  }
}

export function alongInPerspective(
  from: { x: number; y: number; w: number },
  to: { x: number; y: number; w: number },
  p: number,
) {
  const far = (to.w / from.w) * (1 - p),
    z = far + p
  return { x: (from.x * far + to.x * p) / z, y: (from.y * far + to.y * p) / z, scale: 1 / z }
}
