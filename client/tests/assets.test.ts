import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { bodies } from '../src/shared/lib/astronomy/astronomy.ts'
import { createSurface } from '../src/widgets/viewport/lib/scene/surfaces.ts'
import { mapPath, PlanetTextures } from '../src/widgets/viewport/lib/scene/surfaces/assets.ts'
import { SurfaceMaps } from '../src/widgets/viewport/lib/scene/surfaces/textures.ts'

const size = (file: string) => statSync('public/' + file).size

test('Complete economy budget includes both formats, ancillary layers, icons and decoder', (t) => {
  const files = ['orbital.svg', 'textures/credits.txt']
  for (const dir of ['economy', 'basis'])
    for (const name of readdirSync('public/' + dir)) files.push(dir + '/' + name)
  for (const dir of ['textures', 'minor'])
    for (const name of readdirSync('public/' + dir))
      if (bodies.some((body) => body.id + '.png' === name)) files.push(dir + '/' + name)
  const bytes = files.reduce((total, file) => total + size(file), 0)
  t.diagnostic(bytes + ' bytes, decimal limit 15000000')
  assert.ok(bytes <= 15_000_000)
  for (const path of [
    'basis/basis_transcoder.js',
    'basis/basis_transcoder.wasm',
    'basis/LICENSE.txt',
    'economy/sky.jpg',
    'economy/sky-low.jpg',
  ])
    assert.ok(size(path) > 0)
  for (const name of ['clouds', 'night', 'terrain', 'lunar', 'mola', 'rings'])
    assert.ok(size(mapPath(name, 1024)) > 0)
})

test('Every catalogue body has a 1K sRGB BasisLZ KTX2 with full mip chain and JPEG fallback', () => {
  for (const { id } of bodies) {
    const map = readFileSync('public/economy/' + id + '.ktx2')
    assert.equal(map.subarray(0, 12).toString('hex'), 'ab4b5458203230bb0d0a1a0a', id)
    assert.deepEqual(
      [12, 20, 24, 40, 44].map((offset) => map.readUInt32LE(offset)),
      [0, 1024, 512, 11, 1],
      id,
    )
    const dataFormat = map.readUInt32LE(48)
    assert.equal(map[dataFormat + 14], 2, id)
    for (let mip = 0; mip < 11; mip++) {
      const offset = map.readBigUInt64LE(80 + 24 * mip)
      const length = map.readBigUInt64LE(88 + 24 * mip)
      assert.ok(length > 0 && offset + length <= map.length, id)
    }
    const jpg = readFileSync('public/' + mapPath(id, 1024))
    assert.equal(jpg.readUInt16BE(0), 0xffd8, id)
  }
})

test('Releasing unused Explore materials on direct sandbox entry issues no texture requests', (t) => {
  const assets = new PlanetTextures()
  const load = t.mock.method(assets, 'overview', async () => undefined)
  const surface = createSurface('earth', assets)
  t.after(() => surface.dispose())
  surface.releaseDetail?.()
  assert.equal(load.mock.callCount(), 0)
})

test('Overview and Low never request detail. Moving away aborts a pending High request', (t) => {
  const assets = new PlanetTextures()
  const base = t.mock.method(assets, 'overview', async () => undefined)
  const maps = new SurfaceMaps(assets)
  t.after(() => maps.dispose())
  const requests: { path: string; signal: AbortSignal }[] = []
  t.mock.method(globalThis, 'fetch', (path: string, init: RequestInit) => {
    const signal = init.signal!
    requests.push({ path, signal })
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  })
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap')
  Object.defineProperty(globalThis, 'createImageBitmap', {
    configurable: true,
    value: () => assert.fail('Aborted before decode'),
  })
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'createImageBitmap', prior)
    else Reflect.deleteProperty(globalThis, 'createImageBitmap')
  })
  maps.uniform('earth')
  maps.uniform('clouds')
  maps.update('Ultra', false)
  maps.update('Low', true)
  assert.equal(base.mock.callCount(), 2)
  assert.equal(requests.length, 0)
  maps.update('High', true)
  maps.update('High', true)
  assert.deepEqual(
    requests.map((r) => r.path),
    ['/textures/high/earth.jpg'],
  )
  assert.equal(requests[0].signal.aborted, false)
  maps.update('High', false)
  assert.equal(requests[0].signal.aborted, true)
  maps.update('Ultra', true)
  assert.equal(requests[1].path, '/textures/detail/earth.jpg')
  maps.update('Medium', true)
  assert.equal(requests[1].signal.aborted, true)
  assert.equal(requests[2].path, '/textures/earth.jpg')
})
