import * as T from 'three'
import type { Simulation } from '@/entities/simulation'
import type { Target } from '../scene/solar'
import type { Body } from '@/shared/lib/physics'

export const BASE_FOV = 38
const focal = 1 / (2 * Math.tan((BASE_FOV * Math.PI) / 360))

export const MIN_SPAN = 60
export const MAX_SPAN = 50000
export function fitSpan(bodies: readonly Body[]) {
  let extent = 0
  for (const b of bodies) extent = Math.max(extent, Math.hypot(...b.position) + b.radius)
  return Number.isFinite(extent) ? T.MathUtils.clamp(2.65 * extent, 240, MAX_SPAN) : 240
}
export function gridInterval(span: number) {
  // Adjacent levels share every other line, so only intermediate lines fade.
  return 10 * 2 ** Math.round(Math.log2(span / 240))
}
export function placementDistance(h: number, area: { width: number; height: number }, span: number) {
  return (focal * h * span) / Math.max(1, Math.min(area.width, area.height))
}

/** Available rectangle in CSS pixels. This is separate from the drawing buffer
 * so adaptive resolution and device pixel ratio do not move the subject. */
export function contentRect(w: number, h: number, sim: Simulation, library: boolean) {
  if (sim.photo || sim.flight) return { x: 0, y: 0, width: w, height: h }
  if (sim.editing)
    return w >= 960 || (h <= 500 && w > 620)
      ? { x: 345, y: 0, width: w - 345, height: h }
      : { x: 0, y: 0, width: w, height: Math.max(h - 320, h * 0.42) }
  const sideSheet = w > 610 && w < 880 && h <= 570 && !!sim.selected
  const wide = w >= 880
  const gap = wide ? (h <= 740 ? 15 : T.MathUtils.clamp(w * 0.018, 16, 32)) : 14
  const top = wide ? (h <= 740 ? 60 : 70) : 59
  const projector = sim.settings.projector && w >= 1400
  const libraryWidth = sim.inLab ? 258 : projector ? 250 : w <= 1100 ? 203 : 222
  const left = wide && library ? libraryWidth + gap * 2 : 0
  const right = sideSheet
    ? 300
    : wide && sim.selected
      ? (projector ? 330 : 300) + gap * 2
      : sim.sciencePanel && w > 620
        ? 313 + gap * 2
        : 0
  const bottom =
    sim.selected && !wide && !sideSheet
      ? sim.sheetHeight + (w < 390 ? 126 : 104)
      : sim.sciencePanel && w <= 620
        ? h * 0.47 + 91
        : h < 555
          ? 76
          : gap + (wide && h > 740 ? 86 : 73)
  return {
    x: left,
    y: top,
    width: Math.max(120, w - left - right),
    height: Math.max(75, h - bottom - top),
  }
}

export function overviewDistance(
  w: number,
  h: number,
  available: number,
  lab: boolean,
  editing = false,
) {
  const aspect = Math.max(0.1, available / h)
  if (lab) return Math.max(315, (editing ? 350 : 336) / aspect)
  return Math.max(157, (w < 880 ? 222 : 204) / aspect)
}

export function overviewAxis(w: number, h: number, lab: boolean) {
  const ratio = w / h
  const rise = lab ? 0.73 : T.MathUtils.clamp(0.445 + (0.96 - ratio) * 0.65, 0.445, 0.74)
  return new T.Vector3(0, rise, Math.sqrt(1 - rise * rise))
}

export type Shot =
  'default' | 'sunrise' | 'night' | 'pair' | 'ring' | 'system' | 'corona' | 'horizon' | 'polar'
export function cameraDistance(
  t: Target,
  h: number,
  area: { width: number; height: number },
  shot: Shot,
  groupRadius: number,
) {
  // Solve the tangent cone to the sphere. The projected radius of a sphere
  // is f*r/sqrt(d²-r²), especially important for inspections close to the limb.
  const rings = t.id === 'saturn'
  const frac = shot === 'corona' ? 0.68 : shot === 'horizon' ? 0.83 : 0.61
  const safe = Math.min(area.height * frac, area.width * (rings ? 0.43 : 0.76))
  const fit = t.radius * Math.hypot(1, (2 * focal * h) / Math.max(48, safe))
  if (shot === 'system' || shot === 'pair') {
    return (2.45 * groupRadius * focal * h) / Math.min(area.width, area.height)
  }
  return fit * (rings ? 1.38 : 1)
}

export function shotAxis(subject: Target, shot: Shot, satellite?: Target) {
  const axis = new T.Vector3()
  if (subject.id === 'sun') return axis.set(0.15, 0.16, 1).normalize()
  if (shot === 'polar') return axis.set(0.08, 1, 0.1).normalize()
  if (shot === 'pair' && satellite) {
    const towardMoon = axis.subVectors(satellite.position, subject.position)
    towardMoon.y = 0
    towardMoon.applyAxisAngle(T.Object3D.DEFAULT_UP, Math.PI / 2).normalize()
    if (towardMoon.dot(subject.position) > 0) towardMoon.negate()
    towardMoon.y = 0.19
    return towardMoon.normalize()
  }
  const angle =
    shot === 'sunrise'
      ? 1.39
      : shot === 'night'
        ? 2.5
        : shot === 'ring'
          ? 1.1
          : shot === 'horizon'
            ? 0.99
            : 0.83
  axis.copy(subject.position).normalize().negate().applyAxisAngle(T.Object3D.DEFAULT_UP, angle)
  axis.y =
    shot === 'ring'
      ? -0.12
      : subject.id === 'saturn'
        ? 0.49
        : shot === 'horizon'
          ? 0.09
          : shot === 'system'
            ? 0.72
            : 0.215
  return axis.normalize()
}

// Keep a safety shell above each globe, even while the target is panned.
// Calculations use JS doubles before Three builds camera-relative model-view matrices.
export function resolveCamera(position: T.Vector3, bodies: Target[]) {
  let clearance = Infinity
  for (const body of bodies) {
    if (body.hidden) continue
    const d = position.distanceTo(body.position)
    const limit = body.radius * 1.022
    if (d < limit) {
      if (d < 1e-16) position.z += limit
      else
        position
          .sub(body.position)
          .multiplyScalar(limit / d)
          .add(body.position)
    }
    clearance = Math.min(clearance, Math.max(d, limit) - body.radius)
  }
  return clearance
}
