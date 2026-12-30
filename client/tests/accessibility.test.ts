import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../src/entities/simulation/model/simulation'
import { PlacementView } from '../src/widgets/viewport/lib/controls/placement'
import { TapGesture } from '../src/widgets/viewport/lib/controls/tap'

test('Classroom settings publish snapshots without changing the running clock', () => {
  const sim = new Simulation()
  const clock = sim.getClockSnapshot()
  const original = sim.getSettingsSnapshot()
  assert.equal(original.projector, false)
  assert.equal(original.reducedMotion, false)
  sim.setSetting('projector', true)
  sim.setSetting('reducedMotion', true)
  assert.equal(sim.getSettingsSnapshot().projector, true)
  assert.equal(sim.getSettingsSnapshot().reducedMotion, true)
  assert.equal(original.projector, false)
  assert.equal(sim.getClockSnapshot(), clock)
})

test('Reduced motion snaps the placement zoom to its target in one frame', () => {
  const view = new PlacementView()
  view.update(1 / 60, 120, undefined, true)
  assert.equal(view.span, 120)
  view.update(1 / 60, 240)
  assert.ok(view.span > 120 && view.span < 240)
})

test('Only an uninterrupted primary tap selects a body', () => {
  const tap = new TapGesture()
  tap.start(1, 10, 20, true)
  assert.equal(tap.finish(1, 12, 19), true)
  tap.start(1, 10, 20, true)
  tap.move(1, 40, 20)
  assert.equal(tap.finish(1, 10, 20), false)
  tap.start(1, 10, 20, true)
  tap.start(2, 10, 50, false)
  assert.equal(tap.finish(2, 10, 50), false)
  assert.equal(tap.finish(1, 10, 20), false)
  tap.start(3, 10, 20, true)
  tap.cancel()
  assert.equal(tap.finish(3, 10, 20), false)
})
