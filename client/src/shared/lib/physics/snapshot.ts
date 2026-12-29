import { validateBody, limits, type Body } from './model'

export interface ScenarioSnapshot {
  version: 1
  name: string
  bodies: Body[]
}

// Treat file input AND saved data as untrusted. Build a fresh, whitelisted
// representation, then commit the whole system atomically.
export function parseSnapshot(value: unknown): ScenarioSnapshot {
  const record = value as Partial<ScenarioSnapshot>
  if (!record || record.version !== 1 || !Array.isArray(record.bodies))
    throw new Error('Choose an ORBITAL system JSON file.')
  if (typeof record.name !== 'string' || !record.name.trim() || record.name.trim().length > 48)
    throw new Error('Enter a system name of 1–48 characters.')
  if (!record.bodies.length || record.bodies.length > limits.count)
    throw new Error('A saved system must contain 1–16 bodies.')
  const bodies: Body[] = []
  for (const raw of record.bodies) {
    validateBody(raw, bodies, 'snapshot')
    const { id, kind, name, mass, radius, position, velocity, color } = raw
    bodies.push({
      id,
      kind,
      name: name.trim(),
      mass,
      radius,
      position: [...position],
      velocity: [...velocity],
      color,
    })
  }
  return { version: 1, name: record.name.trim(), bodies }
}
