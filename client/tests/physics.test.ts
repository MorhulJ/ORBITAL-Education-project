import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Sandbox,
  STEP,
  limits,
  scenarios,
  suggestBody,
  type Body,
} from '../src/shared/lib/physics/index'

function distance(a: Body, b: Body) {
  return Math.hypot(...a.position.map((p, i) => p - b.position[i]))
}

function close(observed: number, expected: number, tolerance = 1e-8) {
  assert.ok(Math.abs(observed - expected) < tolerance, `${observed} ≠ ${expected}`)
}

test('circular orbit keeps its radius through 30 revolutions', () => {
  const sim = new Sandbox()
  for (let i = 0; i < 380; i++) {
    sim.advance(1000)
    close(distance(sim.bodies[0], sim.bodies[1]), 80, 0.0002)
  }
  for (const trail of sim.trails.values()) assert.equal(trail.length, 250)
})

test('binary stars orbit a fixed barycenter', () => {
  const sim = new Sandbox()
  sim.load('binary')
  sim.advance(2800)
  const [a, b] = sim.bodies
  assert.ok(a.position[2] < -45 && b.position[2] > 45)
  for (let i = 0; i < 3; i++) {
    close(a.position[i] + b.position[i], 0)
    close(a.mass * a.velocity[i] + b.mass * b.velocity[i], 0)
  }
})

test('all three equal masses return near their initial positions', () => {
  const sim = new Sandbox()
  sim.load('three')
  const before = structuredClone(sim.bodies)
  // Nearest 4-second tick to the 12,201.7272 s period. The interpolated
  // full-period return and independent reference are tested in precision.test.
  sim.advance(12200)
  assert.equal(sim.bodies.length, 3)
  sim.bodies.forEach((body, i) => assert.ok(distance(body, before[i]) < 0.09))
})

test('gravity deflects the escaping comet without capturing it', () => {
  const sim = new Sandbox()
  sim.load('comet')
  sim.advance(2000)
  assert.ok(distance(sim.bodies[0], sim.bodies[1]) < 40)
  assert.ok(sim.bodies[1].velocity[2] < -25)
  sim.advance(10000)
  assert.ok(distance(sim.bodies[0], sim.bodies[1]) > 400)
})

test('inelastic collision conserves mass, momentum and volume', () => {
  const sim = new Sandbox()
  sim.load('collision')
  sim.advance(3000)
  assert.equal(sim.bodies.length, 1)
  const [merged] = sim.bodies
  close(merged.mass, 154)
  close(merged.radius ** 3, 14 ** 3 + 12 ** 3)
  close(Math.hypot(...merged.velocity), 0)
  close(Math.hypot(...merged.position), 0)
  assert.deepEqual([...sim.trails.keys()], [merged.id])
  sim.reset()
  assert.equal(sim.time, 0)
  assert.equal(sim.bodies.length, 2)
  assert.equal(sim.scenarioId, 'collision')
})

test('swept spheres catch a high-speed crossing between sample times', () => {
  const sim = new Sandbox()
  for (const body of [...sim.bodies]) sim.remove(body.id)
  for (const sign of [-1, 1]) {
    sim.add({
      ...suggestBody(sim),
      radius: 0.5,
      mass: 0.0001,
      position: [sign * 1.1, 0, 0],
      velocity: [-sign * 500, 0, 0],
    })
  }
  sim.advance(STEP)
  assert.equal(sim.bodies.length, 1)
  close(sim.bodies[0].mass, 0.0002)
})

test('scenario forecasts match actual paths and do not mutate the simulation', () => {
  const sim = new Sandbox()
  for (const { id } of scenarios) {
    sim.load(id)
    const old = structuredClone(sim.bodies)
    const paths = sim.predict()
    assert.deepEqual(sim.bodies, old)
    assert.equal(sim.time, 0)
    sim.advance(4000)
    for (const body of sim.bodies) assert.deepEqual(paths.get(body.id)?.[50], body.position)
  }
})

test('accumulated frame fractions reproduce one continuous step', () => {
  const a = new Sandbox(),
    b = new Sandbox()
  a.advance(1200)
  for (let i = 0; i < 480; i++) b.advance(2.5)
  assert.equal(a.time, b.time)
  assert.deepEqual(a.bodies, b.bodies)
})

test('custom bodies are independent, deletable, validated and bounded', () => {
  const sim = new Sandbox()
  const body = suggestBody(sim)
  assert.throws(() => sim.add({ ...body, mass: NaN }))
  assert.throws(() => sim.add({ ...body, radius: 0 }))
  assert.throws(() => sim.add({ ...body, position: [0, Infinity, 4] }))
  assert.throws(() => sim.add({ ...body, velocity: [0, -10000, 0] }))
  sim.advance(Infinity)
  sim.advance(NaN)
  assert.equal(sim.time, 0)
  sim.add(body)
  assert.throws(() => sim.add(body))
  sim.advance(100)
  assert.notDeepEqual(body.position, sim.bodies[2].position)
  sim.remove(body.id)
  assert.equal(sim.bodies.length, 2)
  assert.ok(!sim.trails.has(body.id))
  while (sim.bodies.length < limits.count) sim.add(suggestBody(sim))
  assert.throws(() => sim.add(suggestBody(sim)))
  sim.advance(50000)
  assert.ok(sim.bodies.every((b) => [...b.position, ...b.velocity].every(Number.isFinite)))
})
