import * as T from 'three'
import type { Simulation } from '@/entities/simulation'
import type { Target } from '../scene/solar'

const axisUp = new T.Vector3(0, 1, 0)
/** An inertial fly camera. Pointer capture keeps drag-look usable on touch
 * screens without requiring pointer lock or permanently hiding the cursor. */
export class Pilot {
  readonly keys = new Set<string>()
  private yaw = 0
  private pitch = 0
  private euler = new T.Euler(0, 0, 0, 'YXZ')
  private aim = new T.Quaternion()
  private velocity = new T.Vector3()
  private wish = new T.Vector3()
  private origin = new T.Vector3()
  private offset = new T.Vector3()
  private forward = new T.Vector3()
  private wheel = 0
  private drag?: { x: number; y: number; id: number }
  private controller = new AbortController()
  constructor(
    canvas: HTMLCanvasElement,
    private camera: T.PerspectiveCamera,
    private sim: Simulation,
  ) {
    const { signal } = this.controller
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          !sim.flight ||
          document.querySelector('dialog[open]') ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          e.target instanceof HTMLInputElement
        )
          return
        const k = e.key.toLowerCase()
        if (['w', 'a', 's', 'd', 'q', 'e', 'shift'].includes(k)) {
          e.preventDefault()
          this.keys.add(k)
        }
      },
      { signal },
    )
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()), { signal })
    window.addEventListener('blur', () => this.keys.clear(), { signal })
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!sim.flight || !e.isPrimary) return
        canvas.setPointerCapture(e.pointerId)
        this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const d = this.drag
        if (!sim.flight || !d || d.id !== e.pointerId) return
        const speed = (0.0027 * camera.fov) / 38
        this.yaw -= (e.clientX - d.x) * speed
        this.pitch = T.MathUtils.clamp(this.pitch - (e.clientY - d.y) * speed, -1.55, 1.55)
        d.x = e.clientX
        d.y = e.clientY
      },
      { signal },
    )
    canvas.addEventListener(
      'lostpointercapture',
      () => {
        this.drag = undefined
      },
      { signal },
    )
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!sim.flight) return
        e.preventDefault()
        this.wheel = T.MathUtils.clamp(this.wheel - e.deltaY * 0.004, -2, 2)
      },
      { signal, passive: false },
    )
  }
  engage() {
    this.keys.clear()
    this.velocity.setScalar(0)
    this.wheel = 0
    this.euler.setFromQuaternion(this.camera.quaternion, 'YXZ')
    this.yaw = this.euler.y
    this.pitch = this.euler.x
  }
  update(dt: number, targets: Target[]) {
    const { camera, keys } = this
    this.euler.set(this.pitch, this.yaw, 0, 'YXZ')
    camera.quaternion.slerp(this.aim.setFromEuler(this.euler), 1 - Math.exp(-22 * dt))
    const key = (k: string) => Number(keys.has(k))
    const pos = camera.position
    let clearance = Infinity
    for (const obj of targets) clearance = Math.min(clearance, pos.distanceTo(obj.position) - obj.radius)
    // Slow down near the ground, including when a true-scale moon is tiny.
    const speed =
      T.MathUtils.clamp(clearance * 0.65, 1e-9, this.sim.inLab ? 250 : 85) *
      this.sim.flightSpeed *
      (keys.has('shift') ? 4 : 1)
    this.wish.set(key('d') - key('a'), 0, key('s') - key('w') - this.wheel)
    this.wish
      .applyQuaternion(camera.quaternion)
      .addScaledVector(axisUp, key('e') - key('q'))
      .clampLength(0, 1)
      .multiplyScalar(speed)
    this.velocity.lerp(this.wish, 1 - Math.exp(-8 * dt))
    this.wheel *= Math.exp(-5 * dt)
    this.origin.copy(pos)
    const distance = this.velocity.length() * dt
    if (distance < 1e-14) return
    this.forward.copy(this.velocity).normalize()
    let allowed = distance
    // Intersect the entire movement segment with safety spheres. Endpoint
    // tests alone miss small satellites during a boosted approach.
    for (const obj of targets) {
      this.offset.subVectors(obj.position, this.origin)
      const along = this.offset.dot(this.forward)
      if (along <= 0) continue
      const hit = (obj.radius * 1.023) ** 2 - (this.offset.lengthSq() - along * along)
      if (hit >= 0) allowed = Math.min(allowed, Math.max(0, along - Math.sqrt(hit)))
    }
    pos.addScaledVector(this.forward, allowed)
    if (allowed < distance) this.velocity.setScalar(0)
  }
  dispose() {
    this.controller.abort()
  }
}
