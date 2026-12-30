import { MathUtils, Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three'
import { VELOCITY_SCALE, limits, type Body } from '@/shared/lib/physics'
import { fitSpan, MAX_SPAN, MIN_SPAN } from './framing'

const ray = new Raycaster()
const ndc = new Vector2()
const plane = new Plane(new Vector3(0, 1, 0))

// All three gestures use the same perspective projection, including the
// camera offset that reserves space for the editor panel.
export function planePoint(
  camera: PerspectiveCamera,
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  x: number,
  y: number,
  height: number,
) {
  if (!bounds.width || !bounds.height || !Number.isFinite(height)) return null
  ndc.set((2 * (x - bounds.left)) / bounds.width - 1, 1 - (2 * (y - bounds.top)) / bounds.height)
  ray.setFromCamera(ndc, camera)
  plane.constant = -height
  return ray.ray.intersectPlane(plane, new Vector3())
}

// Keep the whole draft and its targeting ring inside the shorter dimension.
export function minimumPlacementSpan(radius: number) {
  return Number.isFinite(radius)
    ? Math.max(MIN_SPAN, Math.min(limits.radius[1], radius) * 3.8)
    : MIN_SPAN
}

// Normalize wheel units first. A large wheel notch must not jump a whole
// level of grid detail in one event, even if the OS scrolls a page at a time.
export function wheelSpan(span: number, delta: number, mode: number) {
  const pixels = delta * (mode === 1 ? 16 : mode === 2 ? 160 : 1)
  return MathUtils.clamp(
    span * Math.exp(MathUtils.clamp(pixels * 0.00125, -0.2, 0.2)),
    MIN_SPAN,
    MAX_SPAN,
  )
}

// A continuous conversion shared by the blue arrow and pointer ray.
// Its apparent length stays steady when the grid reveals a finer level.
export function velocityScale(span: number) {
  return (VELOCITY_SCALE * span) / 240
}

export class PlacementView {
  span = 240
  readonly center = new Vector3()
  private readonly destination = new Vector3()
  private requested = 0

  reframe() {
    this.requested = 0
  }

  zoomAt(goal: number, anchor: Vector3) {
    // Scale the camera-to-anchor displacement by the same ratio as the
    // view span. The interpolation in update keeps the anchor still at
    // every intermediate frame, even when a wheel gesture reverses.
    this.requested = goal
    this.destination.copy(anchor).lerp(this.center, goal / this.span)
  }

  panBy(from: Vector3, to: Vector3) {
    // Grab the visible grid at its current scale, stopping any zoom easing.
    this.requested = this.span
    this.center.add(from).sub(to)
    this.destination.copy(this.center)
  }

  reset(span: number) {
    this.span = span
    this.requested = 0
    this.center.set(0, 0, 0)
    this.destination.set(0, 0, 0)
  }

  update(dt: number, goal: number, draft?: Body, instant = false) {
    if (this.requested !== goal) {
      // Snapshot the draft only on zoom. Following it during placement
      // would also move the plane under the pointer and feed back into drag.
      this.requested = goal
      this.destination.set(0, 0, 0)
      if (draft) {
        const ratio = Math.min(1, goal / fitSpan([draft]))
        this.destination.fromArray(draft.position).multiplyScalar(1 - ratio * ratio)
      }
    }
    // Interpolate in log distance for consistent speed across orders of
    // magnitude. Apply the same fraction of the travel to the focal point.
    const gap = Math.log(goal / this.span)
    if (instant || Math.abs(gap) < 1e-4) {
      this.span = goal
      this.center.copy(this.destination)
      return
    }
    const next = this.span * Math.exp(gap * -Math.expm1(-16 * dt))
    this.center.lerp(this.destination, (next - this.span) / (goal - this.span))
    this.span = next
  }
}
