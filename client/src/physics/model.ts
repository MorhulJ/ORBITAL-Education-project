export type Vec3 = [number, number, number]
export const kindNames = {
  planet: 'Rocky planet',
  gas: 'Gas giant',
  star: 'Star',
  asteroid: 'Asteroid',
  comet: 'Comet',
}
export type Kind = keyof typeof kindNames
// One Mm of arrow length per km/s, equivalent to drifting for 1000 seconds.
export const VELOCITY_SCALE = 1

/** One scene unit is one megametre (1,000 km) in the sandbox. */
export interface Body {
  id: string
  name: string
  kind?: Kind
  color: string
  mass: number // Earth masses
  radius: number // Mm
  position: Vec3 // Mm
  velocity: Vec3 // km/s
}

export const limits = {
  count: 16,
  name: 32,
  mass: [0.00001, 5000],
  radius: [0.5, 60],
  position: [-10000, 10000],
  velocity: [-500, 500],
} as const

// Earth's standard gravitational parameter is 398600.4418 km³/s².
// Dividing by 1000² lets us use distances in Mm for accelerations in km/s².
export const GRAVITY = 0.3986004418
// A one-metre distance floor only protects coincident previews. The smallest
// pair already makes contact at 1 Mm, so every separated pair uses exact 1/r².
export const SOFTENING = 1e-6
export const STEP = 4 // seconds

/** Relative two-body circular velocity in km/s at separation in Mm. */
export function circularSpeed(mass: number, separation: number): number {
  return Math.sqrt((1000 * GRAVITY * mass) / Math.max(separation, SOFTENING))
}

export function copyBody(body: Body): Body {
  return { ...body, position: [...body.position], velocity: [...body.velocity] }
}

// A merged body can exceed creation limits, and escape paths leave the editor's range.
const snapshotLimits = {
  mass: [limits.mass[0], limits.count * limits.mass[1]],
  radius: [limits.radius[0], 152],
  position: [-1e8, 1e8],
  velocity: [-1e5, 1e5],
} as const

/** Editing a merged or escaping body can preserve an out-of-range value,
 * or move it back toward the usual range without increasing the excess. */
export function inputBounds(
  key: keyof typeof snapshotLimits,
  index: number,
  source?: Body | 'snapshot',
) {
  if (source === 'snapshot') return snapshotLimits[key]
  if (!source) return limits[key]
  const value = source[key]
  const previous = typeof value === 'number' ? value : value[index]
  return [Math.min(limits[key][0], previous), Math.max(limits[key][1], previous)] as const
}

export function validateBody(body: Body, bodies: Body[], source?: Body | 'snapshot') {
  if (bodies.length >= limits.count) throw new RangeError('This sandbox is full. Remove a body first.')
  if (
    !body ||
    typeof body.id !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,48}$/.test(body.id) ||
    bodies.some((other) => other.id === body.id)
  ) {
    throw new Error('Each body needs a unique identifier.')
  }
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > limits.name) {
    throw new Error('Enter a name between 1 and 32 characters.')
  }
  if (body.kind !== undefined && (typeof body.kind !== 'string' || !Object.hasOwn(kindNames, body.kind)))
    throw new Error('Unknown body type.')
  if (typeof body.color !== 'string' || !/^#[a-f\d]{6}$/i.test(body.color))
    throw new Error('Choose a six-digit hex color.')
  for (const key of ['mass', 'radius', 'position', 'velocity'] as const) {
    const values = key === 'mass' || key === 'radius' ? [body[key]] : body[key]
    const length = key === 'mass' || key === 'radius' ? 1 : 3
    if (!Array.isArray(values) || values.length !== length) throw new RangeError(`Invalid ${key} field.`)
    for (let i = 0; i < length; i++) {
      const [min, max] = inputBounds(key, i, source)
      const v = values[i]
      if (!Number.isFinite(v) || v < min || v > max)
        throw new RangeError(`Enter ${key} values from ${min} to ${max}.`)
    }
  }
}
