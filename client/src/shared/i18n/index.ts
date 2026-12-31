import { en } from './en'
import { uk } from './uk'
import type { Dictionary, Locale, PluralForms } from './types'

export type { Dictionary, Locale, PluralForms } from './types'

export const LOCALE_STORAGE_KEY = 'orbital.locale'

const dictionaries: Record<Locale, Dictionary> = { en, uk }
const intlTags: Record<Locale, string> = { en: 'en-US', uk: 'uk-UA' }
const dateTags: Record<Locale, string> = { en: 'en-GB', uk: 'uk-UA' }

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale]
}

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'uk'
}

export function detectLocale(languages?: readonly string[]): Locale {
  const list =
    languages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : [])
  for (const tag of list) {
    if (typeof tag === 'string' && tag.toLowerCase().startsWith('uk')) return 'uk'
  }
  return 'en'
}

export function readStoredLocale(storage?: Pick<Storage, 'getItem'>): Locale | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
    const raw = store?.getItem(LOCALE_STORAGE_KEY)
    return isLocale(raw) ? raw : null
  } catch {
    return null
  }
}

export function saveLocale(locale: Locale, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
    store?.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Ignore storage errors (private browsing, quota, etc.).
  }
}

export function resolveInitialLocale(opts?: {
  storage?: Pick<Storage, 'getItem'>
  languages?: readonly string[]
}): Locale {
  return readStoredLocale(opts?.storage) ?? detectLocale(opts?.languages)
}

export function formatMessage(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : `{${key}}`,
  )
}

const pluralRulesCache = new Map<Locale, Intl.PluralRules>()
export function pluralize(locale: Locale, count: number, forms: PluralForms): string {
  let rules = pluralRulesCache.get(locale)
  if (!rules) {
    rules = new Intl.PluralRules(intlTags[locale])
    pluralRulesCache.set(locale, rules)
  }
  const category = rules.select(count)
  if (category === 'one') return forms.one
  if (category === 'few' && forms.few) return forms.few
  if (category === 'many' && forms.many) return forms.many
  return forms.other
}

export function formatNumber(locale: Locale, value: number, options?: Intl.NumberFormatOptions): string {
  return value.toLocaleString(intlTags[locale], options)
}

export function formatScientific(locale: Locale, value: number, digits = 4): string {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return '0'
  const [fraction, exponent] = value.toExponential(digits - 1).split('e')
  const power = String(Number(exponent)).replace(/[-0-9]/g, (char) =>
    char === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(char)],
  )
  const mantissa = formatNumber(locale, Number(fraction), {
    minimumFractionDigits: digits - 1,
    maximumFractionDigits: digits - 1,
  })
  return mantissa + ' × 10' + power
}

export function formatReading(locale: Locale, value: number, digits = 4): string {
  if (!Number.isFinite(value)) return '—'
  return value.toPrecision(digits).includes('e')
    ? formatScientific(locale, value, digits)
    : formatNumber(locale, value, { maximumSignificantDigits: digits })
}

const utcDateFormatCache = new Map<Locale, Intl.DateTimeFormat>()
export function formatUtcDate(locale: Locale, ms: number): string {
  let fmt = utcDateFormatCache.get(locale)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(dateTags[locale], {
      timeZone: 'UTC',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    utcDateFormatCache.set(locale, fmt)
  }
  return fmt.format(new Date(ms))
}

export function formatUtcTime(ms: number): string {
  return new Date(ms).toISOString().split('T')[1].slice(0, 8)
}

export function formatSpeedName(locale: Locale, rate: number): string {
  if (rate >= 86400) {
    return formatMessage(dictionaries[locale].controls.daysPerSec, { count: rate / 86400 })
  }
  return formatNumber(locale, rate) + '×'
}

export function bodyName(locale: Locale, id: string, fallback: string): string {
  return dictionaries[locale].bodies[id]?.name ?? fallback
}

export function bodyDescription(locale: Locale, id: string, fallback: string): string {
  return dictionaries[locale].bodies[id]?.description ?? fallback
}

export function bodyKind(locale: Locale, kind: string): string {
  return dictionaries[locale].bodyKinds[kind] ?? kind
}

export function sandboxKindName(locale: Locale, kind: string): string {
  return dictionaries[locale].sandboxKinds[kind] ?? kind
}

export function scenarioText(
  locale: Locale,
  id: string,
  fallbackName: string,
  fallbackDescription: string,
): { name: string; description: string } {
  const entry = dictionaries[locale].scenarios[id]
  return {
    name: entry?.name ?? fallbackName,
    description: entry?.description ?? fallbackDescription,
  }
}

export function tourCaption(locale: Locale, index: number, fallback: string): string {
  return dictionaries[locale].tour[index] ?? fallback
}

const EXACT_ERROR_KEYS: Record<string, keyof Dictionary['errors']> = {
  'This sandbox is full. Remove a body first.': 'sandboxFull',
  'Each body needs a unique identifier.': 'uniqueId',
  'Enter a name between 1 and 32 characters.': 'bodyNameLength',
  'Unknown body type.': 'unknownBodyType',
  'Choose a six-digit hex color.': 'invalidColor',
  'This body no longer exists.': 'bodyMissing',
  'Invalid recoil velocity.': 'invalidRecoil',
  'This orbit exceeds the saved velocity range. Try a wider orbit or manual velocity.': 'recoilRange',
  'Choose an ORBITAL system JSON file.': 'invalidFile',
  'Enter a system name of 1–48 characters.': 'systemNameLength',
  'A saved system must contain 1–16 bodies.': 'bodyCountRange',
  'Cannot read the saved systems.': 'cannotReadSaved',
  'Add a central body before choosing an outer orbit.': 'needCentralBody',
  'This system extends beyond the placement range. Choose a position manually.': 'systemOutOfRange',
  'Place the companion beyond the inner system or switch to manual velocity.': 'placeBeyondInner',
  'Move the body clear of its primary first.': 'moveClearOfPrimary',
  'Unknown sandbox scenario.': 'unknownScenario',
}

export function translateError(locale: Locale, message: string): string {
  const dict = dictionaries[locale].errors
  const exactKey = EXACT_ERROR_KEYS[message]
  if (exactKey) return dict[exactKey]

  const invalidField = /^Invalid (\w+) field\.$/.exec(message)
  if (invalidField) return formatMessage(dict.invalidField, { key: invalidField[1] })

  const valueRange = /^Enter (\w+) values from ([^ ]+) to ([^ ]+)\.$/.exec(message)
  if (valueRange)
    return formatMessage(dict.valueRange, { key: valueRange[1], min: valueRange[2], max: valueRange[3] })

  return message
}
