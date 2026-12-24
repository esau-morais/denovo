import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  type ExtrudeGeometryOptions,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NoToneMapping,
  Path,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  Shape,
  Vector3,
  WebGLRenderer,
} from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { WallShadow } from './shadow.ts'
import { BLEED } from './size.ts'
import { shapesOf, trace } from './trace.ts'

export type Face = { rim: string; center: string }
const EYE = 6.21
const FONT = "'Archivo Variable', sans-serif"
const HALF = 0.085
const TAU = Math.PI * 2

const FACES = 0
const WALLS = 1
function solid(shapes: Shape | Shape[], o: ExtrudeGeometryOptions, crease = 0.55) {
  const all = new ExtrudeGeometry(shapes, { curveSegments: 1, ...o })
  const part = (material: number) => {
    const g = new BufferGeometry()
    const of = all.groups.filter((x) => x.materialIndex === material)
    for (const name of ['position', 'normal']) {
      const from = all.getAttribute(name).array as Float32Array
      const to = new Float32Array(of.reduce((n, x) => n + x.count, 0) * 3)
      let at = 0
      for (const x of of) {
        to.set(from.subarray(x.start * 3, (x.start + x.count) * 3), at)
        at += x.count * 3
      }
      g.setAttribute(name, new BufferAttribute(to, 3))
    }
    return g
  }
  return mergeGeometries([part(FACES), toCreasedNormals(part(WALLS), crease)])
}
const circle = <P extends Path>(path: P, r: (a: number) => number, n: number) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      d = r(a)
    if (i) path.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    else path.moveTo(Math.cos(a) * d, Math.sin(a) * d)
  }
  path.closePath()
  return path
}
const ring = (outer: number, inner: number, height: number, bevel: number) => {
  const s = circle(new Shape(), () => outer - bevel, 180)
  s.holes.push(circle(new Path(), () => inner + bevel, 180))
  return solid(s, { depth: height - bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 })
}

function body() {
  const reeds = 150,
    bevel = 0.018
  const s = circle(new Shape(), (a) => 0.982 - 0.007 * (0.5 + 0.5 * Math.cos(a * reeds)), reeds * 6)
  for (const k of [0, 1, 2]) {
    const mid = Math.PI / 2 + (k * TAU) / 3,
      half = 0.62,
      r = 0.575,
      w = 0.058 + bevel,
      n = 40
    const p = new Path()
    for (let i = 0; i <= n; i++) {
      const a = mid - half + (2 * half * i) / n
      p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (r + w), Math.sin(a) * (r + w))
    }
    for (const [end, dir] of [
      [mid + half, 1],
      [mid - half, -1],
    ]) {
      if (dir < 0)
        for (let i = 1; i < n; i++) {
          const a = mid + half - (2 * half * i) / n
          p.lineTo(Math.cos(a) * (r - w), Math.sin(a) * (r - w))
        }
      for (let i = 1; i <= 16; i++) {
        const b = end + (dir > 0 ? (Math.PI * i) / 16 : Math.PI + (Math.PI * i) / 16)
        p.lineTo(Math.cos(end) * r + Math.cos(b) * w, Math.sin(end) * r + Math.sin(b) * w)
      }
    }
    s.holes.push(p)
  }
  return solid(
    s,
    { depth: 2 * (HALF - bevel), bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 },
    0.7,
  ).translate(0, 0, bevel - HALF)
}

const glyphs = new Map<string, { geometry: BufferGeometry | null; width: number }>()
function glyph(ch: string, weight: number, px: number, height: number) {
  const key = `${ch}${weight}${px}`
  const known = glyphs.get(key)
  if (known) return known
  const probe = new OffscreenCanvas(1, 1).getContext('2d')!
  const style = (g: OffscreenCanvasRenderingContext2D) => {
    g.font = `${weight} ${px}px ${FONT}`
    g.fontStretch = 'expanded'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
  }
  style(probe)
  const width = probe.measureText(ch).width
  const w = Math.ceil(width + px * 0.5),
    h = Math.ceil(px * 1.7)
  const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
  style(g)
  const base = Math.round(px * 1.15)
  g.fillText(ch, w / 2, base)
  const loops = trace(g.getImageData(0, 0, w, h).data, w, h).map((l) =>
    l.map((p) => p.set((p.x - w / 2) / px, (base - p.y) / px - 0.345)),
  )
  const bevel = 0.022
  const geometry = loops.length
    ? solid(
        shapesOf(loops),
        {
          depth: height - bevel,
          bevelThickness: bevel,
          bevelSize: bevel,
          bevelOffset: -bevel * 0.6,
          bevelSegments: 3,
        },
        0.45,
      )
    : null
  const made = { geometry, width: width / px }
  glyphs.set(key, made)
  return made
}

function relief({ rim, center }: Face) {
  const parts = [ring(0.968, 0.905, 0.034, 0.011), ring(0.47, 0.425, 0.026, 0.009)]
  const put = (g: BufferGeometry | null, size: number, x: number, y: number, turn: number) => {
    if (g) parts.push(g.clone().scale(size, size, size).rotateZ(turn).translate(x, y, 0))
  }
  const big = [...center].map((c) => glyph(c, 900, 300, 0.055)),
    size = big.length > 2 ? 0.4 : 0.7
  let x = (-big.reduce((a, b) => a + b.width, 0) * size) / 2
  for (const b of big) {
    put(b.geometry, size, x + (b.width * size) / 2, 0, 0)
    x += b.width * size
  }

  const em = 0.158,
    gap = 0.01,
    r = 0.806
  const unit = [...`${rim} · `].map((c) => glyph(c, 800, 200, 0.16))
  const widths = unit.map((u) => u.width * em + gap),
    total = widths.reduce((a, b) => a + b, 0)
  const reps = Math.max(1, Math.floor((TAU * r) / total)),
    stretch = TAU / (reps * total)
  let a = (-widths.slice(0, -3).reduce((p, q) => p + q, 0) / 2) * stretch
  for (let i = 0; i < reps; i++)
    unit.forEach((u, k) => {
      const at = a + (widths[k] * stretch) / 2
      put(u.geometry, em, Math.sin(at) * r, Math.cos(at) * r, -at)
      a += widths[k] * stretch
    })
  return mergeGeometries(parts)
}

function studio(renderer: WebGLRenderer) {
  const room = new Scene()
  room.add(
    new Mesh(
      new BoxGeometry(60, 60, 60),
      new MeshBasicMaterial({ color: new Color(0.45, 0.37, 0.21), side: BackSide }),
    ),
  )
  const panel = (w: number, h: number, at: [number, number, number], power: number, tint = 0xffffff) => {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power * 1.1), side: DoubleSide }),
    )
    m.position.set(...at)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  panel(8, 3.4, [-3, 6, 4.5], 4, 0xfff3d6)
  panel(1.8, 7, [-7, 0, 2.5], 2.6, 0xfff0cc)
  panel(5, 5, [1.5, 1.2, 8], 0.6, 0xfff1d0)
  panel(1.2, 6, [7, 1, 2.5], 2, 0xfff0c0)
  panel(12, 6, [0, -7, 1], 0.3, 0xb04a00)
  panel(8, 8, [0, 0, -8], 0.35, 0xb04a00)
  const pm = new PMREMGenerator(renderer)
  const map = pm.fromScene(room, 0.03).texture
  pm.dispose()
  return map
}

export const REST = { yaw: 0.34, pitch: 0.13 }
export const facing = (yaw: number, pitch: number, face = 0) =>
  new Quaternion()
    .setFromEuler(new Euler(pitch, yaw, 0, 'XYZ'))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), face * Math.PI))

export class Disc {
  readonly renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(
    (Math.atan((1.12 * (1 + 2 * BLEED)) / EYE) * 360) / Math.PI,
    1,
    1,
    12,
  )
  private coin = new Group()
  private sun = new DirectionalLight(0xffedc4, 1.15)
  private shadow: WallShadow
  private raised = new MeshPhysicalMaterial({
    color: 0xffcc00,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.15,
  })
  private sides = [new Mesh(new BufferGeometry(), this.raised), new Mesh(new BufferGeometry(), this.raised)]

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    })
    this.renderer = r
    r.toneMapping = NoToneMapping
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    this.scene.environment = studio(r)
    this.camera.position.z = EYE
    const base = new Mesh(
      body(),
      new MeshPhysicalMaterial({ color: 0xffc400, metalness: 0.72, roughness: 0.42 }),
    )
    this.sides[0].position.z = HALF - 0.001
    this.sides[1].position.z = 0.001 - HALF
    this.sides[1].rotation.y = Math.PI
    this.coin.add(base, ...this.sides)
    for (const m of [base, ...this.sides]) m.castShadow = m.receiveShadow = true
    this.shadow = new WallShadow(new Color(0x000000))
    this.shade(1)
    const s = this.sun.shadow
    s.mapSize.set(2048, 2048)
    s.radius = 4
    s.bias = -0.0004
    s.normalBias = 0.006
    Object.assign(s.camera, { left: -1.15, right: 1.15, top: 1.15, bottom: -1.15, near: 1, far: 12 })
    this.sun.castShadow = true
    this.scene.add(this.coin, this.sun, this.shadow.mesh)
  }

  faces(front: Face, back: Face) {
    ;[front, back].forEach((f, i) => {
      this.sides[i].geometry.dispose()
      this.sides[i].geometry = relief(f)
    })
  }

  drawReflectionsAgain() {
    this.scene.environment?.dispose()
    this.scene.environment = studio(this.renderer)
  }

  shade(n: number) {
    this.shadow.opacity = 0.7 * n
  }

  resize(px: number) {
    this.renderer.setSize(px, px, false)
  }

  async warm(q: Quaternion) {
    await this.renderer.compileAsync(this.scene, this.camera)
    this.cost(q)
    return Math.min(this.cost(q), this.cost(q), this.cost(q))
  }

  cost(q: Quaternion) {
    const gl = this.renderer.getContext(),
      from = performance.now()
    this.draw(q)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    return performance.now() - from
  }

  simplify(on = true) {
    this.sun.castShadow = !on
    this.raised.clearcoat = on ? 0 : 0.35
  }

  draw(q: Quaternion, lift = 0, lx = -0.5, ly = 0.6) {
    this.coin.quaternion.copy(q)
    this.coin.position.z = lift
    this.sun.position.set(lx * 3.4, ly * 5, 5)
    this.scene.environmentRotation.set(-ly * 0.25, lx * 0.7, 0)
    this.shadow.draw(this.renderer, q, lift, lx * 3.2, ly * 4.8)
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.scene.environment?.dispose()
    this.shadow.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
