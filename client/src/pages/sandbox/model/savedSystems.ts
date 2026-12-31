import { parseSnapshot, type ScenarioSnapshot } from '@/shared/lib/physics'

export const systemsKey = 'orbital.systems.v1'
type Store = Pick<Storage, 'getItem' | 'setItem'>
type Entry = { raw: string; system: ScenarioSnapshot | null }
export type Library = { source: string | null; malformed: boolean; entries: Entry[] }

// Split only a previously parsed JSON array. Preserve original numeric tokens, unknown
// fields and whitespace inside damaged records even when a different experiment changes.
function records(source: string, values: unknown[]) {
  const entries: Entry[] = []
  let start = source.indexOf('[') + 1
  let depth = 0
  let quoted = false
  for (let i = start; i < source.length && entries.length < values.length; i++) {
    const char = source[i]
    if (quoted && char === '\\') {
      i++
      continue
    }
    if (char === '"') quoted = !quoted
    if (quoted) continue
    if (!depth && (char === ',' || char === ']')) {
      const raw = source.slice(start, i)
      let system = null
      try {
        system = parseSnapshot(values[entries.length])
      } catch {
        /* Keep the original for export. */
      }
      entries.push({ raw, system })
      start = i + 1
    } else if (char === '[' || char === '{') depth++
    else if (char === ']' || char === '}') depth--
  }
  if (entries.length !== values.length) throw new Error('Cannot read the saved systems.')
  return entries
}

export function readLibrary(store: Store): Library {
  const source = store.getItem(systemsKey)
  if (source === null) return { source, malformed: false, entries: [] }
  try {
    const data: unknown = JSON.parse(source)
    if (Array.isArray(data)) return { source, malformed: false, entries: records(source, data) }
  } catch {
    /* Preserve a broken document intact until explicit reset. */
  }
  return { source, malformed: true, entries: [] }
}

export class LibraryChangedError extends Error {}

export type Change = { save: ScenarioSnapshot } | { remove: number } | { reset: true }
export function updateLibrary(store: Store, library: Library, change: Change): Library {
  const entries = library.entries.map((entry) => entry.raw)
  if ('reset' in change) {
    if (!library.malformed) throw new Error('Cannot read the saved systems.')
  } else {
    if (library.malformed) throw new Error('Cannot read the saved systems.')
    if ('save' in change) {
      const system = parseSnapshot(change.save)
      const index = library.entries.findIndex((entry) => entry.system?.name === system.name)
      if (index !== -1) entries.splice(index, 1)
      entries.unshift(JSON.stringify(system))
    } else {
      if (!Number.isInteger(change.remove) || !library.entries[change.remove])
        throw new Error('Cannot read the saved systems.')
      entries.splice(change.remove, 1)
    }
  }
  // Reject stale confirmations rather than deleting a different record after another tab saves.
  if (store.getItem(systemsKey) !== library.source)
    throw new LibraryChangedError('Saved systems changed. Reopen this panel.')
  store.setItem(systemsKey, '[' + entries.join(',') + ']')
  return readLibrary(store)
}
