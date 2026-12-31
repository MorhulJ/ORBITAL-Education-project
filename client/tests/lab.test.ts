import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Sandbox,
  STEP,
  kindNames,
  suggestBody,
  suggestVelocity,
  measure,
  type Kind,
} from '../src/shared/lib/physics'
import { GRAVITY, SOFTENING } from '../src/shared/lib/physics/model'

test('draft predictions agree with creating and editing without committing previews', () => {
  const s = new Sandbox()
  const original = structuredClone(s.bodies)
  const body = suggestBody(s)
  s.setPreview(body)
  const prediction = s.predict().get(body.id)!
  assert.deepEqual(s.bodies, original)
  assert.equal(s.displayBodies.length, 3)
  s.add(body)
  assert.equal(s.preview, undefined)
  s.advance(800)
  assert.deepEqual(s.bodies[2].position, prediction[10])
  const modified = { ...s.bodies[2], mass: 7, name: 'Altered' }
  s.setPreview(modified)
  assert.equal(s.displayBodies.length, 3)
  assert.notEqual(s.bodies[2].mass, 7)
  const edited = s.predict().get(body.id)!
  s.edit(modified)
  s.advance(800)
  assert.deepEqual(s.bodies[2].position, edited[10])
  assert.throws(() => s.edit({ ...modified, velocity: [0, Infinity, 0] }))
  assert.equal(s.bodies[2].mass, 7)
})

test('snapshot roundtrip retains every type and reset restores a deep copy', () => {
  const s = new Sandbox()
  for (const kind of Object.keys(kindNames) as Kind[]) s.add({ ...suggestBody(s), kind })
  const stored = s.snapshot('Laboratory')
  s.load('binary')
  s.restore(JSON.parse(JSON.stringify(stored)))
  assert.equal(s.scenarioName, 'Laboratory')
  assert.equal(s.scenarioId, 'custom')
  s.advance(2000)
  assert.notDeepEqual(s.bodies, stored.bodies)
  s.reset()
  assert.deepEqual(s.bodies, stored.bodies)
  assert.equal(s.time, 0)
  stored.bodies[0].mass = 500
  assert.notEqual(s.bodies[0].mass, 500)
  s.load('comet')
  s.advance(400000)
  const comet = s.snapshot()
  s.restore(comet)
  assert.deepEqual(s.bodies, comet.bodies)
})

test('bad files never partially replace the active system', () => {
  const s = new Sandbox()
  const before = s.snapshot()
  const [a, b] = before.bodies
  for (const candidate of [
    null,
    [],
    { ...before, version: 2 },
    { ...before, name: '' },
    { ...before, bodies: [] },
    ...[
      a,
      { ...b, color: '#123' },
      { ...b, radius: -1 },
      { ...b, kind: 'constructor' },
      { ...b, mass: 1 / 0 },
      { ...b, position: [1, 2] },
      { ...b, name: 3 },
      null,
    ].map((x) => ({ ...before, bodies: [a, x] })),
  ]) {
    assert.throws(() => s.restore(candidate))
    assert.deepEqual(s.snapshot(), before)
    assert.equal(s.scenarioId, 'orbit')
  }
})

test('existing escape coordinates and merger masses can be retained during edits', () => {
  const s = new Sandbox()
  const record = s.snapshot()
  record.bodies[0].mass = 7500
  record.bodies[1].position[0] = 30000
  s.restore(record)
  s.edit({ ...s.bodies[0], name: 'Merged' })
  s.edit({ ...s.bodies[1], name: 'Escaped' })
  assert.equal(s.bodies[0].mass, 7500)
  assert.equal(s.bodies[1].position[0], 30000)
  assert.throws(() => s.edit({ ...s.bodies[0], mass: 7600 }))
  assert.throws(() => s.edit({ ...s.bodies[1], position: [30001, 0, 0] }))
})

test('pairwise circular velocity matches a moving primary and escape has zero relative energy', () => {
  const s = new Sandbox()
  const [a, b] = s.bodies
  const v = suggestVelocity(b, a)
  assert.ok(Math.abs(v[2] - b.velocity[2]) < 1e-10)
  const esc = suggestVelocity(b, a, true)
  const relativeEnergy =
    0.5 * (esc[2] - a.velocity[2]) ** 2 -
    (1000 * GRAVITY * (a.mass + b.mass)) / Math.hypot(80, SOFTENING)
  assert.ok(Math.abs(relativeEnergy) < 1e-10)
  assert.throws(() => suggestVelocity(a, a))
})

test('energy, center and momenta use SI except the center which uses scene units', () => {
  const b = {
    ...suggestBody(new Sandbox()),
    mass: 1,
    position: [3, 0, 0] as [number, number, number],
    velocity: [0, 2, 0] as [number, number, number],
  }
  const m = measure([b])
  assert.deepEqual(m.center, b.position)
  assert.equal(m.momentum[1], 5.9722e24 * 2e3)
  assert.ok(Math.abs(m.angular[2] / (5.9722e24 * 6e9) - 1) < 1e-12)
  assert.equal(m.kinetic, 5.9722e24 * 2e6)
  assert.equal(m.potential, 0)
  const s = new Sandbox()
  s.load('binary')
  const initial = s.initialEnergy
  assert.ok(initial < 0)
  s.advance(20000)
  const now = measure(s.bodies)
  assert.ok(Math.abs(now.energy / initial - 1) < 1e-9)
  assert.ok(Math.hypot(...now.center) < 1e-9)
  assert.equal(s.samples.length, 120)
  assert.equal(s.initialEnergy, initial)
  s.remove(s.bodies[1].id)
  assert.equal(s.samples.length, 1)
  assert.equal(s.initialEnergy, measure(s.bodies).energy)
})

test('inelastic mergers retain the energy reference even for initial overlap', () => {
  const s = new Sandbox()
  s.load('binary')
  const [a, b] = s.bodies
  s.edit({ ...b, position: [...a.position] })
  const initial = s.initialEnergy
  s.advance(STEP)
  assert.equal(s.bodies.length, 1)
  assert.equal(s.bodies[0].mass, 640)
  assert.equal(s.initialEnergy, initial)
  assert.equal(measure(s.bodies).kinetic, 0)
})
