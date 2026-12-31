import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../src/shared/lib/physics/index'
import {
  DAY,
  Simulation,
  epoch,
  type SimulationChannel,
} from '../src/entities/simulation/model/simulation'

const ALL_CHANNELS: SimulationChannel[] = [
  'shell',
  'playback',
  'clock',
  'settings',
  'camera',
  'roster',
  'telemetry',
  'overlays',
  'fps',
  'notice',
]

function trackChannels(sim: Simulation) {
  const counts = Object.fromEntries(ALL_CHANNELS.map((c) => [c, 0])) as Record<SimulationChannel, number>
  const unsubs = ALL_CHANNELS.map((c) =>
    sim.subscribe(c, () => {
      counts[c]++
    }),
  )
  return {
    counts,
    reset() {
      for (const c of ALL_CHANNELS) counts[c] = 0
    },
    dispose() {
      for (const u of unsubs) u()
    },
  }
}

test('snapshots return stable references when state has not changed', () => {
  const sim = new Simulation()
  assert.strictEqual(sim.getShellSnapshot(), sim.getShellSnapshot())
  assert.strictEqual(sim.getPlaybackSnapshot(), sim.getPlaybackSnapshot())
  assert.strictEqual(sim.getClockSnapshot(), sim.getClockSnapshot())
  assert.strictEqual(sim.getSettingsSnapshot(), sim.getSettingsSnapshot())
  assert.strictEqual(sim.getCameraSnapshot(), sim.getCameraSnapshot())
  assert.strictEqual(sim.getRosterSnapshot(), sim.getRosterSnapshot())
  assert.strictEqual(sim.getTelemetrySnapshot(), sim.getTelemetrySnapshot())
  assert.strictEqual(sim.getOverlaysSnapshot(), sim.getOverlaysSnapshot())
  assert.strictEqual(sim.getNoticeSnapshot(), sim.getNoticeSnapshot())
  assert.strictEqual(sim.getFpsSnapshot(), sim.getFpsSnapshot())

  // Calling flush() with no changes preserves every reference
  const before = {
    shell: sim.getShellSnapshot(),
    playback: sim.getPlaybackSnapshot(),
    clock: sim.getClockSnapshot(),
    settings: sim.getSettingsSnapshot(),
    camera: sim.getCameraSnapshot(),
    roster: sim.getRosterSnapshot(),
    telemetry: sim.getTelemetrySnapshot(),
    overlays: sim.getOverlaysSnapshot(),
    notice: sim.getNoticeSnapshot(),
    fps: sim.getFpsSnapshot(),
  }
  sim.flush()
  assert.strictEqual(sim.getShellSnapshot(), before.shell)
  assert.strictEqual(sim.getPlaybackSnapshot(), before.playback)
  assert.strictEqual(sim.getClockSnapshot(), before.clock)
  assert.strictEqual(sim.getSettingsSnapshot(), before.settings)
  assert.strictEqual(sim.getCameraSnapshot(), before.camera)
  assert.strictEqual(sim.getRosterSnapshot(), before.roster)
  assert.strictEqual(sim.getTelemetrySnapshot(), before.telemetry)
  assert.strictEqual(sim.getOverlaysSnapshot(), before.overlays)
  assert.strictEqual(sim.getNoticeSnapshot(), before.notice)
  assert.strictEqual(sim.getFpsSnapshot(), before.fps)

  assert.ok(Object.isFrozen(before.shell))
  assert.ok(Object.isFrozen(before.playback))
  assert.ok(Object.isFrozen(before.clock))
  assert.ok(Object.isFrozen(before.settings))
  assert.ok(Object.isFrozen(before.camera))
  assert.ok(Object.isFrozen(before.roster))
  assert.ok(Object.isFrozen(before.telemetry))
  assert.ok(Object.isFrozen(before.overlays))
  assert.ok(Object.isFrozen(before.notice))
})

test('paused clock and invalid deltas emit zero notifications across all channels', () => {
  const sim = new Simulation()
  sim.paused = true
  const tracker = trackChannels(sim)

  const clockBefore = sim.getClockSnapshot()
  const telemetryBefore = sim.getTelemetrySnapshot()

  for (const mode of ['explore', 'sandbox'] as const) {
    sim.mode = mode
    tracker.reset()
    for (const dt of [1 / 60, 0.25, 10, 0, -1, NaN, Infinity]) {
      sim.update(dt)
      sim.update(dt, false)
    }
    sim.flush()
    for (const c of ALL_CHANNELS) {
      assert.equal(tracker.counts[c], 0, `expected 0 ${c} notifications while paused in ${mode}`)
    }
  }

  assert.strictEqual(sim.getTelemetrySnapshot(), telemetryBefore)
  // Mode changed once, so clock snapshot differs from initial Explore snapshot,
  // but remained stable during all paused updates in Sandbox.
  const sandboxPausedClock = sim.getClockSnapshot()
  assert.notStrictEqual(sandboxPausedClock, clockBefore)
  sim.update(5)
  sim.flush()
  assert.strictEqual(sim.getClockSnapshot(), sandboxPausedClock)

  tracker.dispose()
})

test('Explore ticks notify only the clock channel and never unrelated UI channels', () => {
  const sim = new Simulation()
  const tracker = trackChannels(sim)

  const shellBefore = sim.getShellSnapshot()
  const playbackBefore = sim.getPlaybackSnapshot()
  const settingsBefore = sim.getSettingsSnapshot()
  const rosterBefore = sim.getRosterSnapshot()
  const telemetryBefore = sim.getTelemetrySnapshot()
  const clockBefore = sim.getClockSnapshot()

  sim.update(1 / 60)
  assert.equal(tracker.counts.clock, 1)
  assert.notStrictEqual(sim.getClockSnapshot(), clockBefore)
  assert.ok(sim.getClockSnapshot().days > clockBefore.days)

  for (const c of ALL_CHANNELS) {
    if (c === 'clock') continue
    assert.equal(tracker.counts[c], 0, `unexpected ${c} notification on Explore tick`)
  }
  assert.strictEqual(sim.getShellSnapshot(), shellBefore)
  assert.strictEqual(sim.getPlaybackSnapshot(), playbackBefore)
  assert.strictEqual(sim.getSettingsSnapshot(), settingsBefore)
  assert.strictEqual(sim.getRosterSnapshot(), rosterBefore)
  assert.strictEqual(sim.getTelemetrySnapshot(), telemetryBefore)

  tracker.dispose()
})

test('Sandbox sub-step updates stay silent until a full physics step commits', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  sim.setRate(1)
  const tracker = trackChannels(sim)

  const clockBefore = sim.getClockSnapshot()
  const telemetryBefore = sim.getTelemetrySnapshot()
  const rosterBefore = sim.getRosterSnapshot()

  // Half a STEP accumulates remainder without changing sandbox.time or bodies
  sim.update(STEP / 2)
  sim.flush()
  for (const c of ALL_CHANNELS) {
    assert.equal(tracker.counts[c], 0, `sub-step should not notify ${c}`)
  }
  assert.strictEqual(sim.getClockSnapshot(), clockBefore)
  assert.strictEqual(sim.getTelemetrySnapshot(), telemetryBefore)

  // Second half commits one STEP
  sim.update(STEP / 2)
  assert.equal(tracker.counts.clock, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.equal(tracker.counts.roster, 0)
  assert.equal(tracker.counts.shell, 0)
  assert.equal(tracker.counts.playback, 0)
  assert.equal(tracker.counts.settings, 0)
  assert.equal(sim.getClockSnapshot().sandboxTime, STEP)
  assert.equal(sim.getTelemetrySnapshot().time, STEP)
  assert.strictEqual(sim.getRosterSnapshot(), rosterBefore)

  tracker.dispose()
})

test('Sandbox collision merge updates roster snapshot and notifies subscribers', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  sim.loadScenario('collision')
  sim.setRate(1)
  const tracker = trackChannels(sim)

  const rosterBefore = sim.getRosterSnapshot()
  assert.equal(rosterBefore.bodies.length, 2)

  sim.update(3000)
  assert.equal(tracker.counts.roster, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.equal(tracker.counts.clock, 1)
  assert.notStrictEqual(sim.getRosterSnapshot(), rosterBefore)
  assert.equal(sim.getRosterSnapshot().bodies.length, 1)

  tracker.dispose()
})

test('update(dt, false) defers sampled notifications until flush() while dateWarning fires immediately', () => {
  const sim = new Simulation()
  sim.setSetting('ephemeris', true)
  sim.setDays((Date.UTC(2051, 0, 1) - epoch) / DAY - 1 / 86400)
  const tracker = trackChannels(sim)

  // Normal frame update with notify=false defers clock sampling
  sim.setSetting('ephemeris', true)
  sim.setDays((Date.UTC(2051, 0, 1) - epoch) / DAY - 10)
  tracker.reset()
  sim.update(1 / 60, false)
  assert.equal(tracker.counts.clock, 0)
  sim.flush()
  assert.equal(tracker.counts.clock, 1)

  // Crossing the 2050 boundary triggers immediate settings + notice fault notifications
  sim.setDays((Date.UTC(2051, 0, 1) - epoch) / DAY - 1 / 86400)
  tracker.reset()
  sim.update(0.01, false)
  assert.equal(tracker.counts.settings, 1)
  assert.equal(tracker.counts.notice, 1)
  assert.equal(tracker.counts.clock, 0)
  assert.equal(sim.getSettingsSnapshot().ephemeris, false)
  assert.equal(sim.getNoticeSnapshot().dateWarning, true)

  sim.flush()
  assert.equal(tracker.counts.clock, 1)

  sim.dateWarning = false
  assert.equal(sim.getNoticeSnapshot().dateWarning, false)

  tracker.dispose()
})

test('discrete commands notify only affected channels and ignore no-op updates', () => {
  const sim = new Simulation()
  const tracker = trackChannels(sim)

  // No-op calls produce zero notifications
  sim.paused = false
  sim.mode = 'explore'
  sim.selected = null
  sim.setRate(sim.rate)
  sim.setSetting('orbits', true)
  sim.setOverlay('velocity', false)
  sim.setFps(0)
  for (const c of ALL_CHANNELS) {
    assert.equal(tracker.counts[c], 0, `no-op should not notify ${c}`)
  }

  // Setting change notifies only settings
  const settingsBefore = sim.getSettingsSnapshot()
  sim.setSetting('orbits', false)
  assert.equal(tracker.counts.settings, 1)
  assert.equal(tracker.counts.shell, 0)
  assert.equal(tracker.counts.playback, 0)
  assert.equal(tracker.counts.clock, 0)
  assert.equal(sim.getSettingsSnapshot().orbits, false)
  assert.equal(settingsBefore.orbits, true)

  // FPS change notifies only fps
  tracker.reset()
  sim.setFps(60)
  assert.equal(tracker.counts.fps, 1)
  assert.equal(sim.getFpsSnapshot(), 60)
  sim.setFps(60)
  assert.equal(tracker.counts.fps, 1)
  for (const c of ALL_CHANNELS) {
    if (c !== 'fps') assert.equal(tracker.counts[c], 0)
  }

  // Selection change notifies only shell
  tracker.reset()
  sim.selected = 'earth'
  assert.equal(tracker.counts.shell, 1)
  assert.equal(sim.getShellSnapshot().selected, 'earth')
  assert.equal(tracker.counts.clock, 0)

  // Overlay change notifies only overlays
  tracker.reset()
  sim.setOverlay('velocity', true)
  assert.equal(tracker.counts.overlays, 1)
  assert.equal(sim.getOverlaysSnapshot().velocity, true)
  assert.equal(tracker.counts.settings, 0)

  // Camera state change notifies only camera
  tracker.reset()
  sim.fov = 50
  assert.equal(tracker.counts.camera, 1)
  assert.equal(sim.getCameraSnapshot().fov, 50)
  assert.equal(tracker.counts.shell, 0)

  // Ephemeris change notifies settings and clock
  tracker.reset()
  sim.setSetting('ephemeris', true)
  assert.equal(tracker.counts.settings, 1)
  assert.equal(tracker.counts.clock, 1)
  assert.equal(sim.getClockSnapshot().ephemeris, true)

  // Pause notifies playback and clock
  tracker.reset()
  sim.paused = true
  assert.equal(tracker.counts.playback, 1)
  assert.equal(tracker.counts.clock, 1)
  assert.equal(sim.getPlaybackSnapshot().paused, true)
  assert.equal(sim.getClockSnapshot().paused, true)

  // Body add / edit / remove notify roster and telemetry
  sim.mode = 'sandbox'
  sim.loadScenario('orbit')
  tracker.reset()
  const bodiesBefore = sim.getRosterSnapshot().bodies
  sim.addBody({
    id: 'test-1',
    name: 'Probe',
    kind: 'planet',
    color: '#58d6b7',
    mass: 0.1,
    radius: 2,
    position: [120, 0, 0],
    velocity: [0, 0, 2],
  })
  assert.equal(tracker.counts.roster, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.equal(sim.getRosterSnapshot().bodies.length, bodiesBefore.length + 1)
  assert.equal(bodiesBefore.length, 2)

  tracker.reset()
  const added = sim.sandbox.bodies.find((b) => b.id === 'test-1')!
  sim.editBody({ ...added, name: 'Probe II' })
  assert.equal(tracker.counts.roster, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.ok(sim.getRosterSnapshot().bodies.some((b) => b.name === 'Probe II'))

  tracker.reset()
  sim.removeBody('test-1')
  assert.equal(tracker.counts.roster, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.equal(sim.getRosterSnapshot().bodies.length, 2)

  // Reset in Sandbox without body-list changes notifies clock and telemetry,
  // while keeping the roster snapshot reference stable.
  const rosterBeforeReset = sim.getRosterSnapshot()
  sim.paused = false
  sim.update(STEP)
  tracker.reset()
  sim.reset()
  assert.equal(tracker.counts.clock, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.equal(tracker.counts.roster, 0)
  assert.strictEqual(sim.getRosterSnapshot(), rosterBeforeReset)

  // Reset after a collision merge DOES notify roster
  sim.loadScenario('collision')
  sim.setRate(1)
  sim.update(3000)
  assert.equal(sim.getRosterSnapshot().bodies.length, 1)
  tracker.reset()
  sim.reset()
  assert.equal(tracker.counts.clock, 1)
  assert.equal(tracker.counts.telemetry, 1)
  assert.equal(tracker.counts.roster, 1)
  assert.equal(sim.getRosterSnapshot().bodies.length, 2)

  tracker.dispose()
})

test('unsubscribe cleans up listeners, is idempotent, and leaves sibling subscribers intact', () => {
  const sim = new Simulation()
  let a = 0
  let b = 0
  const unsubA = sim.subscribe('clock', () => a++)
  const unsubB = sim.subscribe('clock', () => b++)
  assert.equal(sim.listenerCount('clock'), 2)
  assert.equal(sim.listenerCount(), 2)

  sim.update(1 / 60)
  assert.equal(a, 1)
  assert.equal(b, 1)

  // Unsubscribe A twice
  unsubA()
  unsubA()
  assert.equal(sim.listenerCount('clock'), 1)

  sim.update(1 / 60)
  assert.equal(a, 1)
  assert.equal(b, 2)

  unsubB()
  assert.equal(sim.listenerCount('clock'), 0)
  assert.equal(sim.listenerCount(), 0)

  sim.update(1 / 60)
  assert.equal(a, 1)
  assert.equal(b, 2)
})
