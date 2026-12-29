import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { inspectReport } from './inspect.mjs'

const run = {
  tool: {
    driver: { name: 'InspectCode', rules: [{ id: 'test', defaultConfiguration: { level: 'error' } }] },
  },
  invocations: [{ executionSuccessful: true }],
  results: [],
}
const sarif = (...runs) => ({ version: '2.1.0', runs })
test('InspectCode gate handles all runs, explicit, rule and default severity', () => {
  const results = [
    { ruleId: 'test', level: 'note' },
    { ruleIndex: 0 },
    { ruleId: 'fallback' },
    { ruleId: 'other', level: 'warning' },
  ]
  const report = inspectReport(sarif(run, { ...run, results }))
  assert.deepEqual(report.counts, { note: 1, error: 1, warning: 2, none: 0 })
  assert.equal(report.blocking.length, 3)
  assert.equal(inspectReport(sarif(run)).blocking.length, 0)
})
test('Missing, incomplete and unknown reports fail closed', () => {
  for (const data of [
    {},
    sarif(),
    sarif({}),
    sarif({ ...run, results: undefined }),
    sarif({ ...run, invocations: [{ executionSuccessful: false }] }),
    sarif({ ...run, results: [{ ruleId: 'bad', level: 'invalid' }] }),
  ])
    assert.throws(() => inspectReport(data))
})
test('A fresh SDK project inherits all four blocking analyzer families', () => {
  mkdirSync('.test-output', { recursive: true })
  using dir = mkdtempDisposableSync('.test-output/quality-')
  writeFileSync(dir.path + '/Probe.csproj', '<Project Sdk="Microsoft.NET.Sdk" />')
  writeFileSync(
    dir.path + '/Sample.cs',
    `namespace Probe;

public static class Sample
{
    public static bool IsValid(bool ok) => ok == true;
    public static string Display(int number) => number.ToString();
    public static int Check(int value, int unused)
    {
        if (value > 1 && value > 1)
            return value;
        return 0;
    }
    public static Task Pause(CancellationToken token) => Task.Delay(25);
}`,
  )
  const result = spawnSync('dotnet', ['build', 'Probe.csproj', '-c', 'Release', '--nologo'], {
    cwd: dir.path,
    encoding: 'utf8',
    env: { ...process.env, DOTNET_CLI_UI_LANGUAGE: 'en-US' },
  })
  assert.equal(result.status, 1, result.stderr)
  for (const id of ['CA2016', 'S1764', 'MA0011', 'RCS1033'])
    assert.ok(result.stdout.includes('error ' + id + ':'), id + ' missing\n' + result.stdout)
})
