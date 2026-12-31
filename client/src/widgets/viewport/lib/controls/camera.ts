import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Simulation } from '@/entities/simulation'
import type { Target } from '../scene/solar'

import { bodies } from '@/shared/lib/astronomy'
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
const rightVec = new T.Vector3()
const upVec = new T.Vector3()
const backVec = new T.Vector3()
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
  private hasManualView = false
  private userDirty = false
  private resizeFramed = false
  private userDistance = 0
  private framedIds: string[] = []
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
      this.hasManualView = true
      this.userDirty = true
      this.resizeFramed = false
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
  private clearManualView() {
    this.hasManualView = false
    this.userDirty = false
    this.resizeFramed = false
    this.userDistance = 0
    this.framedIds = []
  }
  private captureManualFrame() {
    const w = this.width
    const h = this.height
    if (w <= 0 || h <= 0) return
    this.userDistance = this.controls.getDistance()
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert()
    const focal = h / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    const ids: string[] = []
    for (const t of this.targets) {
      if (t.hidden) continue
      delta.copy(t.position).applyMatrix4(this.camera.matrixWorldInverse)
      const depth = -delta.z
      if (depth <= t.radius) continue
      const rPx = (focal * t.radius) / Math.sqrt(depth * depth - t.radius * t.radius)
      delta.applyMatrix4(this.camera.projectionMatrix)
      const x = ((delta.x + 1) * w) / 2
      const y = ((1 - delta.y) * h) / 2
      if (x - rPx >= 0 && x + rPx <= w && y - rPx >= 0 && y + rPx <= h) ids.push(t.id)
    }
    this.framedIds = ids
  }
  private fitFramedDistance(focus?: Target) {
    const w = this.width
    const h = this.height
    if (!this.framedIds.length || w <= 0 || h <= 0) return this.userDistance
    const tv = Math.tan((this.camera.fov * Math.PI) / 360)
    const th = tv * (w / h)
    const offX = -this.offset.x
    const offY = -this.offset.y
    const padX = Math.max(Math.min(w, h) * 0.03, Math.min(w * 0.1, 36))
    const padY = Math.min(w, h) * 0.03
    const area = this.region
    const pxMin = focus ? Math.max(0, area.x) : Math.max(padX, Math.min(w * 0.45, area.x + 8))
    const pxMax = focus
      ? Math.min(w, area.x + area.width)
      : Math.min(w - padX, Math.max(w * 0.55, area.x + area.width - 8))
    const pyMin = focus ? Math.max(0, area.y) : Math.max(padY, Math.min(h * 0.45, area.y + 8))
    const pyMax = focus
      ? Math.min(h, area.y + area.height)
      : Math.min(h - padY, Math.max(h * 0.55, area.y + area.height - 8))
    const sLeft = th * ((2 * (pxMin + offX)) / w - 1)
    const sRight = th * ((2 * (pxMax + offX)) / w - 1)
    const sTop = tv * (1 - (2 * (pyMin + offY)) / h)
    const sBottom = tv * (1 - (2 * (pyMax + offY)) / h)
    const left = sLeft < -1e-4 ? sLeft : th * ((2 * offX) / w - 1)
    const right = sRight > 1e-4 ? sRight : th * ((2 * (w + offX)) / w - 1)
    const top = sTop > 1e-4 ? sTop : tv * (1 - (2 * offY) / h)
    const bottom = sBottom < -1e-4 ? sBottom : tv * (1 - (2 * (h + offY)) / h)
    const target = this.controls.target
    backVec.subVectors(this.camera.position, target)
    if (backVec.lengthSq() <= 1e-24) return this.userDistance
    backVec.normalize()
    rightVec.crossVectors(this.camera.up, backVec)
    if (rightVec.lengthSq() <= 1e-10) rightVec.set(1, 0, 0).applyQuaternion(this.camera.quaternion)
    else rightVec.normalize()
    upVec.crossVectors(backVec, rightVec).normalize()
    let required = 0
    for (const t of this.targets) {
      if (t.hidden || !this.framedIds.includes(t.id)) continue
      delta.subVectors(t.position, target)
      const xc = delta.dot(rightVec)
      const yc = delta.dot(upVec)
      const zb = delta.dot(backVec)
      let need = zb + t.radius * 1.05
      if (right > 1e-4) need = Math.max(need, zb + (xc + t.radius * Math.hypot(1, right)) / right)
      if (left < -1e-4) need = Math.max(need, zb + (xc - t.radius * Math.hypot(1, left)) / left)
      if (top > 1e-4) need = Math.max(need, zb + (yc + t.radius * Math.hypot(1, top)) / top)
      if (bottom < -1e-4) need = Math.max(need, zb + (yc - t.radius * Math.hypot(1, bottom)) / bottom)
      required = Math.max(required, need)
    }
    return required
  }
  setFlight(enabled: boolean) {
    if (enabled === this.sim.flight) return
    this.sim.flight = enabled
    this.controls.enabled = !enabled
    this.flight = undefined
    this.autoDistance = 0
    this.desiredZoom = 1
    this.autoFit = false
    this.clearManualView()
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
    this.clearManualView()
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
    const fast = instant || this.sim.settings.reducedMotion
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
  // Keyboard orbit uses the same target and manual framing rules as a pointer drag.
  orbit(horizontal: number, vertical: number) {
    const { camera, controls } = this
    this.zoom(1)
    const angles = new T.Spherical().setFromVector3(delta.subVectors(camera.position, controls.target))
    angles.theta += horizontal
    angles.phi = T.MathUtils.clamp(angles.phi + vertical, 0.02, Math.PI - 0.02)
    camera.position.setFromSpherical(angles).add(controls.target)
    controls.update()
  }
  zoom(factor: number) {
    this.flight = undefined
    this.autoFit = false
    this.autoDistance = 0
    this.hasManualView = true
    this.userDirty = true
    this.resizeFramed = false
    this.desiredZoom = T.MathUtils.clamp(this.desiredZoom * factor, 0.04, 24)
  }
  update(dt: number, focus?: Target) {
    const { controls: c, camera, flight: f } = this
    const instant = this.sim.settings.reducedMotion
    c.enableDamping = !instant
    if (this.sim.editing) {
      this.flight = undefined
      this.syncOffset(1)
      const view = this.placement
      view.update(dt, this.sim.placementSpan, this.sim.sandbox.preview, instant)
      c.target.copy(view.center)
      camera.position
        .copy(this.overviewAxis())
        .multiplyScalar(placementDistance(this.height, this.region, view.span))
        .add(c.target)
      camera.lookAt(c.target)
      this.finish()
      return
    }
    const nextW = this.canvas.clientWidth
    const nextH = this.canvas.clientHeight
    const viewportChanged = nextW !== this.width || nextH !== this.height
    const sig = [
      nextW,
      nextH,
      this.sim.sheetHeight,
      this.sim.settings.projector,
      this.sidebar,
      this.sim.photo,
      this.sim.sciencePanel,
      focus?.radius,
    ].join('|')
    const resized = this.lastFraming !== sig
    this.lastFraming = sig
    if (viewportChanged && !this.autoFit && this.hasManualView && !this.sim.flight && !this.sim.photo) {
      if (this.userDirty) {
        this.captureManualFrame()
        this.userDirty = false
      }
      this.resizeFramed = true
    }
    this.syncOffset(instant || viewportChanged ? 1 : 1 - Math.exp(-dt * 9))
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
    if (
      resized &&
      !this.autoFit &&
      this.hasManualView &&
      this.resizeFramed &&
      !sheet &&
      !this.sheetTransition &&
      !this.sim.photo &&
      !f
    ) {
      const distance = T.MathUtils.clamp(
        Math.max(this.userDistance, this.fitFramedDistance(focus)),
        c.minDistance,
        c.maxDistance,
      )
      backVec.subVectors(camera.position, c.target)
      if (backVec.lengthSq() > 1e-24) {
        camera.position.copy(c.target).addScaledVector(backVec.normalize(), distance)
      }
    }
    if (f) {
      f.t = instant ? 1 : Math.min(1, f.t + dt / f.duration)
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
      const radius = T.MathUtils.lerp(
        c.getDistance(),
        this.autoDistance,
        instant ? 1 : 1 - Math.exp(-dt * 10),
      )
      camera.position.sub(c.target).setLength(radius).add(c.target)
      if (Math.abs(radius / this.autoDistance - 1) < 0.00001) this.autoDistance = 0
    }
    if (this.desiredZoom !== 1) {
      const step = this.desiredZoom ** (instant ? 1 : 1 - Math.exp(-dt * 12))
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
