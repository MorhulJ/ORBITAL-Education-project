import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Sandbox, measure, STEP, type Body } from '../src/shared/lib/physics/index'
import { accelerations, Integrator } from '../src/shared/lib/physics/integrator'

import { reference } from './reference/rk4'

const mu = 398600.4418 * 320
const period = 6.325914009782138 * Math.sqrt(78000 ** 3 / mu)
const state = (bodies: Body[]) =>
  bodies.flatMap(({ position: p, velocity: v }) => [p[0] * 1000, p[2] * 1000, v[0], v[2]])

function errorKm(a: number[], b: number[]) {
  return Math.max(...[0, 4, 8].map((i) => Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1])))
}

test('figure eight agrees with an independent Newtonian RK4 reference over ten periods', (t) => {
  const sim = new Sandbox()
  sim.load('three')
  const ref = reference(sim.bodies, 1),
    fine = reference(sim.bodies, 0.5)
  let delta = 0,
    convergence = 0
  while (sim.time < 10 * period) {
    sim.advance(STEP)
    ref.advance(STEP)
    fine.advance(STEP)
    delta = Math.max(delta, ref.differenceMeters(sim.bodies))
    convergence = Math.max(convergence, ref.differenceMeters(fine.state))
  }
  t.diagnostic(
    'Peak position differences in m, solver vs RK4 (1 s), RK4 (1 s) vs RK4 (0.5 s): ' +
      [delta, convergence].join(', '),
  )
  assert.ok(delta < 0.01) // 1 cm
  assert.ok(convergence < 0.002) // 2 mm
})

test('figure eight closes with bounded energy and center drift over 100 periods', (t) => {
  const sim = new Sandbox()
  sim.load('three')
  const initial = state(sim.bodies)
  let peak = 0,
    center = 0
  const returns: number[] = []
  // A fractional return time is usually between ticks. Evaluate the cubic
  // Hermite interpolant using the two bracketing positions and velocities.
  for (const laps of [1, 10, 100]) {
    const time = laps * period
    let prev = initial
    while (sim.time < time) {
      if (sim.time + STEP >= time) prev = state(sim.bodies)
      sim.advance(STEP)
      const m = measure(sim.bodies)
      peak = Math.max(peak, Math.abs(m.energy / sim.initialEnergy - 1))
      center = Math.max(center, Math.hypot(...m.center) * 1e6)
    }
    const next = state(sim.bodies),
      u = 1 - (sim.time - time) / STEP
    const positions = prev.map((x, i) =>
      i % 4 >= 2
        ? 0
        : (1 - 3 * u * u + 2 * u * u * u) * x +
          (3 * u * u - 2 * u * u * u) * next[i] +
          STEP * u * (1 - u) * ((1 - u) * prev[i + 2] - u * next[i + 2]),
    )
    returns.push(errorKm(positions, initial) * 1000)
  }
  t.diagnostic('Maximum return distances in m after 1, 10, 100 laps: ' + returns.join(', '))
  t.diagnostic('Peak fractional energy error: ' + peak + ', center displacement in m: ' + center)
  assert.equal(sim.bodies.length, 3)
  assert.ok(returns[0] < 0.001 && returns[1] < 0.01 && returns[2] < 0.15)
  assert.ok(peak < 1e-10)
  assert.ok(center < 0.01)
})

test('close, separated bodies follow inverse-square gravity with extra time resolution', () => {
  const [a, b] = new Sandbox().bodies
  a.radius = b.radius = 0.5
  a.position = [0, 0, 0]
  b.position = [0, 1.25, 0]
  a.velocity = [0, 0, 0]
  b.velocity = [0, 0, 0]
  const acc = new Float64Array(6)
  accelerations([a, b], acc)
  const unit = 398600.4418 / 1250 ** 2
  assert.ok(Math.abs(acc[1] - unit * b.mass) < 1e-12)
  assert.ok(Math.abs(acc[4] + unit * a.mass) < 1e-12)
  const sim = [a, b]
  const count = new Integrator().step(sim)
  assert.ok(count > 1 && count <= 128)
  assert.equal(sim.length, 1)
  assert.ok(sim[0].position.every(Number.isFinite))
})
