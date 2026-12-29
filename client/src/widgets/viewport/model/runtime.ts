import { createContext, useContext, type RefObject } from 'react'
import type { Simulation, Mode, Settings } from '@/entities/simulation'
import type { World } from '../lib/scene/world'
import type { Shot } from '../lib/controls/framing'

export const isNarrow = () => window.innerWidth < 880
export type Panel = 'settings' | 'help' | 'editor' | 'calendar' | 'science' | 'files' | null

export interface DraftRef {
  id?: string
  duplicate: boolean
  auto: boolean
}

export interface OrbitalRuntime {
  sim: Simulation
  worldRef: RefObject<World | null>
  ready: boolean
  world: World | null
  setWorld: (value: World | null) => void
  error: boolean
  setError: (value: boolean) => void
  progress: string
  setProgress: (value: string) => void
  panel: Panel
  setPanel: (panel: Panel) => void
  sidebar: boolean
  sidebarTo: (value: boolean) => void
  message: string
  setMessage: (msg: string) => void
  leg: number
  tour: boolean
  shot: Shot
  isFullscreen: boolean
  draft: DraftRef
  select: (id: string | null, nextShot?: Shot) => void
  stopTour: () => void
  startTour: () => void
  travel: (index: number) => void
  toggleFlight: () => void
  togglePhoto: () => void
  hide: () => void
  capture: () => Promise<void>
  setDate: (days: number, byDate: boolean) => void
  openLab: (tab: 'files' | 'science') => void
  edit: (id?: string, duplicate?: boolean) => void
  change: (key: keyof Settings, value: string | boolean) => void
  rate: (index: number) => void
  pause: () => void
  reset: () => void
  syncMode: (mode: Mode) => void
  closePanel: () => void
  fullscreen: () => Promise<void>
  preset: (id: string) => void
}

export const OrbitalRuntimeContext = createContext<OrbitalRuntime | null>(null)

export function useOrbitalRuntime(): OrbitalRuntime {
  const ctx = useContext(OrbitalRuntimeContext)
  if (!ctx) throw new Error('useOrbitalRuntime must be used within OrbitalRuntimeProvider')
  return ctx
}
