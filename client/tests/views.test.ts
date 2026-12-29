import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  contentRect,
  cameraDistance,
  resolveCamera,
  BASE_FOV,
  shotAxis,
} from '../src/widgets/viewport/lib/controls/framing'
import { Simulation, DAY, epoch } from '../src/entities/simulation/model/simulation'
import { AdaptiveResolution } from '../src/widgets/viewport/lib/scene/resolution'
const earth = {
  id: 'earth',
  name: 'Earth',
  color: '#0088ff',
  position: new Vector3(1, 0, 0),
  radius: 2.58,
}
test('The globe fits between the top bar and measured inspector at four sizes', () => {
  const sim = new Simulation()
  sim.selected = 'earth'
  for (const [width, height, sheet] of [
    [837, 947, 370],
    [390, 844, 329],
    [900, 680, 0],
    [1440, 900, 0],
  ]) {
    sim.sheetHeight = sheet
    const area = contentRect(width, height, sim, true)
    const distance = cameraDistance(earth, height, area, 'default', 0)
    const diameter =
      (height * earth.radius) /
      (Math.tan((BASE_FOV * Math.PI) / 360) * Math.sqrt(distance ** 2 - earth.radius ** 2))
    assert.ok(diameter < area.width && diameter < area.height)
    assert.ok(area.y + area.height <= height - sheet - 70)
    if (width >= 880) assert.ok(area.x + area.width <= width - 300)
  }
})
test('The measurements panel reserves room on tablets and phones', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  sim.sciencePanel = true
  assert.ok(contentRect(837, 947, sim, false).width < 837 - 313)
  assert.ok(contentRect(390, 844, sim, false).height < 844 / 2)
})
test('The pair camera projects the Moon away from Earth', () => {
  const moon = { ...earth, id: 'moon', position: new Vector3(5.5, 0, 3) }
  const axis = shotAxis(earth, 'pair', moon)
  assert.ok(Math.abs(axis.dot(moon.position.clone().sub(earth.position))) < 1e-12)
  assert.ok(Math.abs(axis.length() - 1) < 1e-12)
})
test('Collision shells at illustrated and true-scale satellite radii remain finite', () => {
  for (const radius of [8.85, 0.0001, 1.28e-7]) {
    const body = { ...earth, position: new Vector3(270, -40, 20), radius }
    const camera = body.position.clone()
    const distance = resolveCamera(camera, [body])
    assert.ok(distance > 0 && Number.isFinite(distance))
    assert.ok(camera.distanceTo(body.position) > radius * 1.02)
  }
})
test('Render resolution adapts after sustained load, preserving photo output', () => {
  const resolution = new AdaptiveResolution()
  const s = new Simulation().settings
  const ratio = (still = false) => resolution.ratio(s, still, 1, 1440, 900)
  for (let i = 0; i < 2; i++) resolution.sample(25)
  assert.equal(ratio(), 1)
  resolution.sample(24)
  assert.ok(ratio() < 1)
  assert.equal(ratio(true), 1)
  s.adaptive = false
  assert.equal(ratio(), 1)
  s.quality = 'Ultra'
  assert.ok(ratio() > 1)
  assert.ok(resolution.ratio(s, true, 3, 7680, 4320) ** 2 * 7680 * 4320 < 12000001)
})
test('The UTC clock drops the date model when leaving the supported interval', () => {
  const sim = new Simulation()
  sim.settings.ephemeris = true
  sim.setDays((Date.UTC(2051, 0, 1) - epoch) / DAY - 1 / 86400)
  assert.equal(sim.settings.ephemeris, true)
  sim.update(0.01)
  assert.equal(sim.settings.ephemeris, false)
  assert.equal(sim.dateWarning, true)
  const day = sim.days
  sim.setDays(Infinity)
  assert.equal(sim.days, day)
})
