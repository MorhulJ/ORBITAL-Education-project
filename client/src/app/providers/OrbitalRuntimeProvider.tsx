import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Simulation, type Mode, type Settings } from '@/entities/simulation'
import {
  type World,
  fitSpan,
  type Shot,
  route,
  OrbitalRuntimeContext,
  isNarrow,
  type OrbitalRuntime,
  type Panel,
  type DraftRef,
} from '@/widgets/viewport'
import { scenarios } from '@/shared/lib/physics'
import { formatMessage, scenarioText } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'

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
    instance.setSetting('reducedMotion', matchMedia('(prefers-reduced-motion: reduce)').matches)
    if (initialMode === 'sandbox') {
      instance.mode = 'sandbox'
      instance.setSetting('trails', true)
    }
    return instance
  })
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      sim.setSetting('reducedMotion', preference.matches)
      if (preference.matches) sim.setSetting('cinematic', false)
    }
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [sim])
  const worldRef = useRef<World | null>(null)
  const [world, setWorld] = useState<World | null>(null)
  const [error, setError] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [sidebar, setSidebar] = useState(() => !isNarrow())
  const [progress, setProgress] = useState('')
  const [leg, setLeg] = useState(-1)
  const [shot, setShot] = useState<Shot>('default')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState<DraftRef>({ duplicate: false, auto: false })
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
      sim.setControl('tour', false)
      setLeg(-1)
    }
  }, [sim])

  const select = useCallback(
    (id: string | null, nextShot: Shot = 'default') => {
      sim.setControl('sciencePanel', false)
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
    sim.setSetting('cinematic', !sim.settings.reducedMotion)
    if (isNarrow()) sidebarTo(false)
    sim.setControl('tour', true)
    sim.setControl('sciencePanel', false)
    setPanel(null)
    travel(0)
  }, [tour, stopTour, sim, sidebarTo, travel])

  const toggleFlight = useCallback(() => {
    stopTour()
    setPanel(null)
    sim.setControl('sciencePanel', false)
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
    sim.setControl('sciencePanel', false)
    const s = sim.settings
    if (!sim.photo) {
      prePhoto.current = { orbits: s.orbits, trails: s.trails, cinematic: s.cinematic }
      sim.assignSettings({ orbits: false, trails: false, cinematic: false })
    } else {
      sim.assignSettings(prePhoto.current)
    }
    sim.setControl('photo', !sim.photo)
    sim.setControl('hideUi', false)
    setMessage('')
  }, [stopTour, sim])

  const hide = useCallback(() => {
    sim.setControl('hideUi', !sim.hideUi)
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
      sim.setControl('paused', wasPaused.current)
      sim.setControl('editing', false)
      sim.setSetting('cinematic', draft.auto)
      worldRef.current?.focus(null, true)
    }
    sim.setControl('sciencePanel', false)
    setPanel(null)
  }, [sim, draft.auto])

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
      sim.setControl('sciencePanel', true)
      setPanel(tab)
    },
    [select, sim],
  )

  const edit = useCallback(
    (id?: string, duplicate = false) => {
      stopTour()
      setDraft({ id, duplicate, auto: sim.settings.cinematic })
      wasPaused.current = sim.paused
      sim.setSetting('cinematic', false)
      sim.setControl('editing', true)
      sim.setControl('placementSpan', fitSpan(sim.sandbox.bodies))
      sim.setControl('sciencePanel', false)
      sim.setControl('paused', true)
      setMessage('')
      worldRef.current?.focus(null, true)
      setPanel('editor')
    },
    [stopTour, sim],
  )

  const change = useCallback(
    (key: keyof Settings, value: string | boolean) => {
      if (key === 'cinematic' || key === 'reducedMotion') stopTour()
      if (key === 'reducedMotion' && value) sim.setSetting('cinematic', false)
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
    sim.setControl('paused', !sim.paused)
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
        sim.setControl('paused', wasPaused.current)
        sim.setControl('editing', false)
        sim.setSetting('cinematic', draft.auto)
      }
      if (sim.photo) {
        sim.assignSettings(prePhoto.current)
        sim.setControl('photo', false)
        sim.setControl('hideUi', false)
      }
      if (sim.flight) {
        worldRef.current?.rig.setFlight(false)
      }
      trailPreference.current[sim.mode] = sim.settings.trails
      sim.setControl('mode', nextMode)
      sim.setControl('paused', false)
      sim.setSetting('trails', trailPreference.current[nextMode])
      sidebarTo(true)
      select(null)
      if (isNarrow() && sim.inLab) sidebarTo(true)
    },
    [sim, stopTour, sidebarTo, select, draft.auto],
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
      sim.setControl('paused', false)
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
        sim.setControl('dateWarning', false)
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
    ready: world !== null,
    world,
    setWorld,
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
    draft,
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
