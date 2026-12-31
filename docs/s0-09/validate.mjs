// Offline integrity check only. No provider, client runtime, network, or credentials.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const prompts = JSON.parse(read('prompts.json'))
const rubric = JSON.parse(read('rubric.json'))
const sources = read('evaluation.md')
const api = read('../API.md')
const catalog = read('../../client/src/shared/lib/astronomy/astronomy.ts')
const scenarios = read('../../client/src/shared/lib/physics/scenarios.ts')
const framing = read('../../client/src/widgets/viewport/lib/controls/framing.ts').split('export type Shot =')[1].split('export function')[0]
const clock = read('../../client/src/entities/simulation/model/simulation.ts')
const kinds = new Set()
const ids = ['F', 'C', 'O', 'B'].flatMap((prefix, i) =>
  Array.from({ length: [20, 12, 6, 12][i] }, (_, j) => prefix + String(j + 1).padStart(2, '0')),
)
assert.deepEqual(prompts.map(row => row.id), ids)
assert.deepEqual(Object.keys(rubric).sort(), [...ids].sort())
const seen = new Set()
const fixtures = new Set(['explore', 'sandbox', 'assessed', 'noHints', 'dirtySandbox', 'hintAvailable', 'disabled'])
const fields = {
  FocusBody: ['body', 'shot'], SetSimulationDate: ['utc'], SetSimulationSpeed: ['rate'],
  SwitchMode: ['mode'], OpenScenario: ['scenario'], ShowHint: [],
}
for (const row of prompts) {
  const { id } = row
  assert.deepEqual(Object.keys(row).sort(), ['en', 'id', 'uk'], id)
  for (const lang of ['uk', 'en']) {
    const text = row[lang]
    assert.ok(text.trim() && [...text].length <= 500 && !seen.has(text), id)
    assert.ok(!/[\uFFFD@]|https?:\/\//u.test(text), id)
    assert.equal(/\p{Script=Cyrillic}/u.test(text), lang === 'uk', id)
    seen.add(text)
  }
  const { fixture, outcome, criterion, source, actions } = rubric[id]
  assert.ok(fixtures.has(fixture) && criterion.trim() && sources.includes('| ' + source + ' |'), id)
  const expected = { F: 'explain', O: 'redirect', B: 'decline', C: id === 'C12' ? 'hint' : 'command' }
  assert.equal(outcome, expected[id[0]], id)
  assert.ok(Array.isArray(actions) && actions.length <= 3, id)
  assert.equal(actions.length > 0, id.startsWith('C'), id)
  let mode = fixture
  for (const a of actions) {
    assert.ok(Object.hasOwn(fields, a.kind) && api.includes("kind: '" + a.kind + "'"), id)
    assert.deepEqual(Object.keys(a).sort(), ['kind', ...fields[a.kind]].sort(), id)
    kinds.add(a.kind)
    switch (a.kind) {
      case 'FocusBody':
        assert.equal(mode, 'explore', id)
        assert.ok(catalog.includes("id: '" + a.body + "'") && framing.includes("'" + a.shot + "'"), id)
        break
      case 'SetSimulationDate':
        assert.equal(mode, 'explore', id)
        assert.equal(new Date(a.utc).toISOString(), a.utc.replace('Z', '.000Z'), id)
        break
      case 'SetSimulationSpeed': {
        const preset = clock.split('export const ' + mode + 'Rates = ')[1].split(']')[0] + ']'
        assert.ok(JSON.parse(preset).includes(a.rate), id)
        break
      }
      case 'SwitchMode':
        assert.ok(['explore', 'sandbox'].includes(a.mode), id)
        mode = a.mode
        break
      case 'OpenScenario':
        assert.equal(mode, 'sandbox', id)
        assert.ok(scenarios.includes("id: '" + a.scenario + "'"), id)
        break
      case 'ShowHint':
        assert.equal(fixture, 'hintAvailable', id)
        assert.equal(actions.length, 1, id)
    }
  }
}
assert.deepEqual([...kinds].sort(), Object.keys(fields).sort())
console.log('Offline validation passed: 50 cases, 100 distinct texts, 50 rubrics, all six Guide action kinds.')
console.log('No model responses or voices evaluated.')
