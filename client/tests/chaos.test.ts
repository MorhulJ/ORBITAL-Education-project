import { test } from 'node:test'
import assert from 'node:assert/strict'
import { measure, Sandbox, STEP, type Vec3 } from '../src/shared/lib/physics'

import { reference } from './reference/rk4'

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

test('Chaotic triple starts in the barycentric frame and resets deterministically', () => {
  const sim = new Sandbox()
  sim.load('chaos')
  const start = structuredClone(sim.bodies)
  assert.equal(start.length, 3)
  assert.equal(new Set(start.map((b) => b.mass)).size, 3)
  assert.equal(new Set(start.map((b) => Math.hypot(...b.velocity))).size, 3)
  for (const key of ['position', 'velocity'] as const) {
    for (let k = 0; k < 3; k++) {
      const sum = start.reduce((s, b) => s + b.mass * b[key][k], 0)
      assert.ok(Math.abs(sum) < 1e-10)
    }
  }
  sim.advance(12000)
  sim.reset()
  assert.deepEqual(sim.bodies, start)
})

// Check the initial ten hours, before any contact. Numerical trajectories
// will eventually diverge even between accurate methods.
function evolve(kick: number) {
  const sim = new Sandbox()
  sim.load('chaos')
  const b = sim.bodies
  b[0].velocity[0] += kick
  b[2].velocity[0] -= (kick * b[0].mass) / b[2].mass
  const initial = measure(b).energy
  const ref = reference(b, 0.5),
    fine = reference(b, 0.25)
  let peakDrift = 0,
    peakDifference = 0,
    convergence = 0
  for (let t = 0; t < 36000; t += STEP) {
    sim.advance(STEP)
    assert.equal(b.length, 3)
    ref.advance(STEP)
    fine.advance(STEP)
    peakDifference = Math.max(peakDifference, fine.differenceMeters(b))
    convergence = Math.max(convergence, fine.differenceMeters(ref.state))
    const { center, energy } = measure(b)
    peakDrift = Math.max(peakDrift, Math.abs(energy / initial - 1))
    assert.ok(Math.hypot(...center) < 1e-8)
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.hypot(...b[i].position) < 90)
      assert.ok(distance(b[i].position, b[(i + 1) % 3].position) > 30)
    }
  }
  return { position: b[2].position, peakDrift, peakDifference, convergence }
}

test('Momentum-balanced velocity perturbation separates trajectories far beyond solver error', (t) => {
  // +0.1 m/s on Astra and -0.2 m/s on Cyra. The largest inertial displacement
  // caused by either kick alone would be 7.2 km over this same interval.
  const baseline = evolve(0),
    altered = evolve(0.0001)
  const separation = distance(baseline.position, altered.position)
  t.diagnostic('Cyra displacement after 10 hours in km: ' + separation * 1000)
  for (const { peakDrift, peakDifference, convergence } of [baseline, altered]) {
    t.diagnostic(
      'Peak errors in m, solver vs RK4 (0.25 s), RK4 (0.5 s) vs RK4 (0.25 s): ' +
        [peakDifference, convergence].join(', '),
    )
    assert.ok(peakDrift < 1e-10)
    assert.ok(peakDifference < 50)
    assert.ok(convergence < 5)
  }
  assert.ok(separation > 25)
})
