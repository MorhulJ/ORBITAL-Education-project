import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readLibrary, updateLibrary, systemsKey } from '../src/pages/sandbox/model/savedSystems'
import { Sandbox } from '../src/shared/lib/physics'
import { formatScientific, formatReading, getDictionary } from '../src/shared/i18n'

function device(initial: string | null) {
  let data = initial
  return {
    getItem(key: string) {
      assert.equal(key, systemsKey)
      return data
    },
    setItem(key: string, value: string) {
      assert.equal(key, systemsKey)
      data = value
    },
  }
}
const sample = new Sandbox().snapshot('original')
const old = JSON.stringify(sample, (key, value: unknown) => (key === 'kind' ? undefined : value))
const broken =
  ' {"bad":9007199254740993,"nested":' + JSON.stringify(['],', '"', '\\', { data: [1, 2] }]) + '} '

test('v1 without kind is restorable and untouched by reads', () => {
  const store = device('[' + old + ']')
  const sandbox = new Sandbox()
  const record = readLibrary(store).entries[0].system
  assert.ok(record)
  sandbox.restore(record)
  assert.equal(JSON.stringify(sandbox.snapshot(record.name)), old)
  assert.equal(store.getItem(systemsKey), '[' + old + ']')
})

test('a bad record never hides good experiments or blocks saving', () => {
  const store = device('[' + broken + ',' + old + ',null]')
  const saved = readLibrary(store)
  assert.deepEqual(
    saved.entries.map((r) => r.system?.name),
    [undefined, 'original', undefined],
  )
  const updated = updateLibrary(store, saved, { save: { ...sample, name: 'other' } })
  assert.equal(updated.entries[1].raw, broken)
  assert.equal(updated.entries[2].raw, old)
  const cleaned = updateLibrary(store, updated, { remove: 1 })
  assert.deepEqual(
    cleaned.entries.map((e) => e.system?.name),
    ['other', 'original', undefined],
  )
  const lab = new Sandbox()
  lab.restore(cleaned.entries[1].system)
  assert.equal(lab.scenarioName, 'original')
})

test('saving and replacing in a valid collection preserves unrelated records', () => {
  const store = device(null)
  const first = updateLibrary(store, readLibrary(store), { save: sample })
  const second = updateLibrary(store, first, { save: { ...sample, name: 'second' } })
  const third = updateLibrary(store, second, { save: sample })
  assert.deepEqual(
    third.entries.map((e) => e.system?.name),
    ['original', 'second'],
  )
  assert.throws(() => updateLibrary(store, third, { reset: true }))
})

test('non-array and malformed documents need explicit reset and retain raw input', () => {
  for (const source of ['', '{', 'null', '{"version":1}', '[1,]']) {
    const store = device(source),
      state = readLibrary(store)
    assert.equal(state.malformed, true)
    assert.equal(state.source, source)
    assert.throws(() => updateLibrary(store, state, { save: sample }))
    assert.throws(() => updateLibrary(store, state, { remove: 0 }))
    assert.equal(store.getItem(systemsKey), source)
    const empty = updateLibrary(store, state, { reset: true })
    assert.equal(updateLibrary(store, empty, { save: sample }).entries[0].system?.name, sample.name)
  }
})

test('a duplicate or damaged name cannot cause a bulk deletion', () => {
  const bad = '{"name":"original","version":2}'
  const store = device('[' + old + ',' + bad + ',' + old + ']')
  const replaced = updateLibrary(store, readLibrary(store), { save: sample })
  const remaining = updateLibrary(store, replaced, { remove: 0 })
  assert.deepEqual(
    remaining.entries.map((e) => e.raw),
    [bad, old],
  )
})

test('stale, invalid and failed writes preserve the last stored collection', () => {
  const store = device('[' + broken + ']')
  const stale = readLibrary(store)
  const state = updateLibrary(store, stale, { save: sample })
  const raw = store.getItem(systemsKey)
  assert.throws(() => updateLibrary(store, stale, { remove: 0 }), /Reopen/)
  assert.throws(() => updateLibrary(store, state, { save: { ...sample, bodies: [] } }))
  assert.throws(() => updateLibrary(store, state, { remove: -1 }))
  assert.throws(
    () =>
      updateLibrary(
        {
          ...store,
          setItem() {
            throw new Error('quota')
          },
        },
        state,
        { save: sample },
      ),
    /quota/,
  )
  assert.equal(store.getItem(systemsKey), raw)
})

test('scientific mantissas and exponents preserve significant digits in both locales', () => {
  for (const locale of ['uk', 'en'] as const) {
    const decimal = locale === 'uk' ? ',' : '.'
    const units = getDictionary(locale).units
    assert.equal(formatScientific(locale, 0), '0')
    assert.equal(formatScientific(locale, -1.234e-12), '-1' + decimal + '234 × 10⁻¹²')
    assert.equal(formatScientific(locale, 1e109), '1' + decimal + '000 × 10¹⁰⁹')
    assert.equal(formatScientific(locale, 9.99999e7), '1' + decimal + '000 × 10⁸')
    assert.equal(formatReading(locale, 0.125), '0' + decimal + '125')
    assert.equal(
      formatScientific(locale, 6.498e33) + ' ' + units.j,
      locale === 'uk' ? '6,498 × 10³³ Дж' : '6.498 × 10³³ J',
    )
    assert.deepEqual(
      [units.kgms, units.kgm2s],
      locale === 'uk' ? ['кг·м/с', 'кг·м²/с'] : ['kg·m/s', 'kg·m²/s'],
    )
  }
})
