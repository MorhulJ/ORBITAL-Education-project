import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { createConfiguredAuthClient } from '@/shared/api'
import { SessionStore, type SessionSnapshot } from '@/entities/session'
import { useSessionSnapshot } from '@/entities/session/react'

interface SessionContextValue {
  readonly store: SessionStore
  readonly snapshot: SessionSnapshot
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({
  initialStore,
  skipBootstrap = false,
  children,
}: {
  initialStore?: SessionStore
  skipBootstrap?: boolean
  children: ReactNode
}) {
  const [store] = useState(() => initialStore ?? new SessionStore())
  const snapshot = useSessionSnapshot(store)

  useEffect(() => {
    if (skipBootstrap) return
    const controller = new AbortController()
    let active = true
    void (async () => {
      if (!initialStore) {
        const client = await createConfiguredAuthClient()
        if (!active) return
        store.setClient(client)
      }
      await store.bootstrap(controller.signal)
    })()
    return () => {
      active = false
      controller.abort()
    }
  }, [initialStore, skipBootstrap, store])

  return <SessionContext.Provider value={{ store, snapshot }}>{children}</SessionContext.Provider>
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used within SessionProvider')
  return ctx
}
