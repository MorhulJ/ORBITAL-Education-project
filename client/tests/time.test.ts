import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../src/shared/lib/physics/index'
import {
  Simulation,
  epoch,
  exploreRates,
  sandboxRates,
  speedName,
} from '../src/entities/simulation/model/simulation'

test('Fractional frames hit the first physics tick exactly and invalid deltas are ignored', () => {
  const sim = new Simulation()
  for (const delta of [NaN, Infinity, -1]) sim.update(delta)
  assert.equal(sim.days, 0)
  sim.mode = 'sandbox'
  for (const speed of [1, 10]) {
    sim.reset()
    sim.setRate(speed)
    for (let frame = 0; frame < 240; frame++) sim.update(1 / 60)
    assert.equal(sim.sandbox.time, 4 * speed)
  }
})

test('Explore presets advance the UTC calendar at their advertised rates', () => {
  const sim = new Simulation()
  assert.equal(new Date(epoch).toISOString(), '2026-01-01T00:00:00.000Z')
  assert.deepEqual(sim.speeds, exploreRates)
  assert.deepEqual(sim.speeds.map(speedName), [
    '1×',
    '10×',
    '100×',
    '1,000×',
    '10,000×',
    '1 d/s',
    '7 d/s',
    '30 d/s',
  ])
  for (const rate of sim.speeds) {
    sim.reset()
    sim.setRate(rate)
    sim.update(1)
    assert.ok(Math.abs(sim.days * 86400 - rate) < 1e-8)
  }
  sim.reset()
  sim.setRate(86400)
  sim.update(789)
  assert.equal(new Date(epoch + sim.days * 86400000).toISOString(), '2028-02-29T00:00:00.000Z')
})

test('Sandbox speed presets apply to elapsed seconds without changing the Explore date', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  assert.deepEqual(sim.speeds, sandboxRates)
  assert.deepEqual(sim.speeds.map(speedName), [
    '1×',
    '10×',
    '60×',
    '300×',
    '600×',
    '1,200×',
    '2,400×',
    '4,800×',
  ])
  for (const rate of sim.speeds) {
    sim.reset()
    sim.setRate(rate)
    sim.update(STEP)
    assert.equal(sim.sandbox.time, STEP * rate)
    assert.equal(sim.days, 0)
  }
})

test('Pause freezes both clocks and keeps fractional sandbox time through a speed change', () => {
  const sim = new Simulation()
  sim.setRate(86400)
  sim.update(2)
  sim.paused = true
  sim.update(20)
  assert.equal(sim.days, 2)
  sim.paused = false
  sim.mode = 'sandbox'
  sim.setRate(1)
  sim.update(STEP / 2)
  const before = structuredClone(sim.sandbox.bodies)
  sim.paused = true
  sim.setRate(10)
  sim.update(20)
  assert.equal(sim.sandbox.time, 0)
  assert.deepEqual(sim.sandbox.bodies, before)
  sim.paused = false
  sim.update(STEP / 20)
  assert.equal(sim.sandbox.time, STEP)
  assert.notDeepEqual(sim.sandbox.bodies, before)
})

test('Switching modes preserves each clock, scenario and independent playback rate', () => {
  const sim = new Simulation()
  sim.setRate(604800)
  sim.update(3)
  sim.mode = 'sandbox'
  sim.sandbox.load('three')
  sim.setRate(300)
  sim.update(2)
  const bodies = structuredClone(sim.sandbox.bodies)
  sim.mode = 'explore'
  assert.equal(sim.rate, 604800)
  assert.equal(sim.days, 21)
  sim.update(1)
  assert.equal(sim.days, 28)
  sim.mode = 'sandbox'
  assert.equal(sim.rate, 300)
  assert.equal(sim.sandbox.time, 600)
  assert.equal(sim.sandbox.scenarioId, 'three')
  assert.deepEqual(sim.sandbox.bodies, bodies)
})

test('Reset rewinds only the active mode and clears partial physics ticks', () => {
  const sim = new Simulation()
  sim.setRate(86400)
  sim.update(5)
  sim.mode = 'sandbox'
  sim.sandbox.load('collision')
  const initial = structuredClone(sim.sandbox.bodies)
  sim.setRate(1)
  sim.update(3000 + STEP / 2)
  assert.equal(sim.sandbox.bodies.length, 1)
  sim.paused = true
  sim.reset()
  assert.equal(sim.days, 5)
  assert.equal(sim.paused, true)
  assert.equal(sim.rate, 1)
  assert.deepEqual(sim.sandbox.bodies, initial)
  sim.paused = false
  sim.update(STEP / 2)
  assert.equal(sim.sandbox.time, 0)
  sim.update(STEP / 2)
  sim.mode = 'explore'
  sim.reset()
  assert.equal(sim.days, 0)
  assert.equal(sim.sandbox.time, STEP)
})

test('One long update matches 315 frames at 60 Hz at each mode’s fastest rate', () => {
  for (const mode of ['explore', 'sandbox'] as const) {
    const single = new Simulation(),
      split = new Simulation()
    single.mode = split.mode = mode
    const fastest = Math.max(...single.speeds)
    single.setRate(fastest)
    split.setRate(fastest)
    single.update(5.25)
    for (let frame = 0; frame < 315; frame++) split.update(1 / 60)
    assert.ok(Math.abs(single.days - split.days) < 1e-10)
    assert.equal(single.sandbox.time, split.sandbox.time)
    assert.deepEqual(single.sandbox.bodies, split.sandbox.bodies)
    assert.deepEqual(single.sandbox.trails, split.sandbox.trails)
  }
})
