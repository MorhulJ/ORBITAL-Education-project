import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BASE_FOV,
  MIN_SPAN,
  MAX_SPAN,
  contentRect,
  fitSpan,
  gridInterval,
  placementDistance,
} from '../src/widgets/viewport/lib/controls/framing'
import { Sandbox, measure, suggestBody, type Body, type Vec3 } from '../src/shared/lib/physics'
import { outerPlacement, balancedLaunch, companionPeriod } from '../src/shared/lib/physics/launch'
import { Simulation } from '../src/entities/simulation/model/simulation'

function giant(s: Sandbox): Body {
  const draft: Body = { ...suggestBody(s), kind: 'gas', mass: 95, radius: 11 }
  return { ...draft, position: outerPlacement(s.bodies, draft) }
}

function distance(a: Vec3, b: Vec3) {
  return Math.hypot(...a.map((x, i) => x - b[i]))
}

test('outer launch shares recoil without changing internal velocities or center-of-mass speed', () => {
  const s = new Sandbox()
  // Work in a moving frame so accidentally assuming a stationary primary fails.
  const drift = [6, 2, -3]
  for (const b of s.bodies) for (let k = 0; k < 3; k++) b.velocity[k] += drift[k]
  const before = structuredClone(s.bodies)
  const draft = giant(s)
  assert.deepEqual(draft.position, [320, 0, 0])
  const { body, recoil, period, close } = balancedLaunch(s.bodies, draft)
  assert.equal(close, false)
  assert.ok(Math.abs(period - 88326.15) < 0.01)
  s.add(body, recoil)
  assert.equal(companionPeriod(s.bodies, s.bodies[2]), period)
  for (let k = 0; k < 3; k++) {
    const momentum = s.bodies.reduce((p, b) => p + b.mass * (b.velocity[k] - drift[k]), 0)
    assert.ok(Math.abs(momentum) < 1e-9)
    for (const [i, b] of before.entries()) {
      assert.equal(s.bodies[i].velocity[k], b.velocity[k] + recoil[k])
    }
  }
})

test('outer launch flags tight spacing and rejects impossible placements before applying recoil', () => {
  const s = new Sandbox()
  const before = structuredClone(s.bodies)
  const draft = giant(s)
  assert.throws(() => outerPlacement([], draft))
  assert.throws(() => outerPlacement([{ ...s.bodies[0], position: [9999, 0, 0] }], draft))
  assert.throws(() => balancedLaunch(s.bodies, { ...draft, position: [80, 0, 0] }))
  assert.ok(balancedLaunch(s.bodies, { ...draft, position: [0, 140, 0] }).close)
  assert.throws(() => s.add(draft, [0, 1, NaN]))
  assert.deepEqual(s.bodies, before)
})

test('cancelled previews leave the system intact and re-open at the current epoch', () => {
  const s = new Sandbox()
  const before = structuredClone(s.bodies)
  const first = balancedLaunch(s.bodies, giant(s))
  s.setPreview(first.body, first.recoil)
  assert.notDeepEqual(s.displayBodies[0].velocity, s.bodies[0].velocity)
  s.setPreview()
  assert.deepEqual(s.displayBodies, before)
  s.advance(3120)
  const second = balancedLaunch(s.bodies, giant(s))
  s.setPreview(second.body, second.recoil)
  for (const [i, b] of s.bodies.entries()) assert.deepEqual(s.displayBodies[i].position, b.position)
})

test('the extended giant preview spans almost one orbit and agrees with playback after creation', () => {
  const s = new Sandbox()
  const { body, recoil } = balancedLaunch(s.bodies, giant(s))
  s.setPreview(body, recoil)
  const forecast = s.predict(true, true)
  const path = forecast.get(body.id)!
  assert.ok(path.length <= 161)
  assert.ok(path.some(([x]) => x < -160))
  assert.ok(distance(path.at(-1)!, body.position) < 15)
  s.add(body, recoil)
  assert.equal(s.preview, undefined)
  assert.deepEqual(s.predict(true, true), forecast)
  // The giant is sampled every 560 s, the original pair every 80 s.
  s.advance(5600)
  for (const b of s.bodies) assert.deepEqual(forecast.get(b.id)![b.id === body.id ? 10 : 70], b.position)
})

test('the default giant stays nearly circular through 20 outer revolutions', (t) => {
  const s = new Sandbox()
  const launch = balancedLaunch(s.bodies, giant(s))
  s.add(launch.body, launch.recoil)
  const { center, energy } = measure(s.bodies)
  let min = Infinity,
    max = 0,
    minStar = Infinity,
    maxStar = 0,
    maxDrift = 0,
    wraps = 0,
    lastAngle = 0
  for (let i = 0; i < Math.ceil((20 * launch.period) / 200); i++) {
    s.advance(200)
    assert.equal(s.bodies.length, 3)
    const [star, planet, gas] = s.bodies
    const inner = distance(star.position, planet.position)
    assert.ok(inner > 76 && inner < 82)
    const origin = measure([star, planet]).center
    const outer = distance(gas.position, origin)
    min = Math.min(min, outer)
    max = Math.max(max, outer)
    const starDistance = distance(star.position, gas.position)
    minStar = Math.min(minStar, starDistance)
    maxStar = Math.max(maxStar, starDistance)
    maxDrift = Math.max(maxDrift, distance(measure(s.bodies).center, center))
    const angle = Math.atan2(gas.position[2] - origin[2], gas.position[0] - origin[0])
    if (lastAngle - angle > Math.PI) wraps++
    lastAngle = angle
  }
  const turns = wraps + lastAngle / (2 * Math.PI)
  assert.ok(Math.abs(turns - 20) < 0.01)
  assert.ok(min > 319 && max < 321)
  assert.ok(maxDrift < 1e-8)
  const energyDrift = Math.abs(measure(s.bodies).energy / energy - 1)
  assert.ok(energyDrift < 1e-10)
  t.diagnostic(`${turns} turns, outer radius ${min}–${max} Mm, star distance ${minStar}–${maxStar} Mm`)
  t.diagnostic(`Peak center drift ${maxDrift * 1e9} mm, relative energy drift ${energyDrift}`)
})

test('placement zoom fits both editor layouts, scales grid cells and preserves coordinates', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  sim.editing = true
  const s = sim.sandbox
  const { body, recoil } = balancedLaunch(s.bodies, giant(s))
  s.setPreview(body, recoil)
  const original = structuredClone(s.displayBodies)
  const fit = fitSpan(s.displayBodies)
  assert.ok(fit > fitSpan(s.bodies))
  assert.ok(fit / 2 > Math.hypot(...body.position) + body.radius)
  assert.equal(gridInterval(240), 10)
  assert.ok(gridInterval(fit) > gridInterval(240))
  for (const [w, h] of [
    [390, 844],
    [731, 947],
    [1024, 768],
    [1440, 900],
  ]) {
    const area = contentRect(w, h, sim, false)
    assert.ok(w >= 960 ? area.width < w : area.height < h)
    for (const span of [MIN_SPAN, 240, fit, MAX_SPAN]) {
      sim.placementSpan = span
      const d = placementDistance(h, area, sim.placementSpan)
      const height = 2 * d * Math.tan((BASE_FOV * Math.PI) / 360)
      assert.ok(Math.abs((height * Math.min(area.width, area.height)) / h - span) < 1e-8)
      const cells = span / gridInterval(span)
      assert.ok(cells >= 15 && cells <= 42)
    }
  }
  assert.deepEqual(s.displayBodies, original)
})
