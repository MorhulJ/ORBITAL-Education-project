import * as T from 'three'
import { limits, measure, type Sandbox, type Vec3 } from '../physics'
import { accelerations } from '../physics/integrator'
import { velocityScale } from '../controls/placement'
import { placementGrid, placementReticle } from './placementGrid'

function vector(color: number) {
  const arrow = new T.ArrowHelper(new T.Vector3(1, 0, 0), new T.Vector3(), 1, color)
  for (const obj of [arrow.line, arrow.cone]) {
    const m = obj.material as T.Material
    m.depthTest = false
    m.depthWrite = false
    m.transparent = true
    m.opacity = 0.95
    obj.renderOrder = 12
  }
  return arrow
}

const direction = new T.Vector3()
function showVector(arrow: T.ArrowHelper, from: Vec3, x: number, y: number, z: number, headLimit = 5) {
  direction.set(x, y, z)
  const length = direction.length()
  arrow.visible = length > 0.00001
  if (!arrow.visible) return
  const head = Math.min(length * 0.34, headLimit)
  arrow.position.fromArray(from)
  arrow.setDirection(direction.normalize())
  arrow.setLength(length, head, head * 0.5)
}

function reticle(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.strokeStyle = color
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(48, 48, 30, 0, Math.PI * 2)
  for (let i = 0; i < 4; i++) {
    const x = Math.cos((i * Math.PI) / 2),
      y = Math.sin((i * Math.PI) / 2)
    ctx.moveTo(48 + 22 * x, 48 + 22 * y)
    ctx.lineTo(48 + 48 * x, 48 + 48 * y)
  }
  ctx.stroke()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const marker = new T.Sprite(
    new T.SpriteMaterial({ map, depthTest: false, depthWrite: false, transparent: true }),
  )
  marker.renderOrder = 13
  return marker
}

const ORIGIN: Vec3 = [0, 0, 0]
export class LabOverlay {
  readonly group = new T.Group()
  private readonly grid = placementGrid()
  private readonly velocity: T.ArrowHelper[] = []
  private readonly acceleration: T.ArrowHelper[] = []
  private readonly position = vector(0xffc071)
  private readonly center = reticle('#ffc071')
  private readonly target = placementReticle()
  private readonly values = new Float64Array(limits.count * 3)
  constructor() {
    this.group.add(this.grid, this.position, this.center, this.target)
  }
  private allocate(pool: T.ArrowHelper[], color: number) {
    const arrow = vector(color)
    pool.push(arrow)
    this.group.add(arrow)
    return arrow
  }
  update(sandbox: Sandbox, span = 240) {
    const { preview, overlays, displayBodies: bodies } = sandbox
    const unit = velocityScale(span)
    this.group.visible = !!(preview || overlays.velocity || overlays.acceleration || overlays.center)
    if (!this.group.visible) return
    this.grid.visible = this.position.visible = this.target.visible = !!preview
    if (preview) {
      this.grid.position.y = preview.position[1]
      this.grid.material.uniforms.level.value = Math.log2(span / 240)
      this.target.position.fromArray(preview.position)
      this.target.material.uniforms.sizeMm.value = Math.max(11 * unit, preview.radius * 3.8)
      showVector(this.position, ORIGIN, ...preview.position, Math.min(5, unit * 4.5))
    }
    this.center.visible = overlays.center && bodies.length > 0
    if (this.center.visible) {
      this.center.position.fromArray(measure(bodies).center)
      this.center.material.sizeAttenuation = false
      this.center.scale.setScalar(0.024)
    }
    if (overlays.acceleration) accelerations(bodies, this.values)
    for (const arrow of this.velocity) arrow.visible = false
    for (const arrow of this.acceleration) arrow.visible = false
    let vIndex = 0
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i]
      if (overlays.velocity || body === preview) {
        const arrow = this.velocity[vIndex++] ?? this.allocate(this.velocity, 0x81d5ff)
        const v = body.velocity
        showVector(arrow, body.position, v[0] * unit, v[1] * unit, v[2] * unit, preview ? unit * 4.5 : 5)
      }
      if (overlays.acceleration) {
        const arrow = this.acceleration[i] ?? this.allocate(this.acceleration, 0xef9f88)
        const k = 3 * i
        // Acceleration alone would displace a body by a t² / 2 over 1000 s.
        showVector(
          arrow,
          body.position,
          500 * this.values[k],
          500 * this.values[k + 1],
          500 * this.values[k + 2],
        )
      }
    }
  }
  dispose() {
    for (const arrow of [...this.velocity, ...this.acceleration, this.position]) arrow.dispose()
    this.center.material.map?.dispose()
    this.center.material.dispose()
    this.target.geometry.dispose()
    this.target.material.dispose()
    this.grid.geometry.dispose()
    this.grid.material.dispose()
    this.group.clear()
  }
}

// Expanding particles are a rendering effect only. The integrator has already
// transferred the full mass and momentum to the survivor.
export function debris() {
  const geometry = new T.BufferGeometry()
  const positions = new Float32Array(144 * 3)
  for (let i = 0; i < 144; i++) {
    const a = i * 2.399963,
      y = (2 * i) / 143 - 1,
      r = Math.sqrt(1 - y * y),
      speed = 0.5 + ((i * 37) % 109) / 109
    positions[3 * i] = speed * r * Math.cos(a)
    positions[3 * i + 1] = speed * y
    positions[3 * i + 2] = speed * r * Math.sin(a)
  }
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  return new T.Points(
    geometry,
    new T.PointsMaterial({
      color: 0xffbb75,
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
      size: 2,
      sizeAttenuation: false,
    }),
  )
}
