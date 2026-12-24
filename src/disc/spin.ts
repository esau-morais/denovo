import { Quaternion, Vector3 } from 'three'
import { facing, REST } from './disc.ts'

const SEARCH = 2.1
const TAP = 20
const MAX = 24
const v = new Vector3(),
  up = new Vector3(),
  upright = new Vector3(0, Math.cos(0.2), Math.sin(0.2)),
  dq = new Quaternion()

export class Spin {
  q = facing(-2.4, 0.5)
  w = new Vector3(0, 7, 0)
  lift = 0
  private liftSpeed = 0
  held = false
  searching = false
  face = 0
  look = { x: 0, y: 0 }

  constructor(public calm: boolean) {
    if (calm) this.rest()
  }

  rest() {
    this.searching = false
    this.look = { x: 0, y: 0 }
    this.lift = this.liftSpeed = 0
    this.w.set(0, 0, 0)
    this.q = this.goal()
  }

  land(before: Quaternion, now: Quaternion, lift: number, rise: number, dt: number) {
    this.q.copy(now)
    dq.copy(now).multiply(before.clone().invert())
    if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w)
    this.w.set(dq.x, dq.y, dq.z).multiplyScalar(2 / dt)
    this.lift = lift
    this.liftSpeed = rise / dt
  }

  goal() {
    return facing(REST.yaw + this.look.x * 0.24, REST.pitch + this.look.y * 0.1, this.face)
  }

  turnOver() {
    this.face++
    this.searching = false
    if (this.calm) return
    this.w.y += 9
    this.liftSpeed += 2
  }

  tap(x: number, y: number) {
    if (this.calm) return
    const d = Math.hypot(x, y)
    this.w.add(d < 0.15 ? v.set(0, TAP, 0) : v.set((-y / d) * TAP, (x / d) * TAP, 0)).clampLength(0, MAX)
    this.liftSpeed += 3.2
  }

  drag(dx: number, dy: number, dt: number) {
    const angle = Math.hypot(dx, dy)
    if (!angle) return
    v.set(dy / angle, dx / angle, 0)
    this.q.premultiply(dq.setFromAxisAngle(v, angle))
    this.w.lerp(v.multiplyScalar(angle / Math.max(dt, 0.004)), 0.45).clampLength(0, MAX)
  }

  release(stale: boolean) {
    this.held = false
    if (stale || this.calm) this.w.set(0, 0, 0)
  }

  step(dt: number) {
    const steps = Math.ceil(dt / 0.008)
    let far = 0
    for (let i = 0; i < steps; i++) far = this.tick(dt / steps)
    const lifting = Math.abs(this.lift - this.liftGoal()) + Math.abs(this.liftSpeed) > 0.002
    return lifting || (!this.held && (this.searching || far > 0.003 || this.w.length() > 0.015))
  }

  private liftGoal() {
    return this.held && !this.calm ? -0.1 : 0
  }

  private tick(h: number) {
    this.liftSpeed += (-130 * (this.lift - this.liftGoal()) - 15 * this.liftSpeed) * h
    this.lift += this.liftSpeed * h
    if (this.held) return 0
    if (this.searching) {
      up.set(0, 1, 0).applyQuaternion(this.q).cross(upright)
      this.w.addScaledVector(up, 34 * h)
      this.w.x *= Math.exp(-3.4 * h)
      this.w.z *= Math.exp(-3.4 * h)
      this.w.y += (SEARCH - this.w.y) * (1 - Math.exp(-4 * h))
      this.turn(h)
      return 1
    }
    const e = this.goal().multiply(dq.copy(this.q).invert())
    if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w)
    const s = Math.hypot(e.x, e.y, e.z),
      angle = 2 * Math.atan2(s, e.w)
    if (this.calm) {
      this.q.slerp(this.goal(), 1 - Math.exp(-14 * h))
      return angle
    }
    const fast = 1 + (this.w.length() / 7) ** 2
    if (s > 1e-6) this.w.addScaledVector(v.set(e.x, e.y, e.z), ((36 / fast) * angle * h) / s)
    this.w.multiplyScalar(Math.exp((-5.6 / Math.sqrt(fast)) * h))
    this.turn(h)
    return angle
  }

  private turn(h: number) {
    const speed = this.w.length()
    if (speed > 1e-6)
      this.q.premultiply(dq.setFromAxisAngle(v.copy(this.w).divideScalar(speed), speed * h)).normalize()
  }
}
