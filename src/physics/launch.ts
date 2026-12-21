import { circularSpeed, copyBody, limits, type Body, type Vec3 } from './model'

// An outer companion sees the existing bodies as one combined mass only
// when computing launch conditions. Subsequent paths use every pairwise force.
function innerSystem(bodies: readonly Body[]) {
  const center: Vec3 = [0, 0, 0],
    velocity: Vec3 = [0, 0, 0]
  let mass = 0
  for (const b of bodies) {
    mass += b.mass
    for (let i = 0; i < 3; i++) {
      center[i] += b.position[i] * b.mass
      velocity[i] += b.velocity[i] * b.mass
    }
  }
  if (!(mass > 0)) throw new Error('Add a central body before choosing an outer orbit.')
  for (let i = 0; i < 3; i++) {
    center[i] /= mass
    velocity[i] /= mass
  }
  let extent = 0
  for (const b of bodies)
    extent = Math.max(
      extent,
      Math.hypot(b.position[0] - center[0], b.position[1] - center[1], b.position[2] - center[2]) +
        b.radius,
    )
  return { center, velocity, mass, extent }
}

export function outerPlacement(bodies: readonly Body[], draft: Body): Vec3 {
  const { center, extent } = innerSystem(bodies)
  // Keep a new massive body well outside the inner system's current extent.
  // A separation heuristic cannot guarantee stability for arbitrary inputs.
  const r = Math.max(100, Math.ceil((3.7 * extent) / 10) * 10, extent + draft.radius * 4)
  const position: Vec3 = [center[0] + r, center[1], center[2]]
  if (!position.every((x) => Number.isFinite(x) && Math.abs(x) <= limits.position[1]))
    throw new Error('This system extends beyond the placement range. Choose a position manually.')
  return position
}

export function balancedLaunch(bodies: readonly Body[], draft: Body) {
  const { center, velocity, mass, extent } = innerSystem(bodies)
  const dx = draft.position[0] - center[0],
    dy = draft.position[1] - center[1],
    dz = draft.position[2] - center[2]
  const distance = Math.hypot(dx, dy, dz)
  if (!Number.isFinite(distance) || distance <= extent + draft.radius)
    throw new Error('Place the companion beyond the inner system or switch to manual velocity.')
  const speed = circularSpeed(mass + draft.mass, distance)
  const horizontal = Math.hypot(dx, dz)
  const relative: Vec3 =
    horizontal > 1e-12 ? [(-speed * dz) / horizontal, 0, (speed * dx) / horizontal] : [speed, 0, 0]
  const body = copyBody(draft)
  const recoil: Vec3 = [0, 0, 0]
  // Split the relative velocity between the new body and the inner system.
  // This preserves all inner relative velocities and the original center-of-mass speed.
  for (let i = 0; i < 3; i++) {
    recoil[i] = (-relative[i] * body.mass) / (mass + body.mass)
    body.velocity[i] = velocity[i] + relative[i] + recoil[i]
  }
  return { body, recoil, period: (2 * Math.PI * distance * 1000) / speed, close: distance < 3 * extent }
}

// Estimate a useful interval for drawing a companion's forecast. This
// time estimate never determines the actual points along the trajectory.
export function companionPeriod(system: Body[], body: Body) {
  if (system.length < 2) return 0
  const { center, mass } = innerSystem(system.filter((b) => b !== body))
  const r = Math.hypot(
    body.position[0] - center[0],
    body.position[1] - center[1],
    body.position[2] - center[2],
  )
  return r > 0 ? (2 * Math.PI * r * 1000) / circularSpeed(mass + body.mass, r) : 0
}
