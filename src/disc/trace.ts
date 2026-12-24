import { Path, Shape, ShapeUtils, Vector2 } from 'three'

export function trace(data: Uint8ClampedArray, w: number, h: number): Vector2[][] {
  const v = (x: number, y: number) => data[(y * w + x) * 4 + 3]
  const cut = 127.5
  const point = (key: number) => {
    const cell = key >> 1,
      x = cell % w,
      y = (cell - x) / w
    const [bx, by] = key & 1 ? [x, y + 1] : [x + 1, y]
    const a = v(x, y),
      t = (cut - a) / (v(bx, by) - a)
    return new Vector2(x + (bx - x) * t, y + (by - y) * t)
  }
  const T = 0,
    R = 1,
    B = 2,
    L = 3
  const cases = [
    [],
    [L, T],
    [T, R],
    [L, R],
    [R, B],
    [L, T, R, B],
    [T, B],
    [L, B],
    [B, L],
    [B, T],
    [T, R, B, L],
    [B, R],
    [R, L],
    [R, T],
    [T, L],
    [],
  ]
  const next = new Map<number, number>()
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const c =
        cases[
          Number(v(x, y) > cut) |
            (Number(v(x + 1, y) > cut) << 1) |
            (Number(v(x + 1, y + 1) > cut) << 2) |
            (Number(v(x, y + 1) > cut) << 3)
        ]
      const cell = y * w + x
      const edge = [cell * 2, (cell + 1) * 2 + 1, (cell + w) * 2, cell * 2 + 1]
      for (let i = 0; i < c.length; i += 2) next.set(edge[c[i]], edge[c[i + 1]])
    }
  const loops: Vector2[][] = []
  while (next.size) {
    const start: number = next.keys().next().value!
    const loop: Vector2[] = []
    for (let k: number | undefined = start; k !== undefined;) {
      loop.push(point(k))
      const to: number | undefined = next.get(k)
      next.delete(k)
      k = to === start ? undefined : to
    }
    if (loop.length > 8) loops.push(sharpen(simplify(loop, 0.22)))
  }
  return loops
}

function simplify(p: Vector2[], tolerance: number) {
  const keep = new Set([0, p.length >> 1, p.length - 1])
  const stack = [
    [0, p.length >> 1],
    [p.length >> 1, p.length - 1],
  ]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const dx = p[b].x - p[a].x,
      dy = p[b].y - p[a].y,
      len = Math.hypot(dx, dy) || 1
    let far = tolerance,
      at = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((p[i].x - p[a].x) * dy - (p[i].y - p[a].y) * dx) / len
      if (d > far) {
        far = d
        at = i
      }
    }
    if (at > 0) {
      keep.add(at)
      stack.push([a, at], [at, b])
    }
  }
  return [...keep].sort((a, b) => a - b).map((i) => p[i])
}

/** three.js bevels each outline point on its own, so corner steps shorter than the bevel would fold over each other. */
function sharpen(p: Vector2[], short = 3.2) {
  const at = (i: number) => p[(i + p.length) % p.length]
  for (let i = 0; p.length > 4 && i < p.length;) {
    const a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2)
    const chord = Math.hypot(c.x - a.x, c.y - a.y) || 1
    if (Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / chord < 0.2) {
      p.splice(i, 1)
      i = Math.max(0, i - 2)
      continue
    }
    if (b.distanceTo(c) >= short) {
      i++
      continue
    }
    const ux = b.x - a.x,
      uy = b.y - a.y,
      vx = d.x - c.x,
      vy = d.y - c.y,
      cross = ux * vy - uy * vx
    const middle = new Vector2((b.x + c.x) / 2, (b.y + c.y) / 2)
    const t = cross ? ((c.x - a.x) * vy - (c.y - a.y) * vx) / cross : 0
    const meet = new Vector2(a.x + ux * t, a.y + uy * t)
    b.copy(cross && meet.distanceTo(middle) < short * 1.5 ? meet : middle)
    p.splice((i + 1) % p.length, 1)
    i = Math.max(0, i - 2)
  }
  return p
}

const inside = (q: Vector2, p: Vector2[]) => {
  let hit = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i].y > q.y !== p[j].y > q.y &&
      q.x < ((p[j].x - p[i].x) * (q.y - p[i].y)) / (p[j].y - p[i].y) + p[i].x
    )
      hit = !hit
  return hit
}

export function shapesOf(loops: Vector2[][]) {
  const sized = loops
    .filter((l) => l.length > 2)
    .map((l) => ({ l, area: ShapeUtils.area(l) }))
    .sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  const solid = Math.sign(sized[0]?.area ?? 1)
  const shapes = sized
    .filter((s) => Math.sign(s.area) === solid)
    .map((s) => ({ ...s, shape: new Shape(s.l) }))
  for (const hole of sized.filter((s) => Math.sign(s.area) !== solid))
    shapes
      .findLast((s) => Math.abs(s.area) > Math.abs(hole.area) && inside(hole.l[0], s.l))
      ?.shape.holes.push(new Path(hole.l))
  return shapes.map((s) => s.shape)
}
