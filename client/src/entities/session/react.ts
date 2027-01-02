import { useSyncExternalStore } from 'react'
import type { SessionSnapshot, SessionStore } from './model/session'

export function useSessionSnapshot(store: SessionStore): SessionSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}

export function useSessionSelector<T>(
  store: SessionStore,
  selector: (snapshot: SessionSnapshot) => T,
): T {
  const getSnapshot = () => selector(store.getSnapshot())
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot)
}
