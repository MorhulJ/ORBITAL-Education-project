import { GRAVITY, SOFTENING, circularSpeed, type Body, type Vec3 } from './model'

// Convert momenta and energies to SI for the inspector. Use the same Newtonian
// potential as the solver so drifts measure integration and collision losses.
const EARTH_KG = 5.9722e24
export function measure(bodies: Body[]) {
  const center: Vec3 = [0, 0, 0],
    momentum: Vec3 = [0, 0, 0],
    angular: Vec3 = [0, 0, 0]
  let total = 0,
    kinetic = 0,
    potential = 0
  for (let i = 0; i < bodies.length; i++) {
    const { mass, position, velocity } = bodies[i]
    total += mass
    for (let k = 0; k < 3; k++) {
      center[k] += position[k] * mass
      momentum[k] += velocity[k] * mass
      const j = (k + 1) % 3,
        l = (k + 2) % 3
      angular[k] += (position[j] * velocity[l] - position[l] * velocity[j]) * mass
      kinetic += 0.5 * mass * velocity[k] ** 2
    }
    for (let j = 0; j < i; j++) {
      const other = bodies[j]
      const d = Math.hypot(
        position[0] - other.position[0],
        position[1] - other.position[1],
        position[2] - other.position[2],
      )
      potential -= (1000 * GRAVITY * mass * other.mass) / Math.max(d, SOFTENING)
    }
  }
  for (let k = 0; k < 3; k++) {
    if (total) center[k] /= total
    momentum[k] *= EARTH_KG * 1e3
    angular[k] *= EARTH_KG * 1e9
  }
  kinetic *= EARTH_KG * 1e6
  potential *= EARTH_KG * 1e6
  return { center, momentum, angular, kinetic, potential, energy: kinetic + potential }
}

// Tangent in XZ, relative to a moving primary. Both masses contribute to the
// relative gravitational parameter. The escape speed follows from E = 0.
export function suggestVelocity(draft: Body, primary: Body, escape = false): Vec3 {
  const dx = draft.position[0] - primary.position[0],
    dy = draft.position[1] - primary.position[1],
    dz = draft.position[2] - primary.position[2]
  const d = Math.hypot(dx, dy, dz),
    horizontal = Math.hypot(dx, dz)
  if (d <= draft.radius + primary.radius) throw new Error('Move the body clear of its primary first.')
  const mass = primary.mass + draft.mass
  const speed = circularSpeed(mass, d) * (escape ? Math.SQRT2 : 1)
  return [
    primary.velocity[0] + (horizontal ? -dz / horizontal : 1) * speed,
    primary.velocity[1],
    primary.velocity[2] + (horizontal ? dx / horizontal : 0) * speed,
  ]
}
