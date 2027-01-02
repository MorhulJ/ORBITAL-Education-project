import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dirname, relative, resolve, sep } from 'node:path'
import { readFileSync } from 'node:fs'
import * as ts from 'typescript/ast'
import { API } from 'typescript/sync'

const root = resolve('src')
const local = (file) => relative(root, file).split(sep).join('/')

// Collect all source files currently included by tsconfig.json.
function sourceFiles(api) {
  const { fileNames, errors } = api.parseConfigFile(resolve('tsconfig.json'))
  assert.deepEqual(errors, [])
  return fileNames
}

function collectPatternCalls(sourceFile, match) {
  const hits = []
  function visit(node) {
    const found = match(node)
    if (found) hits.push(found)
    node.forEachChild(visit)
  }
  visit(sourceFile)
  return hits
}

test('single persistent World, Simulation, and rAF loop invariants hold across client/src', () => {
  using api = new API()
  const files = sourceFiles(api)
  const worldNews = []
  const simNews = []
  const rafCalls = []
  const fetchCalls = []
  const storageRefs = []
  const rawHtml = []

  for (const file of files) {
    const rel = local(file)
    const text = readFileSync(file, 'utf8')
    using parsed = api.createSourceFile(file, text)
    const sf = parsed.sourceFile

    worldNews.push(
      ...collectPatternCalls(sf, (n) =>
        ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'World'
          ? rel
          : null,
      ),
    )
    simNews.push(
      ...collectPatternCalls(sf, (n) =>
        ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Simulation'
          ? rel
          : null,
      ),
    )
    rafCalls.push(
      ...collectPatternCalls(sf, (n) =>
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text === 'requestAnimationFrame'
          ? rel
          : null,
      ),
    )
    fetchCalls.push(
      ...collectPatternCalls(sf, (n) =>
        ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'fetch'
          ? rel
          : null,
      ),
    )
    storageRefs.push(
      ...collectPatternCalls(sf, (n) =>
        ts.isIdentifier(n) && (n.text === 'localStorage' || n.text === 'sessionStorage') ? rel : null,
      ),
    )
    rawHtml.push(
      ...collectPatternCalls(sf, (n) => {
        if (ts.isJsxAttribute(n) && n.name.text === 'dangerouslySetInnerHTML') return rel
        if (ts.isPropertyAccessExpression(n) && n.name.text === 'innerHTML') return rel
        return null
      }),
    )
  }

  // Exactly one World and one Simulation instance exist in the entire client.
  assert.deepEqual(worldNews, ['widgets/viewport/ui/SceneHost.tsx'])
  assert.deepEqual(simNews, ['app/providers/OrbitalRuntimeProvider.tsx'])

  // Continuous animation loop lives strictly inside World; only one-shot focus deferral exists in AppChrome.
  const unexpectedRaf = rafCalls.filter(
    (rel) => rel !== 'widgets/viewport/lib/scene/world.ts' && rel !== 'app/ui/AppChrome.tsx',
  )
  assert.deepEqual(unexpectedRaf, [], 'Unexpected requestAnimationFrame outside World')
  assert.equal(
    rafCalls.filter((rel) => rel === 'app/ui/AppChrome.tsx').length,
    1,
    'AppChrome should contain only its single focus-deferral rAF',
  )

  // Only static asset loader (and future shared/api/) may invoke fetch().
  const unexpectedFetch = fetchCalls.filter(
    (rel) => rel !== 'widgets/viewport/lib/scene/surfaces/assets.ts' && !rel.startsWith('shared/api/'),
  )
  assert.deepEqual(unexpectedFetch, [], 'Unexpected fetch() outside approved transport boundaries')

  // Scientific libraries and entity state never touch browser storage.
  const forbiddenStorage = storageRefs.filter(
    (rel) => rel.startsWith('shared/lib/') || rel.startsWith('entities/'),
  )
  assert.deepEqual(forbiddenStorage, [], 'Forbidden storage access inside science or entity layers')

  // Teacher-authored text and future AI output must never use raw HTML sinks.
  assert.deepEqual(rawHtml, [], 'Forbidden raw HTML injection sink found in client/src')
})

test('vite base path matches public/404.html SPA fallback', () => {
  const viteConfig = readFileSync(resolve('vite.config.ts'), 'utf8')
  const notFound = readFileSync(resolve('public/404.html'), 'utf8')
  const match = /base:\s*'([^']+)'/.exec(viteConfig)
  assert.ok(match, 'vite.config.ts must declare a literal base path')
  assert.ok(notFound.includes(`var base = '${match[1]}'`), '404.html base must match vite.config.ts')
})

// Target Stage 1 FSD policy rules documented in docs/S1-00.md §4.
// Keep verified here until Stage 1.1 creates the new slices and merges these rules into imports.test.mjs.
const layers = ['app', 'pages', 'widgets', 'features', 'entities', 'shared']
const sciences = ['shared/lib/physics/', 'shared/lib/astronomy/']

function stage1Allowed(from, to, internal = true) {
  if (from.startsWith('shared/api/')) {
    if (!internal) return false
    return to.startsWith('shared/api/')
  }
  const science = sciences.find((prefix) => from.startsWith(prefix))
  if (science) return internal && to.startsWith(science)
  if (from.startsWith('entities/') && !from.endsWith('/react.ts')) {
    if (!internal) return false
    const slice = from.split('/')[1]
    return (
      (to.startsWith(`entities/${slice}/`) && to !== `entities/${slice}/react.ts`) ||
      sciences.some((s) => to.startsWith(s)) ||
      to === 'shared/api/index.ts'
    )
  }
  if (!internal) return true
  const [layer, slice] = from.split('/')
  const [target, other, entry, ...rest] = to.split('/')
  const rank = layers.indexOf(layer)
  if (rank < 0 || layers.indexOf(target) < rank) return false
  if (layer === target) return layer === 'shared' || layer === 'app' || slice === other
  if (target === 'shared') {
    return /^(api\/index\.ts|lib\/(physics|astronomy)\/index\.ts|ui\/index\.tsx|config\/assetUrl\.ts|i18n\/(index\.ts|context\.tsx))$/.test(
      to.slice(7),
    )
  }
  return rest.length === 0 && (entry === 'index.ts' || /^entities\/[^/]+\/react\.ts$/.test(to))
}

test('Stage 1 target FSD policy allows planned boundaries and rejects forbidden shortcuts', () => {
  // Permitted planned Stage 1 edges
  assert.equal(stage1Allowed('entities/session/model/session.ts', 'shared/api/index.ts'), true)
  assert.equal(stage1Allowed('entities/lesson/model/lesson.ts', 'shared/lib/physics/index.ts'), true)
  assert.equal(
    stage1Allowed('pages/lesson-player/ui/LessonPlayer.tsx', 'widgets/lesson-step/index.ts'),
    true,
  )
  assert.equal(
    stage1Allowed('pages/lesson-player/ui/LessonPlayer.tsx', 'widgets/viewport/index.ts'),
    true,
  )
  assert.equal(
    stage1Allowed('pages/lesson-player/ui/LessonPlayer.tsx', 'entities/session/react.ts'),
    true,
  )
  assert.equal(stage1Allowed('pages/home/ui/HomeScreen.tsx', 'widgets/journey-map/index.ts'), true)
  assert.equal(stage1Allowed('pages/teacher/ui/TeacherDashboard.tsx', 'shared/api/index.ts'), true)
  assert.equal(
    stage1Allowed('features/auth-session/ui/ReauthModal.tsx', 'entities/session/react.ts'),
    true,
  )

  // Forbidden shortcuts
  assert.equal(stage1Allowed('shared/api/client.ts', 'react', false), false)
  assert.equal(stage1Allowed('shared/api/client.ts', 'three', false), false)
  assert.equal(stage1Allowed('shared/api/client.ts', 'shared/ui/index.tsx'), false)
  assert.equal(stage1Allowed('shared/api/client.ts', 'shared/i18n/context.tsx'), false)
  assert.equal(stage1Allowed('entities/session/model/session.ts', 'react', false), false)
  assert.equal(stage1Allowed('entities/lesson/model/goals.ts', 'react', false), false)
  assert.equal(stage1Allowed('pages/teacher/ui/TeacherDashboard.tsx', 'pages/results/index.ts'), false)
  assert.equal(
    stage1Allowed('pages/lesson-player/ui/LessonPlayer.tsx', 'widgets/viewport/lib/scene/world.ts'),
    false,
  )
  assert.equal(
    stage1Allowed('widgets/lesson-step/ui/StoryStepCard.tsx', 'widgets/viewport/index.ts'),
    false,
  )
  assert.equal(stage1Allowed('widgets/journey-map/ui/JourneyMap.tsx', 'pages/lessons/index.ts'), false)

  // Verify the planned shared/api alias resolves cleanly via native TS config parsing.
  using api = new API()
  const { options } = api.parseConfigFile(resolve('tsconfig.json'))
  assert.equal(dirname(resolve('src/app/App.tsx')), resolve('src/app'))
  assert.ok(options.paths && '@/*' in options.paths, 'tsconfig.json must keep the @/* path alias')
})
