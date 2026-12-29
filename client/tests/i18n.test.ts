import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bodies } from '../src/shared/lib/astronomy/astronomy'
import { kindNames, scenarios } from '../src/shared/lib/physics'
import {
  LOCALE_STORAGE_KEY,
  bodyDescription,
  bodyKind,
  bodyName,
  detectLocale,
  formatSpeedName,
  formatUtcDate,
  formatUtcTime,
  getDictionary,
  pluralize,
  readStoredLocale,
  resolveInitialLocale,
  sandboxKindName,
  saveLocale,
  scenarioText,
  translateError,
} from '../src/shared/i18n'

function collectLeaves(obj: unknown, prefix = ''): Map<string, unknown> {
  const map = new Map<string, unknown>()
  if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${key}` : key
      if (prefix === 'plurals') {
        // Plural form keys follow each locale's Intl.PluralRules categories (few/many in uk).
        map.set(path, value)
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        for (const [k, v] of collectLeaves(value, path)) map.set(k, v)
      } else {
        map.set(path, value)
      }
    }
  }
  return map
}

test('en and uk dictionaries have exact key parity and no empty strings', () => {
  const enLeaves = collectLeaves(getDictionary('en'))
  const ukLeaves = collectLeaves(getDictionary('uk'))

  const missingInUk = [...enLeaves.keys()].filter((k) => !ukLeaves.has(k))
  const extraInUk = [...ukLeaves.keys()].filter((k) => !enLeaves.has(k))
  assert.deepEqual(missingInUk, [], `Keys missing in uk: ${missingInUk.join(', ')}`)
  assert.deepEqual(extraInUk, [], `Extra keys in uk: ${extraInUk.join(', ')}`)

  for (const [key, enVal] of enLeaves) {
    const ukVal = ukLeaves.get(key)
    assert.equal(typeof ukVal, typeof enVal, `Type mismatch for ${key}`)
    if (typeof enVal === 'string') {
      assert.ok(enVal.trim().length > 0, `Empty en value for ${key}`)
      assert.ok((ukVal as string).trim().length > 0, `Empty uk value for ${key}`)
    }
    if (Array.isArray(enVal)) {
      assert.ok(
        Array.isArray(ukVal) && ukVal.length === enVal.length,
        `Array length mismatch for ${key}`,
      )
    }
  }
})

test('all astronomy bodies, kinds, sandbox kinds, scenarios, and tour steps are translated', () => {
  for (const b of bodies) {
    assert.ok(bodyName('en', b.id, '').length > 0, `Missing en name for ${b.id}`)
    assert.ok(bodyName('uk', b.id, '').length > 0, `Missing uk name for ${b.id}`)
    assert.notEqual(bodyName('uk', b.id, ''), b.name, `Expected Ukrainian name for ${b.id}`)
    assert.ok(bodyDescription('en', b.id, '').length > 0, `Missing en description for ${b.id}`)
    assert.ok(bodyDescription('uk', b.id, '').length > 0, `Missing uk description for ${b.id}`)
    assert.ok(bodyKind('en', b.kind).length > 0, `Missing en kind for ${b.kind}`)
    assert.ok(bodyKind('uk', b.kind).length > 0, `Missing uk kind for ${b.kind}`)
    assert.notEqual(bodyKind('uk', b.kind), b.kind, `Expected Ukrainian kind for ${b.kind}`)
  }

  for (const kind of Object.keys(kindNames)) {
    assert.ok(sandboxKindName('en', kind).length > 0, `Missing en sandbox kind ${kind}`)
    assert.ok(sandboxKindName('uk', kind).length > 0, `Missing uk sandbox kind ${kind}`)
  }

  for (const s of scenarios) {
    const en = scenarioText('en', s.id, '', '')
    const uk = scenarioText('uk', s.id, '', '')
    assert.ok(en.name && en.description, `Missing en scenario ${s.id}`)
    assert.ok(uk.name && uk.description, `Missing uk scenario ${s.id}`)
    assert.notEqual(uk.name, en.name, `Expected Ukrainian scenario name for ${s.id}`)
  }

  assert.equal(getDictionary('en').tour.length, 14)
  assert.equal(getDictionary('uk').tour.length, 14)
})

test('pluralization follows English and Ukrainian Intl.PluralRules accurately', () => {
  const en = getDictionary('en').plurals.body
  const uk = getDictionary('uk').plurals.body

  assert.equal(pluralize('en', 0, en), 'bodies')
  assert.equal(pluralize('en', 1, en), 'body')
  assert.equal(pluralize('en', 2, en), 'bodies')
  assert.equal(pluralize('en', 5, en), 'bodies')

  assert.equal(pluralize('uk', 0, uk), 'тіл')
  assert.equal(pluralize('uk', 1, uk), 'тіло')
  assert.equal(pluralize('uk', 2, uk), 'тіла')
  assert.equal(pluralize('uk', 4, uk), 'тіла')
  assert.equal(pluralize('uk', 5, uk), 'тіл')
  assert.equal(pluralize('uk', 11, uk), 'тіл')
  assert.equal(pluralize('uk', 21, uk), 'тіло')
  assert.equal(pluralize('uk', 22, uk), 'тіла')
  assert.equal(pluralize('uk', 25, uk), 'тіл')
})

test('UTC date and time formatting preserves UTC day across locales', () => {
  const solstice = Date.UTC(2026, 5, 21, 0, 5, 9)
  const enDate = formatUtcDate('en', solstice)
  const ukDate = formatUtcDate('uk', solstice)
  assert.ok(enDate.includes('21') && enDate.includes('2026'), `Unexpected en date: ${enDate}`)
  assert.ok(ukDate.includes('21') && ukDate.includes('2026'), `Unexpected uk date: ${ukDate}`)
  assert.equal(formatUtcTime(solstice), '00:05:09')

  // Edge near midnight must stay on Jan 1, 2026 UTC
  const edge = Date.UTC(2026, 0, 1, 0, 0, 0)
  assert.ok(formatUtcDate('en', edge).includes('2026'))
  assert.ok(formatUtcDate('uk', edge).includes('2026'))

  assert.equal(formatSpeedName('en', 86400), '1 d/s')
  assert.equal(formatSpeedName('uk', 86400), '1 д/с')
  assert.ok(formatSpeedName('en', 10000).endsWith('×'))
  assert.ok(formatSpeedName('uk', 10000).endsWith('×'))
})

test('browser detection and persistent preference precedence work cleanly', () => {
  assert.equal(detectLocale(['uk-UA', 'en-US']), 'uk')
  assert.equal(detectLocale(['uk']), 'uk')
  assert.equal(detectLocale(['en-GB']), 'en')
  assert.equal(detectLocale(['de-DE', 'fr']), 'en')
  assert.equal(detectLocale([]), 'en')

  const data = new Map<string, string>()
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v)
    },
  }

  assert.equal(readStoredLocale(storage), null)
  assert.equal(resolveInitialLocale({ storage, languages: ['uk-UA'] }), 'uk')

  saveLocale('en', storage)
  assert.equal(data.get(LOCALE_STORAGE_KEY), 'en')
  assert.equal(resolveInitialLocale({ storage, languages: ['uk-UA'] }), 'en')

  data.set(LOCALE_STORAGE_KEY, 'invalid')
  assert.equal(readStoredLocale(storage), null)
  assert.equal(resolveInitialLocale({ storage, languages: ['uk-UA'] }), 'uk')
})

test('translateError localizes exact and parameterized physics/validation errors', () => {
  assert.equal(
    translateError('uk', 'This sandbox is full. Remove a body first.'),
    getDictionary('uk').errors.sandboxFull,
  )
  assert.equal(
    translateError('en', 'This sandbox is full. Remove a body first.'),
    getDictionary('en').errors.sandboxFull,
  )
  const ranged = translateError('uk', 'Enter mass values from 0.00001 to 5000.')
  assert.ok(
    ranged.includes('0.00001') &&
      ranged.includes('5000') &&
      ranged !== 'Enter mass values from 0.00001 to 5000.',
  )
  const nameLen = translateError('uk', 'Enter a system name of 1–48 characters.')
  assert.ok(nameLen.includes('1–48'))
  assert.equal(translateError('uk', 'Custom unexpected error'), 'Custom unexpected error')
})
