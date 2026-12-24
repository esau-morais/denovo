import {
  type Color,
  CylinderGeometry,
  DoubleSide,
  GLSL3,
  Group,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  type Quaternion,
  RawShaderMaterial,
  Scene,
  ShaderMaterial,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three'

const SIZE = 512
const REACH = 2.2
const WALL = -1
const LAMP = 8
const SHADOW_FLATTENING = 0.3
const BEFORE_DISC = -1
const SOFT = 0.052

export class WallShadow {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>
  private flat = new Scene()
  private cast = new Group()
  private eye = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 0, 10)
  private a = new WebGLRenderTarget(SIZE, SIZE, {
    samples: 4,
    depthBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  })
  private b = new WebGLRenderTarget(SIZE, SIZE, {
    depthBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  })
  private pass = new Scene()
  private blur = new RawShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: { map: { value: null }, step: { value: new Vector2() } },
    vertexShader:
      'in vec3 position; out vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D map; uniform vec2 step; in vec2 at; out vec4 o;
      void main() { float sum = 0.0, all = 0.0; for (int i = -12; i <= 12; i++) { float x = float(i) / 4.8, w = exp(-0.5 * x * x); sum += w * texture(map, at + step * x).a; all += w; } o = vec4(0.0, 0.0, 0.0, sum / all); }`,
  })
  private turn = new Matrix4()

  constructor(color: Color) {
    const discWithoutSlots = new Mesh(
      new CylinderGeometry(0.98, 0.98, 0.17, 160).rotateX(Math.PI / 2),
      new MeshBasicMaterial({ side: DoubleSide, depthTest: false, depthWrite: false }),
    )
    discWithoutSlots.frustumCulled = discWithoutSlots.matrixAutoUpdate = this.cast.matrixAutoUpdate = false
    this.flat.add(this.cast.add(discWithoutSlots))
    this.eye.position.z = 5
    const quad = new Mesh(new PlaneGeometry(2, 2), this.blur)
    quad.frustumCulled = false
    this.pass.add(quad)
    this.mesh = new Mesh(
      new PlaneGeometry(2 * REACH, 2 * REACH),
      new ShaderMaterial({
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
        uniforms: { map: { value: this.a.texture }, color: { value: color }, opacity: { value: 0 } },
        vertexShader:
          'varying vec2 at; varying vec4 seen; void main() { at = uv; seen = gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D map; uniform vec3 color; uniform float opacity; varying vec2 at; varying vec4 seen;
        void main() { vec2 edge = 1.0 - abs(seen.xy / seen.w); float whole = smoothstep(0.0, 0.06, min(edge.x, edge.y)); gl_FragColor = vec4(color, texture2D(map, at).a * opacity * whole);
          #include <colorspace_fragment>
          gl_FragColor.rgb *= gl_FragColor.a;
        }`,
      }),
    )
    this.mesh.position.z = WALL
    this.mesh.renderOrder = BEFORE_DISC
  }

  set opacity(n: number) {
    this.mesh.material.uniforms.opacity.value = n
    this.mesh.visible = n > 0
  }

  draw(r: WebGLRenderer, q: Quaternion, lift: number, x: number, y: number) {
    if (!this.mesh.visible) return
    const w = WALL
    this.cast.matrix
      .set(LAMP - w, 0, -x, x * w, 0, LAMP - w, -y, y * w, 0, 0, 0, 0, 0, 0, -1, LAMP)
      .multiply(this.turn.makeTranslation(0, 0, lift))
      .multiply(this.turn.makeScale(1, 1, SHADOW_FLATTENING))
      .multiply(this.turn.makeRotationFromQuaternion(q))
    this.cast.matrixWorldNeedsUpdate = true
    r.setRenderTarget(this.a)
    r.render(this.flat, this.eye)
    const { map, step } = this.blur.uniforms,
      by = SOFT / (2 * REACH)
    map.value = this.a.texture
    step.value.set(by, 0)
    r.setRenderTarget(this.b)
    r.render(this.pass, this.eye)
    map.value = this.b.texture
    step.value.set(0, by)
    r.setRenderTarget(this.a)
    r.render(this.pass, this.eye)
    r.setRenderTarget(null)
  }

  dispose() {
    this.a.dispose()
    this.b.dispose()
    for (const s of [this.flat, this.pass])
      s.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
  }
}
