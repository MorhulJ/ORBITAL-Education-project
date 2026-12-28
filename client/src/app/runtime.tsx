import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { Simulation, type Mode, type Settings } from '../state/model'
import type { World } from '../scene/world'
import { fitSpan, type Shot } from '../controls/framing'
import { route } from '../components/CameraTools'
import { scenarios } from '../physics'
import { formatMessage, scenarioText } from '../i18n'
import { useI18n } from '../i18n/context'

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
  setReady: (value: boolean) => void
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
  draftRef: RefObject<DraftRef>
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

const OrbitalRuntimeContext = createContext<OrbitalRuntime | null>(null)

export function OrbitalRuntimeProvider({
  initialMode,
  children,
}: {
  initialMode: Mode
  children: ReactNode
}) {
  const { locale, t } = useI18n()
  const [sim] = useState(() => {
    const instance = new Simulation()
    if (initialMode === 'sandbox') {
      instance.mode = 'sandbox'
      instance.setSetting('trails', true)
    }
    return instance
  })
  const worldRef = useRef<World | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [sidebar, setSidebar] = useState(() => !isNarrow())
  const [progress, setProgress] = useState('')
  const [leg, setLeg] = useState(-1)
  const [shot, setShot] = useState<Shot>('default')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [message, setMessage] = useState('')
  const draftRef = useRef<DraftRef>({ duplicate: false, auto: false })
  const prePhoto = useRef({ orbits: true, trails: false, cinematic: false })
  const returning = useRef<string | null>(null)
  const trailPreference = useRef({ explore: false, sandbox: true })
  const wasPaused = useRef(false)
  const wasCinematic = useRef(false)
  const tour = leg >= 0

  const sidebarTo = useCallback((value: boolean) => {
    setSidebar(value)
    if (worldRef.current) worldRef.current.rig.sidebar = value
  }, [])

  const stopTour = useCallback(() => {
    if (sim.tour) {
      sim.setSetting('cinematic', wasCinematic.current)
      sim.tour = false
      setLeg(-1)
    }
  }, [sim])

  const select = useCallback(
    (id: string | null, nextShot: Shot = 'default') => {
      sim.sciencePanel = false
      stopTour()
      if (isNarrow()) sidebarTo(false)
      setPanel(null)
      setShot(nextShot)
      worldRef.current?.focus(id, false, nextShot)
    },
    [sim, stopTour, sidebarTo],
  )

  const travel = useCallback((index: number) => {
    const i = (index + route.length) % route.length
    setLeg(i)
    setShot(route[i][1])
    worldRef.current?.focus(route[i][0], false, route[i][1])
  }, [])

  const startTour = useCallback(() => {
    if (tour) {
      stopTour()
      return
    }
    wasCinematic.current = sim.settings.cinematic
    sim.setSetting('cinematic', true)
    if (isNarrow()) sidebarTo(false)
    sim.tour = true
    sim.sciencePanel = false
    setPanel(null)
    travel(0)
  }, [tour, stopTour, sim, sidebarTo, travel])

  const toggleFlight = useCallback(() => {
    stopTour()
    setPanel(null)
    sim.sciencePanel = false
    if (!sim.flight) {
      returning.current = sim.selected
      sidebarTo(false)
      worldRef.current?.rig.setFlight(true)
    } else {
      sidebarTo(!isNarrow())
      select(returning.current)
    }
  }, [stopTour, sim, sidebarTo, select])

  const togglePhoto = useCallback(() => {
    stopTour()
    setPanel(null)
    sim.sciencePanel = false
    const s = sim.settings
    if (!sim.photo) {
      prePhoto.current = { orbits: s.orbits, trails: s.trails, cinematic: s.cinematic }
      sim.assignSettings({ orbits: false, trails: false, cinematic: false })
    } else {
      sim.assignSettings(prePhoto.current)
    }
    sim.photo = !sim.photo
    sim.hideUi = false
    setMessage('')
  }, [stopTour, sim])

  const hide = useCallback(() => {
    sim.hideUi = !sim.hideUi
    setMessage('')
  }, [sim])

  const capture = useCallback(async () => {
    try {
      const filename = await worldRef.current!.capture()
      if (!sim.hideUi) setMessage(formatMessage(t.toasts.pngReady, { filename }))
    } catch {
      setMessage(t.toasts.exportFailed)
    }
  }, [sim, t])

  const closePanel = useCallback(() => {
    if (sim.editing) {
      sim.paused = wasPaused.current
      sim.editing = false
      sim.setSetting('cinematic', draftRef.current.auto)
      worldRef.current?.focus(null, true)
    }
    sim.sciencePanel = false
    setPanel(null)
  }, [sim])

  const setDate = useCallback(
    (days: number, byDate: boolean) => {
      sim.setDays(days)
      sim.setSetting('ephemeris', byDate)
      closePanel()
      if (!sim.flight) worldRef.current?.focus(sim.selected, true, worldRef.current.rig.shot)
    },
    [sim, closePanel],
  )

  const openLab = useCallback(
    (tab: 'files' | 'science') => {
      select(null)
      sim.sciencePanel = true
      setPanel(tab)
    },
    [select, sim],
  )

  const edit = useCallback(
    (id?: string, duplicate = false) => {
      stopTour()
      draftRef.current = { id, duplicate, auto: sim.settings.cinematic }
      wasPaused.current = sim.paused
      sim.setSetting('cinematic', false)
      sim.editing = true
      sim.placementSpan = fitSpan(sim.sandbox.bodies)
      sim.sciencePanel = false
      sim.paused = true
      setMessage('')
      worldRef.current?.focus(null, true)
      setPanel('editor')
    },
    [stopTour, sim],
  )

  const change = useCallback(
    (key: keyof Settings, value: string | boolean) => {
      if (key === 'cinematic') stopTour()
      sim.setSetting(key, value as Settings[typeof key])
      if (key === 'realistic') worldRef.current?.focus(sim.selected, true, worldRef.current.rig.shot)
    },
    [stopTour, sim],
  )

  const rate = useCallback(
    (index: number) => {
      if (sim.speeds[index]) sim.setRate(sim.speeds[index])
    },
    [sim],
  )

  const pause = useCallback(() => {
    sim.paused = !sim.paused
  }, [sim])

  const reset = useCallback(() => {
    const lab = sim.inLab
    sim.reset()
    select(null)
    setMessage(lab ? t.toasts.scenarioRestarted : t.toasts.simulationReset)
  }, [sim, select, t])

  const syncMode = useCallback(
    (nextMode: Mode) => {
      if (sim.mode === nextMode) return
      stopTour()
      if (sim.editing) {
        sim.paused = wasPaused.current
        sim.editing = false
        sim.setSetting('cinematic', draftRef.current.auto)
      }
      if (sim.photo) {
        sim.assignSettings(prePhoto.current)
        sim.photo = false
        sim.hideUi = false
      }
      if (sim.flight) {
        worldRef.current?.rig.setFlight(false)
      }
      trailPreference.current[sim.mode] = sim.settings.trails
      sim.mode = nextMode
      sim.paused = false
      sim.setSetting('trails', trailPreference.current[nextMode])
      sidebarTo(true)
      select(null)
      if (isNarrow() && sim.inLab) sidebarTo(true)
    },
    [sim, stopTour, sidebarTo, select],
  )

  const fullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setMessage(t.toasts.fullscreenUnavailable)
    }
    setIsFullscreen(!!document.fullscreenElement)
  }, [t])

  const preset = useCallback(
    (id: string) => {
      sim.loadScenario(id)
      sim.paused = false
      select(null)
      const s = scenarios.find((p) => p.id === id)!
      setMessage(scenarioText(locale, s.id, s.name, s.description).description)
    },
    [sim, select, locale],
  )

  useEffect(() => {
    const onFullscreen = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  useEffect(() => {
    return sim.subscribe('notice', () => {
      if (sim.getNoticeSnapshot().dateWarning) {
        sim.dateWarning = false
        setMessage(t.toasts.dateOutsideRange)
      }
    })
  }, [sim, t])

  useEffect(() => {
    if (!tour) return
    const handle = setTimeout(() => {
      if (leg + 1 >= route.length) select(null)
      else travel(leg + 1)
    }, 9000)
    return () => clearTimeout(handle)
  }, [leg, tour, select, travel])

  useEffect(() => {
    if (!message) return
    const handle = setTimeout(() => setMessage(''), 3600)
    return () => clearTimeout(handle)
  }, [message])

  const value: OrbitalRuntime = {
    sim,
    worldRef,
    ready,
    setReady,
    error,
    setError,
    progress,
    setProgress,
    panel,
    setPanel,
    sidebar,
    sidebarTo,
    message,
    setMessage,
    leg,
    tour,
    shot,
    isFullscreen,
    draftRef,
    select,
    stopTour,
    startTour,
    travel,
    toggleFlight,
    togglePhoto,
    hide,
    capture,
    setDate,
    openLab,
    edit,
    change,
    rate,
    pause,
    reset,
    syncMode,
    closePanel,
    fullscreen,
    preset,
  }

  return <OrbitalRuntimeContext.Provider value={value}>{children}</OrbitalRuntimeContext.Provider>
}

export function useOrbitalRuntime(): OrbitalRuntime {
  const ctx = useContext(OrbitalRuntimeContext)
  if (!ctx) throw new Error('useOrbitalRuntime must be used within OrbitalRuntimeProvider')
  return ctx
}
