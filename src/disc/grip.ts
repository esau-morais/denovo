import type { Spin } from './spin.ts'

const clamp = (n: number) => Math.max(-1, Math.min(1, n))

export function gripOn(hold: HTMLElement, spin: Spin, kick: () => void, off: AbortSignal) {
  let from: { id: number; x: number; y: number; at: number; moved: number } | null = null

  const down = (e: PointerEvent) => {
    if (e.button || from) return
    hold.setPointerCapture(e.pointerId)
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0 }
    spin.held = true
    spin.searching = false
    spin.w.set(0, 0, 0)
    kick()
  }
  const move = (e: PointerEvent) => {
    const b = hold.getBoundingClientRect()
    if (from?.id === e.pointerId) {
      const dx = e.clientX - from.x
      const dy = e.clientY - from.y
      const r = b.width / 2
      spin.drag(dx / r, dy / r, (e.timeStamp - from.at) / 1000)
      const moved = from.moved + Math.hypot(dx, dy)
      from = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved }
      kick()
    } else if (e.pointerType === 'mouse' && !spin.calm) {
      spin.look.x = clamp(((e.clientX - b.x - b.width / 2) / innerWidth) * 1.6)
      spin.look.y = clamp(((e.clientY - b.y - b.height / 2) / innerHeight) * 1.6)
      kick()
    }
  }
  const end = (e: PointerEvent) => {
    if (from?.id !== e.pointerId) return
    const b = hold.getBoundingClientRect()
    const tap = from.moved < 6
    spin.release(e.type === 'pointercancel' || tap || e.timeStamp - from.at > 90)
    if (e.type === 'pointerup' && tap)
      spin.tap(((e.clientX - b.x) / b.width) * 2 - 1, 1 - ((e.clientY - b.y) / b.height) * 2)
    from = null
    kick()
  }

  hold.addEventListener('pointerdown', down, { signal: off })
  hold.addEventListener('pointerup', end, { signal: off })
  hold.addEventListener('pointercancel', end, { signal: off })
  addEventListener('pointermove', move, { signal: off, passive: true })
}
