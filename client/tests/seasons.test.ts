import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Mesh, Vector3 } from 'three'
import { earthNorthPole } from '../src/shared/lib/astronomy/orbits.ts'
import { SolarScene } from '../src/widgets/viewport/lib/scene/solar.ts'
import { DAY, epoch, Simulation } from '../src/entities/simulation/model/simulation.ts'

// USNO event times (UT, to the minute). See ASTRONOMY.md for the error budget.
const seasons = [
  ['2026-03-20T14:46Z', 0],
  ['2026-06-21T08:24Z', 23.4],
  ['2026-09-23T00:05Z', 0],
  ['2026-12-21T20:50Z', -23.4],
] as const

const rad = Math.PI / 180

test('Mean pole keeps the catalogue tilt and follows JPL’s approximate Earth pole', () => {
  // Independent check against NAIF pck00011, BODY399_POLE_RA/DEC. Convert
  // equatorial J2000 to ecliptic, then into the scene frame (x, z, −y).
  const epsilon = 23.43928 * rad
  for (const centuries of [-2, -1, 0, 0.5]) {
    const utc = Date.UTC(2000, 0, 1, 12) + centuries * 36525 * DAY
    const [x, y, z] = earthNorthPole(utc)
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-12)
    assert.ok(Math.abs(Math.acos(y) / rad - 23.44) < 1e-10)
    const ra = -0.641 * centuries * rad
    const dec = (90 - 0.557 * centuries) * rad
    const eqX = Math.cos(dec) * Math.cos(ra)
    const eqY = Math.cos(dec) * Math.sin(ra)
    const eqZ = Math.sin(dec)
    const refY = eqZ * Math.cos(epsilon) - eqY * Math.sin(epsilon)
    const refZ = -eqY * Math.cos(epsilon) - eqZ * Math.sin(epsilon)
    assert.ok(x * eqX + y * refY + z * refZ > Math.cos(0.01 * rad), `T = ${centuries}`)
  }
})

test('Dated seasons follow the actual Earth surface in both display scales', async (t) => {
  const scene = new SolarScene()
  t.after(() => scene.dispose())
  const sim = new Simulation()
  sim.settings.ephemeris = true
  sim.settings.quality = 'Low'
  const earth = scene.group.getObjectByName('Earth')!
  const sun = scene.group.getObjectByName('Sun')!
  const globe = earth
    .getObjectsByProperty('type', 'Mesh')
    .find((mesh) => mesh instanceof Mesh && mesh.material.name === 'Earth surface')!
  function surfacePole() {
    scene.update(sim, 0, 1000)
    globe.updateWorldMatrix(true, false)
    return new Vector3(0, 1, 0).transformDirection(globe.matrixWorld)
  }
  for (const [utc, expected] of seasons) {
    for (const realistic of [false, true]) {
      await t.test(`${utc} / ${realistic ? 'true' : 'illustrated'} scale`, () => {
        sim.settings.realistic = realistic
        sim.setDays((Date.parse(utc) - epoch) / DAY)
        const pole = surfacePole()
        const reference = new Vector3(...earthNorthPole(Date.parse(utc)))
        assert.ok(pole.distanceTo(reference) < 1e-12)
        const toSun = new Vector3().subVectors(sun.position, earth.position).normalize()
        const declination = Math.asin(pole.dot(toSun)) / rad
        assert.ok(Math.abs(declination - expected) < 0.1, `Expected ${expected}°, got ${declination}°`)
      })
    }
  }

  sim.settings.ephemeris = false
  const composed = new Vector3(-Math.sin(23.44 * rad), Math.cos(23.44 * rad), 0)
  assert.ok(surfacePole().distanceTo(composed) < 1e-12)
  sim.settings.ephemeris = true
  sim.setDays((Date.UTC(2000, 0, 1, 12) - epoch) / DAY)
  const j2000 = new Vector3(0, Math.cos(23.44 * rad), -Math.sin(23.44 * rad))
  assert.ok(surfacePole().distanceTo(j2000) < 1e-12)
})
