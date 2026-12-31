import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as T from 'three'
import { bodies, AU_KM } from '../src/shared/lib/astronomy/astronomy.ts'
import { SolarScene } from '../src/widgets/viewport/lib/scene/solar.ts'
import { Simulation } from '../src/entities/simulation/model/simulation.ts'

// Exercise the real scene hierarchy without a WebGL context. The fallback
// texture path means the test needs neither an HTTP server nor a DOM.
test('Scene preserves parent-relative geometry through date and scale changes', (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Offline test')
  })
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const previous = globalThis.ImageBitmap
  if (!previous)
    Object.defineProperty(globalThis, 'ImageBitmap', { value: class {}, configurable: true })
  const world = new SolarScene()
  t.after(() => {
    world.dispose()
    if (!previous) Reflect.deleteProperty(globalThis, 'ImageBitmap')
    assert.equal(world.group.children.length, 0)
  })
  const sim = new Simulation()
  const targets = new Map(world.targets.map((target) => [target.id, target]))
  const camera = new T.PerspectiveCamera()
  camera.position.set(13, 80, 150)
  let seconds = 0
  sim.settings.trails = true
  const polar = new T.Vector3()
  for (const ephemeris of [false, true]) {
    sim.settings.ephemeris = ephemeris
    for (const days of [0, 20, 1276, -1000]) {
      sim.setDays(days)
      const dirs = new Map<string, T.Vector3>()
      for (const trueScale of [false, true]) {
        sim.settings.realistic = trueScale
        sim.selected = days === 0 ? 'halley' : 'jupiter'
        world.update(sim, (seconds += 0.1), 140, camera)
        world.group.updateMatrixWorld(true)
        const sun = targets.get('sun')!
        for (const target of world.targets) {
          const entry = bodies.find((b) => b.id === target.id)!
          const parent = targets.get(entry.parent ?? 'sun')!
          if (!entry.period) continue
          const relative = target.position.clone().sub(parent.position)
          assert.ok(relative.length() > target.radius + parent.radius, target.name)
          if (trueScale) {
            const r = ((relative.length() / sun.radius) * (bodies[0].diameter / 2)) / AU_KM
            assert.ok(Math.abs(r / entry.distance - 1) < entry.eccentricity + 0.005, target.name)
            assert.ok(dirs.get(target.id)!.angleTo(relative) < 1e-6, target.name)
          } else dirs.set(target.id, relative.clone().normalize())
          if (entry.parent && entry.id !== 'moon') {
            const satellite = world.group.getObjectByName(entry.name)!
            polar.set(1, 0, 0).transformDirection(satellite.children[0].matrixWorld)
            assert.ok(polar.dot(relative.normalize()) < -0.999999, entry.name)
          }
        }
      }
    }
  }
})
