import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Simulation } from '../state/model'
import type { Target } from '../scene/solar'

import { bodies } from '../data/astronomy'
import {
  BASE_FOV,
  cameraDistance,
  contentRect,
  fitSpan,
  placementDistance,
  overviewAxis,
  overviewDistance,
  resolveCamera,
  shotAxis,
  type Shot,
} from './framing'
import { Pilot } from './pilot'
import { PlacementView } from './placement'
const delta = new T.Vector3()
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
interface Flight {
  from: T.Vector3
  toward: T.Vector3
  start: T.Spherical
  end: T.Spherical
  duration: number
  t: number
}

export class CameraRig {
  readonly placement = new PlacementView()
  camera = new T.PerspectiveCamera(38, 1, 0.1, 8000)
  controls: OrbitControls
  private flight?: Flight
  private previous = new T.Vector3()
  private offset = new T.Vector2()
  private width = 0
  private height = 0
  private desiredZoom = 1
  private autoFit = true
  sidebar = true
  pilot: Pilot
  shot: Shot = 'default'
  targets: Target[] = []
  private autoDistance = 0
  private lastFraming = ''
  private sheetTransition = false
  private labSpan = 240
  private center = new T.Vector3()
  private compositionRadius = 0
  private region = { x: 0, y: 0, width: 0, height: 0 }
  private partnered?: Target
  constructor(
    private canvas: HTMLCanvasElement,
    private sim: Simulation,
    manual: () => void,
  ) {
    this.syncOffset(1)
    this.camera.position.copy(this.overviewAxis()).multiplyScalar(this.overviewDistance())
    const c = (this.controls = new OrbitControls(this.camera, canvas))
    c.enableDamping = true
    c.dampingFactor = 0.085
    c.zoomSpeed = 1.05
    c.rotateSpeed = 0.48
    this.pilot = new Pilot(canvas, this.camera, sim)
    c.maxDistance = 30000
    c.addEventListener('start', () => {
      this.flight = undefined
      this.autoDistance = 0
      this.desiredZoom = 1
      this.autoFit = false
      manual()
    })
    this.syncOffset(1)
    c.update()
  }
  private overviewDistance() {
    const a = this.region
    if (this.sim.editing) return placementDistance(this.height, a, this.sim.placementSpan)
    if (this.sim.inLab && this.labSpan > 240) return placementDistance(this.height, a, this.labSpan)
    const base = overviewDistance(this.width, this.height, a.width, this.sim.inLab, this.sim.editing)
    return this.sim.editing || this.sim.sciencePanel
      ? Math.max(base, (310 * this.height) / a.height)
      : base
  }
  private overviewAxis() {
    return overviewAxis(this.width, this.height, this.sim.inLab)
  }
  private framing(target: Target) {
    return cameraDistance(target, this.height, this.region, this.shot, this.compositionRadius)
  }
  private syncOffset(amount: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    const { sim } = this
    const a = (this.region = contentRect(w, h, sim, this.sidebar))
    const closeUp = !!sim.selected || sim.editing || sim.photo || sim.flight || sim.sciencePanel
    const x = closeUp
      ? a.x + a.width / 2 - w / 2
      : a.x +
        a.width / 2 -
        w / 2 -
        (sim.inLab ? 0 : Math.min(w * 0.05, a.x * 0.31)) -
        (w < 880 ? Math.min(w * 0.024, 15) : 0)
    const y = closeUp ? a.y + a.height / 2 - h / 2 : -h * 0.03
    this.offset.x += (x - this.offset.x) * amount
    this.offset.y += (y - this.offset.y) * amount
    this.width = w
    this.height = h
    this.camera.fov = sim.photo ? sim.fov : BASE_FOV
    this.camera.setViewOffset(w, h, -this.offset.x, -this.offset.y, w, h)
  }
  setFlight(enabled: boolean) {
    if (enabled === this.sim.flight) return
    this.sim.flight = enabled
    this.controls.enabled = !enabled
    this.flight = undefined
    this.autoDistance = 0
    this.desiredZoom = 1
    this.autoFit = false
    if (enabled) {
      this.sim.selected = null
      this.shot = 'default'
      this.pilot.engage()
    } else {
      const look = this.camera.getWorldDirection(delta)
      this.controls.target
        .copy(this.camera.position)
        .addScaledVector(
          look,
          Math.max(0.0000001, Math.min(60, resolveCamera(this.camera.position, this.targets))),
        )
      this.controls.update()
    }
  }
  private composition(target: Target) {
    this.center.copy(target.position)
    if (this.shot === 'pair' && this.partnered) {
      const other = this.partnered
      const d = target.position.distanceTo(other.position)
      this.compositionRadius = (d + target.radius + other.radius) / 2
      this.center.lerp(other.position, (this.compositionRadius - target.radius) / Math.max(d, 1e-14))
    }
    return this.center
  }
  jumpTo(target?: Target, instant = false, shot: Shot = 'default') {
    this.setFlight(false)
    if (this.sim.editing) this.placement.reset(this.sim.placementSpan)
    if (this.sim.inLab && !target) this.labSpan = fitSpan(this.sim.sandbox.bodies)
    this.syncOffset(0)
    this.shot = shot
    this.autoDistance = 0
    this.partnered = shot === 'pair' ? this.targets.find((t) => t.id === 'moon') : undefined
    this.compositionRadius = 0
    if (target && shot === 'system') {
      for (const obj of this.targets) {
        if (bodies.some((b) => b.id === obj.id && b.parent === target.id)) {
          this.compositionRadius = Math.max(
            this.compositionRadius,
            obj.position.distanceTo(target.position) + obj.radius,
          )
        }
      }
      this.compositionRadius = Math.max(this.compositionRadius, target.radius * 2.7)
    }
    const { camera, controls: c } = this
    this.autoFit = true
    this.desiredZoom = 1
    c.enableDamping = false
    c.update()
    c.enableDamping = true
    const from = c.target.clone()
    const start = new T.Spherical().setFromVector3(delta.subVectors(camera.position, from))
    const toward = target ? this.composition(target).clone() : new T.Vector3()
    let axis = this.overviewAxis(),
      distance = this.overviewDistance()
    if (target) {
      // Look across the terminator from the sunlit hemisphere on approach.
      if (!this.sim.inLab) axis = shotAxis(target, shot, this.partnered)
      distance = this.framing(target)
    }
    const end = new T.Spherical().setFromVector3(axis.multiplyScalar(distance))
    end.theta =
      start.theta + Math.atan2(Math.sin(end.theta - start.theta), Math.cos(end.theta - start.theta))
    const fast = instant || matchMedia('(prefers-reduced-motion: reduce)').matches
    this.flight = {
      from,
      toward,
      start,
      end,
      t: 0,
      duration: fast ? 0.001 : this.sim.settings.cinematic ? 2.45 : 1.32,
    }
    this.previous.copy(toward)
  }
  zoom(factor: number) {
    this.flight = undefined
    this.autoFit = false
    this.autoDistance = 0
    this.desiredZoom = T.MathUtils.clamp(this.desiredZoom * factor, 0.04, 24)
  }
  update(dt: number, focus?: Target) {
    const { controls: c, camera, flight: f } = this
    if (this.sim.editing) {
      this.flight = undefined
      this.syncOffset(1)
      const view = this.placement
      view.update(dt, this.sim.placementSpan, this.sim.sandbox.preview)
      c.target.copy(view.center)
      camera.position
        .copy(this.overviewAxis())
        .multiplyScalar(placementDistance(this.height, this.region, view.span))
        .add(c.target)
      camera.lookAt(c.target)
      this.finish()
      return
    }
    const sig = [
      this.canvas.clientWidth,
      this.canvas.clientHeight,
      this.sim.sheetHeight,
      this.sidebar,
      this.sim.photo,
      this.sim.sciencePanel,
      focus?.radius,
    ].join('|')
    const resized = this.lastFraming !== sig
    this.lastFraming = sig
    this.syncOffset(1 - Math.exp(-dt * 9))
    if (this.sim.flight) {
      this.pilot.update(dt, this.targets)
      this.finish()
      return
    }
    if (focus) this.composition(focus)
    const sheet = !!focus && this.width < 880 && this.sim.sheetHeight > 140 && !this.sim.photo
    if (resized && (this.autoFit || sheet || this.sheetTransition)) {
      const distance = focus ? this.framing(focus) : this.overviewDistance()
      if (f) {
        f.end.radius = distance
        if (!focus) f.end.phi = Math.acos(this.overviewAxis().y)
      } else {
        this.autoDistance = distance
        if (!focus)
          camera.position.copy(this.overviewAxis()).multiplyScalar(c.getDistance()).add(c.target)
        else if (sheet) {
          camera.position.add(delta.subVectors(this.center, c.target))
          c.target.copy(this.center)
        }
      }
      this.sheetTransition = sheet
    }
    c.maxDistance = this.sim.inLab ? 500000 : 30000
    c.minDistance = focus ? focus.radius * 1.024 : 1e-8
    if (f) {
      f.t = Math.min(1, f.t + dt / f.duration)
      const u = ease(f.t)
      if (focus) f.toward.copy(this.center)
      c.target.lerpVectors(f.from, f.toward, u)
      // Lift interplanetary transfers above the ecliptic to avoid flying
      // through a planet. Log interpolation covers true-scale close-ups.
      const lift = Math.sin(u * Math.PI)
      const dist =
        f.start.radius ** (1 - u) * f.end.radius ** u + f.from.distanceTo(f.toward) * 0.44 * lift
      const phi = T.MathUtils.clamp(
        T.MathUtils.lerp(f.start.phi, f.end.phi, u) - lift * 0.24,
        0.02,
        Math.PI - 0.02,
      )
      camera.position
        .setFromSphericalCoords(dist, phi, T.MathUtils.lerp(f.start.theta, f.end.theta, u))
        .add(c.target)
      if (f.t >= 1) this.flight = undefined
    } else if (focus) {
      delta.subVectors(this.center, this.previous)
      c.target.add(delta)
      camera.position.add(delta)
    }
    if (focus) this.previous.copy(this.center)
    if (!f && this.autoDistance) {
      const radius = T.MathUtils.lerp(c.getDistance(), this.autoDistance, 1 - Math.exp(-dt * 10))
      camera.position.sub(c.target).setLength(radius).add(c.target)
      if (Math.abs(radius / this.autoDistance - 1) < 0.00001) this.autoDistance = 0
    }
    if (this.desiredZoom !== 1) {
      const step = this.desiredZoom ** (1 - Math.exp(-dt * 12))
      camera.position.sub(c.target).multiplyScalar(step).add(c.target)
      this.desiredZoom /= step
      if (Math.abs(this.desiredZoom - 1) < 0.001) this.desiredZoom = 1
    }
    c.autoRotate = !f && this.sim.settings.cinematic
    c.autoRotateSpeed = this.sim.tour ? 0.32 : 0.58
    c.dampingFactor = 1 - Math.pow(0.915, dt * 60)
    c.update(dt)
    this.finish()
  }
  private finish() {
    const { camera } = this
    const clearance = resolveCamera(camera.position, this.targets)
    // Keep near as far out as clearance permits to preserve depth precision.
    camera.near = Math.max(1e-12, Math.min(0.5, clearance * 0.12))
    camera.far = this.sim.inLab
      ? Math.max(40000, camera.position.length() * 1.5 + 5000, this.controls.getDistance() * 2.5)
      : 8000
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  dispose() {
    this.pilot.dispose()
    this.controls.dispose()
  }
}
