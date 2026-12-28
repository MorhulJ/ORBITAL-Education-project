import assert from 'node:assert/strict'
import { test } from 'node:test'
import { relative, resolve, sep } from 'node:path'
import ts from 'typescript'

const root = resolve('src')
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile)
const { options, fileNames } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd())
const local = (file) => relative(root, file).split(sep).join('/')

function dependencies(file) {
  const imports = []
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) imports.push(node.moduleSpecifier.text)
    } else if (ts.isImportTypeNode(node)) {
      imports.push(node.argument.literal.text)
    } else if (ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(file) === 'require')) {
      const [arg] = node.arguments
      assert.ok(arg && ts.isStringLiteralLike(arg), 'Unresolved dynamic dependency in ' + file.fileName)
      imports.push(arg.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return imports
}

function allowed(from, to) {
  const area = from.split('/')[0]
  const target = to.split('/')[0]
  if (area === 'physics' || area === 'data') return target === area
  if (['scene', 'controls', 'state'].includes(area)) {
    if (area === 'state') return ['state', 'physics', 'data'].includes(target)
    return ['scene', 'controls', 'state', 'physics', 'data', 'assetUrl.ts'].includes(target)
      || to === 'three' || to.startsWith('three/')
  }
  return true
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
  const graph = new Map()
  const queue = new Set(fileNames)
  for (const file of queue) {
    const from = local(file)
    const source = ts.createSourceFile(file, ts.sys.readFile(file), ts.ScriptTarget.Latest, true)
    const edges = []
    for (const name of dependencies(source)) {
      const match = ts.resolveModuleName(name, file, options, ts.sys).resolvedModule
      const internal = match && !match.isExternalLibraryImport
      const to = internal ? local(match.resolvedFileName) : name
      assert.ok(allowed(from, to), from + ' cannot import ' + to)
      if (internal) {
        queue.add(match.resolvedFileName)
        edges.push(to)
      }
    }
    graph.set(from, edges)
  }
  assert.ok(graph.has('physics/integrator.ts') && graph.has('scene/world.ts'))
  checkCycles(graph)
})

test('policy rejects UI and graphics in physics, lessons in the scene and indirect cycles', () => {
  for (const target of ['react', 'three', 'scene/lab.ts', 'components/Editor.tsx']) {
    assert.equal(allowed('physics/model.ts', target), false)
  }
  assert.equal(allowed('scene/world.ts', 'features/lessons/index.ts'), false)
  assert.throws(() => checkCycles(new Map([['a', ['b']], ['b', ['c']], ['c', ['a']]])), /cycle/)
  const sample = ts.createSourceFile('x.ts',
    "export * from './barrel'; type V = import('three').Vector3; void import('react')",
    ts.ScriptTarget.Latest, true)
  assert.deepEqual(dependencies(sample), ['./barrel', 'three', 'react'])
})
