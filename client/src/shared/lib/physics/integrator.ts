import { GRAVITY, limits, SOFTENING, STEP, type Body } from './model'

// Each pair contributes equal and opposite forces. Return the largest squared
// orbital frequency (s⁻²), also considering crossing rates for step selection.
export function accelerations(bodies: Body[], result: Float64Array, estimateStep = false): number {
  result.fill(0, 0, bodies.length * 3)
  let maxRateSquared = 0
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]
      const dx = b.position[0] - a.position[0]
      const dy = b.position[1] - a.position[1]
      const dz = b.position[2] - a.position[2]
      const r2 = Math.max(dx * dx + dy * dy + dz * dz, SOFTENING * SOFTENING)
      const factor = GRAVITY / (r2 * Math.sqrt(r2))
      const ka = b.mass * factor,
        kb = a.mass * factor
      result[3 * i] += ka * dx
      result[3 * i + 1] += ka * dy
      result[3 * i + 2] += ka * dz
      result[3 * j] -= kb * dx
      result[3 * j + 1] -= kb * dy
      result[3 * j + 2] -= kb * dz
      maxRateSquared = Math.max(maxRateSquared, (ka + kb) / 1000)
      if (estimateStep) {
        const x = b.velocity[0] - a.velocity[0]
        const y = b.velocity[1] - a.velocity[1]
        const z = b.velocity[2] - a.velocity[2]
        const crossing = (x * x + y * y + z * z) / (1e6 * r2)
        maxRateSquared = Math.max(maxRateSquared, crossing)
      }
    }
  }
  return maxRateSquared
}

function absorb(a: Body, b: Body) {
  const mass = a.mass + b.mass
  for (let axis = 0; axis < 3; axis++) {
    a.position[axis] = (a.mass * a.position[axis] + b.mass * b.position[axis]) / mass
    a.velocity[axis] = (a.mass * a.velocity[axis] + b.mass * b.velocity[axis]) / mass
  }
  a.mass = mass
  a.radius = Math.cbrt(a.radius ** 3 + b.radius ** 3)
}

function resolveContacts(bodies: Body[], drift: number): void {
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]
      let x = a.position[0] - b.position[0]
      let y = a.position[1] - b.position[1]
      let z = a.position[2] - b.position[2]
      const u = a.velocity[0] - b.velocity[0]
      const v = a.velocity[1] - b.velocity[1]
      const w = a.velocity[2] - b.velocity[2]
      // Check closest approach along the entire drift segment, in reverse
      // from its endpoint, so fast bodies cannot tunnel through each other.
      const speed2 = u * u + v * v + w * w
      const t = speed2 > 0 ? Math.min(drift, Math.max(0, (x * u + y * v + z * w) / speed2)) : 0
      x -= u * t
      y -= v * t
      z -= w * t
      if (x * x + y * y + z * z <= (a.radius + b.radius) ** 2) {
        const keepFirst = a.mass >= b.mass
        absorb(keepFirst ? a : b, keepFirst ? b : a)
        bodies.splice(keepFirst ? j : i, 1)
        // The enlarged sphere can now touch a previously checked neighbor.
        // Every recursive call removes a body, bounded by the scene limit.
        return resolveContacts(bodies, drift)
      }
    }
  }
}

function kick(bodies: Body[], acc: Float64Array, dt: number) {
  for (let i = 0; i < bodies.length; i++) {
    const v = bodies[i].velocity
    for (let k = 0; k < 3; k++) v[k] += dt * acc[i * 3 + k]
  }
}

function drift(bodies: Body[], seconds: number) {
  const scale = seconds / 1000 // km/s × seconds → Mm
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i]
    for (let k = 0; k < 3; k++) body.position[k] += scale * body.velocity[k]
  }
  resolveContacts(bodies, scale)
}

// The middle kick needs a + (h²/24) (a · ∇)a. Differentiate r/|r|³
// along each pair's total relative acceleration, including other bodies.
// The 2h/3 kick weight gives h³/36. Convert km/s² to Mm/s² once.
function gradientKick(bodies: Body[], acc: Float64Array, h: number) {
  const scale = (GRAVITY * h * h * h) / 36000
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]
      const dx = b.position[0] - a.position[0]
      const dy = b.position[1] - a.position[1]
      const dz = b.position[2] - a.position[2]
      const ax = acc[3 * j] - acc[3 * i]
      const ay = acc[3 * j + 1] - acc[3 * i + 1]
      const az = acc[3 * j + 2] - acc[3 * i + 2]
      const r2 = Math.max(dx * dx + dy * dy + dz * dz, SOFTENING * SOFTENING)
      const radial = (3 * (dx * ax + dy * ay + dz * az)) / r2
      const factor = scale / (r2 * Math.sqrt(r2))
      const x = factor * (ax - radial * dx)
      const y = factor * (ay - radial * dy)
      const z = factor * (az - radial * dz)
      a.velocity[0] += x * b.mass
      a.velocity[1] += y * b.mass
      a.velocity[2] += z * b.mass
      b.velocity[0] -= x * a.mass
      b.velocity[1] -= y * a.mass
      b.velocity[2] -= z * a.mass
    }
  }
}

/** Fourth-order forward force-gradient splitting (Chin 4A).
 * Both drifts move forward in time, so contact checks never visit fictitious
 * backwards stages. See https://arxiv.org/abs/2011.14984 §2.2–2.3.
 */
export class Integrator {
  private readonly acceleration = new Float64Array(limits.count * 3)

  step(bodies: Body[]): number {
    const acc = this.acceleration
    resolveContacts(bodies, 0)
    const rate = Math.sqrt(accelerations(bodies, acc, true))
    // Limit a substep to 0.0025 radians or 0.25% of pair separation.
    // This resolves fast triple encounters while the starter orbit stays
    // at one substep. Bound the work for extreme imported systems.
    const steps = Math.min(128, Math.max(1, Math.ceil((STEP * rate) / 0.0025)))
    const dt = STEP / steps
    for (let step = 0; step < steps; step++) {
      kick(bodies, acc, dt / 6)
      drift(bodies, dt / 2)
      accelerations(bodies, acc)
      kick(bodies, acc, (2 * dt) / 3)
      gradientKick(bodies, acc, dt)
      drift(bodies, dt / 2)
      accelerations(bodies, acc)
      kick(bodies, acc, dt / 6)
    }
    return steps
  }
}
