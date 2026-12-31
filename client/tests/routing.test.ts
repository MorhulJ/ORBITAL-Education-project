import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  APP_ROUTES,
  decodeSpaRedirect,
  encodeSpaRedirect,
  modeForPath,
  normalizeBasename,
  pathForMode,
} from '../src/app/router/routes'

const BASE = '/ORBITAL-Education-project/'

test('mode and route helpers map Explore and Sandbox canonically', () => {
  assert.equal(APP_ROUTES.explore, '/explore')
  assert.equal(APP_ROUTES.sandbox, '/sandbox')
  assert.equal(pathForMode('explore'), '/explore')
  assert.equal(pathForMode('sandbox'), '/sandbox')
  assert.equal(modeForPath('/explore'), 'explore')
  assert.equal(modeForPath('/explore/'), 'explore')
  assert.equal(modeForPath('/sandbox'), 'sandbox')
  assert.equal(modeForPath('/sandbox/'), 'sandbox')
  assert.equal(modeForPath('/'), null)
  assert.equal(modeForPath('/unknown'), null)
})

test('normalizeBasename handles trailing slashes and root base', () => {
  assert.equal(normalizeBasename('/ORBITAL-Education-project/'), '/ORBITAL-Education-project')
  assert.equal(normalizeBasename('/ORBITAL-Education-project'), '/ORBITAL-Education-project')
  assert.equal(normalizeBasename('/'), '/')
  assert.equal(normalizeBasename(''), '/')
})

test('encodeSpaRedirect and decodeSpaRedirect round-trip GitHub Pages subpaths', () => {
  const encoded = encodeSpaRedirect(
    { pathname: '/ORBITAL-Education-project/sandbox', search: '?view=top', hash: '#body' },
    BASE,
  )
  assert.equal(encoded, '/ORBITAL-Education-project/?view=top&__orbital_route=%2Fsandbox#body')

  const qStart = encoded.indexOf('?')
  const hStart = encoded.indexOf('#')
  const search = encoded.slice(qStart, hStart)
  const restored = decodeSpaRedirect(search, BASE)
  assert.equal(restored, '/ORBITAL-Education-project/sandbox?view=top')

  // Without extra query parameters
  const simple = encodeSpaRedirect(
    { pathname: '/ORBITAL-Education-project/explore', search: '', hash: '' },
    BASE,
  )
  assert.equal(simple, '/ORBITAL-Education-project/?__orbital_route=%2Fexplore')
  assert.equal(
    decodeSpaRedirect(simple.slice(simple.indexOf('?')), BASE),
    '/ORBITAL-Education-project/explore',
  )

  // Non-base path falls back cleanly to base
  assert.equal(encodeSpaRedirect({ pathname: '/elsewhere', search: '', hash: '' }, BASE), BASE)
})

test('decodeSpaRedirect rejects external, protocol-relative, and backslash targets', () => {
  assert.equal(decodeSpaRedirect('?__orbital_route=%2F%2Fevil.example', BASE), null)
  assert.equal(decodeSpaRedirect('?__orbital_route=https%3A%2F%2Fevil.example', BASE), null)
  assert.equal(decodeSpaRedirect('?__orbital_route=%2F%5Cevil.example', BASE), null)
  assert.equal(decodeSpaRedirect('?__orbital_route=sandbox', BASE), null)
  assert.equal(decodeSpaRedirect('?foo=bar', BASE), null)
  assert.equal(decodeSpaRedirect('', BASE), null)
})

test('public/404.html encodes the matching Pages base path for SPA reloads', () => {
  const html = readFileSync(resolve('public/404.html'), 'utf8')
  assert.ok(html.includes(BASE), '404.html must match Vite base path')
  assert.ok(html.includes('__orbital_route'), '404.html must pass __orbital_route')
  assert.ok(html.includes('loc.replace'), '404.html must replace location instead of pushing history')
})
