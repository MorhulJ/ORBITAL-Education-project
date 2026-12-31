import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'

// Only disposable inputs. A missing tool or a generic non-zero exit is not evidence.
test('mandatory checks reject an unhandled promise, DOM in science and unformatted code', () => {
  using dir = mkdtempDisposableSync('orbital-quality-')
  const file = dir.path + '/bad.ts'
  writeFileSync(file, 'export const element=document.body;Promise.resolve(42)\n')
  writeFileSync(
    dir.path + '/tsconfig.json',
    JSON.stringify({ extends: '../tsconfig.science.json', include: ['bad.ts'] }),
  )
  function rejects(tool, args, pattern) {
    const result = spawnSync(process.execPath, ['node_modules/' + tool, ...args], { encoding: 'utf8' })
    assert.ok(result.status !== null && result.status > 0, String(result.error ?? result.stderr))
    assert.match(result.stdout + result.stderr, pattern)
  }
  rejects('typescript/bin/tsc', ['-p', dir.path], /TS(?:2584|2304).*document/)
  rejects('oxlint/bin/oxlint', ['--type-aware', '--deny-warnings', file], /no-floating-promises/)
  rejects('prettier/bin/prettier.cjs', ['--check', file], /bad\.ts/)
})
