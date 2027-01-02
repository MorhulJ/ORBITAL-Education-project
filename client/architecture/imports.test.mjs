import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dirname, relative, resolve, sep } from 'node:path'
import { readFileSync } from 'node:fs'
import * as ts from 'typescript/ast'
import { API } from 'typescript/sync'

const root = resolve('src')
const local = (file) => relative(root, file).split(sep).join('/')

function dependencies(file) {
  const imports = []
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) imports.push(node.moduleSpecifier.text)
    } else if (ts.isImportTypeNode(node)) {
      imports.push(node.argument.literal.text)
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      const [arg] = node.arguments
      assert.ok(
        arg && ts.isStringLiteralLikeNode(arg),
        'Unresolved dynamic dependency in ' + file.fileName,
      )
      imports.push(arg.text)
    }
    if (ts.isExternalModuleReference(node)) imports.push(node.expression.text)
    node.forEachChild(visit)
  }
  visit(file)
  return imports
}

const layers = ['app', 'pages', 'widgets', 'features', 'entities', 'shared']
const sciences = ['shared/lib/physics/', 'shared/lib/astronomy/']
const renderer = 'widgets/viewport/lib/'
const state = 'entities/simulation/'
function allowed(from, to, internal = true) {
  if (from.startsWith('shared/api/')) {
    return internal && to.startsWith('shared/api/')
  }
  const science = sciences.find((prefix) => from.startsWith(prefix))
  if (science) return internal && to.startsWith(science)
  if (from.startsWith('entities/') && !from.endsWith('/react.ts')) {
    const slice = from.split('/')[1]
    if (
      !internal ||
      !(
        (to.startsWith(`entities/${slice}/`) && to !== `entities/${slice}/react.ts`) ||
        sciences.some((s) => to.startsWith(s)) ||
        (slice !== 'simulation' && to === 'shared/api/index.ts')
      )
    )
      return false
  }
  if (from.startsWith(renderer)) {
    if (!internal) return to === 'three' || to.startsWith('three/')
    if (!(
      to.startsWith(renderer) ||
      to === state + 'index.ts' ||
      to === 'shared/config/assetUrl.ts' ||
      sciences.some((s) => to.startsWith(s))
    ))
      return false
  }
  if (!internal) return true
  const [layer, slice] = from.split('/')
  const [target, other, entry, ...rest] = to.split('/')
  const rank = layers.indexOf(layer)
  if (rank < 0 || layers.indexOf(target) < rank) return false
  if (layer === target) return layer === 'shared' || layer === 'app' || slice === other
  if (target === 'shared')
    return /^(api\/index\.ts|lib\/(physics|astronomy)\/index\.ts|ui\/index\.tsx|config\/assetUrl\.ts|i18n\/(index\.ts|context\.tsx))$/.test(
      to.slice(7),
    )
  return rest.length === 0 && (entry === 'index.ts' || /^entities\/[^/]+\/react\.ts$/.test(to))
}

function resolveEdge(resolver, file, name) {
  const from = local(file)
  const match = resolver.resolveModuleName(name, dirname(file)).resolvedModule
  const asset = name.endsWith('.css') && name.startsWith('.')
  const internal = asset || Boolean(match && !match.isExternalLibraryImport)
  if (!internal)
    assert.ok(
      !name.startsWith('.') && !name.startsWith('@/') && !name.startsWith('/'),
      'Unresolved local import ' + name + ' from ' + from,
    )
  const resolved = asset ? resolve(dirname(file), name) : match?.resolvedFileName
  const to = internal ? local(resolved) : name
  assert.ok(allowed(from, to, internal), from + ' cannot import ' + to)
  if (internal && from.split('/')[0] !== to.split('/')[0])
    assert.ok(name.startsWith('@/'), 'Use the public alias for ' + name + ' in ' + from)
  return internal && !asset ? resolved : undefined
}

function checkCycles(graph) {
  const done = new Set()
  const path = new Set()
  function visit(file) {
    if (done.has(file)) return
    assert.ok(!path.has(file), 'Import cycle: ' + [...path, file].join(' -> '))
    path.add(file)
    for (const target of graph.get(file) ?? []) visit(target)
    path.delete(file)
    done.add(file)
  }
  for (const file of graph.keys()) visit(file)
}

test('simulation imports obey the module boundaries and source graph is acyclic', () => {
  using api = new API()
  const { options, fileNames, errors } = api.parseConfigFile(resolve('tsconfig.json'))
  assert.deepEqual(errors, [])
  using resolver = api.createModuleResolver(options)
  const graph = new Map()
  const queue = new Set(fileNames)
  for (const file of queue) {
    const from = local(file)
    using source = api.createSourceFile(file, readFileSync(file, 'utf8'))
    const edges = []
    for (const name of dependencies(source.sourceFile)) {
      const resolved = resolveEdge(resolver, file, name)
      if (resolved) {
        queue.add(resolved)
        edges.push(local(resolved))
      }
    }
    graph.set(from, edges)
  }
  assert.ok(
    graph.has('shared/lib/physics/integrator.ts') && graph.has('widgets/viewport/lib/scene/world.ts'),
  )
  checkCycles(graph)
})

test('policy rejects UI and graphics in physics, lessons in the scene and indirect cycles', () => {
  for (const target of [
    'react',
    'three',
    'widgets/viewport/lib/scene/lab.ts',
    'pages/sandbox/ui/Editor.tsx',
  ]) {
    assert.equal(allowed('shared/lib/physics/model.ts', target), false)
  }
  assert.equal(allowed('widgets/viewport/lib/scene/world.ts', 'features/lessons/index.ts'), false)
  assert.throws(
    () =>
      checkCycles(
        new Map([
          ['a', ['b']],
          ['b', ['c']],
          ['c', ['a']],
        ]),
      ),
    /cycle/,
  )
  using api = new API()
  using sample = api.createSourceFile(
    'x.ts',
    "export * from './barrel'; type V = import('three').Vector3; void import('react')",
  )
  assert.deepEqual(dependencies(sample.sourceFile), ['./barrel', 'three', 'react'])
})

test('the native parser and resolver reject forbidden static, type-only, dynamic and re-export edges', () => {
  using api = new API()
  using resolver = api.createModuleResolver(api.parseConfigFile(resolve('tsconfig.json')).options)
  for (const [from, code] of [
    ['entities/simulation/react.ts', "import {Library} from '@/widgets/catalog'"],
    ['pages/explore/ui/ExploreScreen.tsx', "export * from '@/pages/sandbox'"],
    [
      'pages/explore/ui/ExploreScreen.tsx',
      "import type { World } from '@/widgets/viewport/lib/scene/world'",
    ],
    ['widgets/catalog/ui/Library.tsx', "void import('@/widgets/viewport')"],
    ['shared/lib/physics/model.ts', "type Bad = import('three').Vector3"],
    ['shared/lib/astronomy/orbits.ts', "import 'react'"],
    ['shared/lib/physics/model.ts', "export * from '@/shared/lib/astronomy'"],
    ['entities/simulation/model/simulation.ts', "import 'three'"],
    ['widgets/viewport/lib/scene/world.ts', "require('@/shared/i18n')"],
    ['widgets/viewport/lib/scene/world.ts', "import * as React from 'react'"],
    ['pages/sandbox/ui/Editor.tsx', "export * from '../../../app/router/routes'"],
    ['shared/api/authClient.ts', "import 'react'"],
    ['shared/api/authClient.ts', "import '@/shared/ui'"],
    ['entities/session/model/session.ts', "import 'react'"],
    ['pages/auth/ui/LoginPage.tsx', "export * from '@/pages/home'"],
  ]) {
    using src = api.createSourceFile(from, code)
    const names = dependencies(src.sourceFile)
    assert.equal(names.length, 1, code)
    assert.throws(() => resolveEdge(resolver, resolve(root, from), names[0]), /cannot import/, code)
  }
  using unknown = api.createSourceFile('unknown.ts', 'import(target)')
  assert.throws(() => dependencies(unknown.sourceFile), /Unresolved dynamic/)
})
