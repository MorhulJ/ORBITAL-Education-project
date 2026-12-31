import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { bodies, AU_KM } from '../src/shared/lib/astronomy/astronomy.ts'
import { createDateOrbit, orbitPosition } from '../src/shared/lib/astronomy/orbits.ts'

const orbiters = bodies.filter((b) => b.id !== 'sun')

test('Catalogue uses consistent physical units and distinct identities', () => {
  assert.equal(orbiters.length, 22)
  assert.equal(orbiters.filter((b) => b.parent).length, 10)
  assert.equal(new Set(bodies.map((b) => b.id)).size, bodies.length)
  const moon = bodies.find((b) => b.id === 'moon')!
  assert.ok(Math.abs(moon.distance * AU_KM - 384_400) < 1e-8)
  assert.ok(Math.abs(moon.period * 24 - moon.rotation) < 1e-6)
  for (const b of orbiters) {
    assert.ok(b.mass > 0 && b.diameter > 0 && b.period > 0 && b.distance > 0)
    if (b.parent) {
      const parent = bodies.find((q) => q.id === b.parent)!
      assert.ok(parent && bodies.indexOf(parent) < bodies.indexOf(b))
      assert.equal(b.kind, 'Natural satellite')
      assert.ok(Math.abs(Math.abs(b.rotation) - 24 * b.period) < 1e-5)
      const kepler =
        2 * Math.PI * Math.sqrt((b.distance * AU_KM * 1000) ** 3 / (6.6743e-11 * (b.mass + parent.mass)))
      assert.ok(Math.abs(kepler / (b.period * 86400) - 1) < 0.01, b.name)
    } else {
      // The Earth year and the AU give a convenient check on Kepler's third law.
      assert.ok(Math.abs((b.period / 365.2564) ** 2 / b.distance ** 3 - 1) < 0.01)
    }
  }
})

test('Day zero preserves the requested projected bearing and every orbit closes', () => {
  const out: [number, number, number] = [1, 2, 3]
  assert.equal(orbitPosition(bodies[0], 22, 1, 0, out), out)
  assert.deepEqual(out, [0, 0, 0])
  for (const b of orbiters) {
    for (const angle of [-0.31, 0, 1.6, Math.PI, 4.9, 8]) {
      const start = orbitPosition(b, 0, 10, angle)
      const projected = Math.hypot(start[0], start[2])
      assert.ok(Math.abs(start[0] / projected - Math.cos(angle)) < 1e-12)
      assert.ok(Math.abs(start[2] / projected - Math.sin(angle)) < 1e-12)
      assert.deepEqual(orbitPosition(b, b.period, 10, angle), start)
      assert.deepEqual(orbitPosition(b, -b.period, 10, angle), start)
    }
  }
})

test('Each orbit respects apsides, inclination and prograde or retrograde direction', () => {
  for (const b of orbiters) {
    let maxTilt = 0
    let previous = orbitPosition(b, 0, 1, -0.5)
    const n = b.id === 'halley' ? 72000 : 1440
    for (let i = 1; i <= n; i++) {
      const p = orbitPosition(b, (i * b.period) / n, 1, -0.5)
      const r = Math.hypot(...p)
      assert.ok(Math.abs(r - 1) <= b.eccentricity + 1e-12)
      assert.ok((p[0] * previous[2] - p[2] * previous[0]) * (90 - b.inclination) > 0, b.name)
      maxTilt = Math.max(maxTilt, Math.asin(Math.abs(p[1]) / r))
      previous = p
    }
    assert.ok(
      Math.abs((maxTilt * 180) / Math.PI - Math.min(b.inclination, 180 - b.inclination)) < 0.001,
      b.name,
    )
  }
})

test('Date mode places the Earth–Moon barycenter in J2000 ecliptic coordinates', () => {
  const earth = bodies.find((b) => b.id === 'earth')!
  const orbit = createDateOrbit(earth)!
  assert.equal(bodies.filter((b) => createDateOrbit(b)).length, 8)
  orbit.update(Date.UTC(2000, 0, 1, 12))
  const [x, y, z] = orbit.position(1, 0)
  // Scene axes +X, +Y, +Z correspond to ecliptic +X, +Z, -Y.
  assert.ok(Math.abs(x + 0.17717) < 0.0001)
  assert.ok(Math.abs(y) < 0.0001)
  assert.ok(Math.abs(z + 0.96721) < 0.0001)
  for (const b of orbiters) {
    const o = createDateOrbit(b)
    if (!o) continue
    for (const year of [1800, 1900, 2026, 2050]) {
      o.update(Date.UTC(year, 0, 1))
      const pos = o.position(b.distance, 0)
      assert.ok(Math.abs(Math.hypot(...pos) / b.distance - 1) < b.eccentricity + 0.005)
      const end = o.position(b.distance, 1)
      assert.ok(pos.every((x, j) => Math.abs(x - end[j]) < 1e-10))
    }
  }
})

test('Mercury sweeps equal areas in equal times even near perihelion', () => {
  const mercury = bodies.find((b) => b.id === 'mercury')!
  function areaRate(day: number) {
    const dt = 0.0001
    const [x, y, z] = orbitPosition(mercury, day, 1, 0)
    const [u, v, w] = orbitPosition(mercury, day + dt, 1, 0)
    return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / (2 * dt)
  }
  const average = (Math.PI * Math.sqrt(1 - mercury.eccentricity ** 2)) / mercury.period
  for (let day = 0; day < mercury.period; day += 3) {
    assert.ok(Math.abs(areaRate(day) - average) < 1e-10)
  }
})
