import { useEffect } from 'react'
import { NavLink } from 'react-router'
import {
  Boxes,
  Camera,
  Compass,
  Focus,
  Maximize,
  Minimize,
  Minus,
  Navigation,
  Orbit,
  Plus,
  Settings as Gear,
  Square,
  Tags,
  Video,
} from 'lucide-react'
import { publicAssetUrl } from '../assetUrl'
import { IconButton } from '../components/Elements'
import { useSimSelector } from '../hooks/useSimulation'
import { APP_ROUTES } from './routes'
import { isNarrow, useOrbitalRuntime } from './runtime'

export function AppHeader() {
  const runtime = useOrbitalRuntime()
  const { sim, tour, panel, setPanel, startTour, toggleFlight, togglePhoto, fullscreen, isFullscreen } =
    runtime
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const flight = useSimSelector(sim, 'shell', (s) => s.flight)
  return (
    <header>
      <div className="brand">
        <img src={publicAssetUrl('orbital.svg')} alt="" />
        ORBITAL<sup>2.0</sup>
      </div>
      <nav aria-label="Primary modes">
        <NavLink to={APP_ROUTES.explore}>
          <Compass />
          Explore
        </NavLink>
        <NavLink to={APP_ROUTES.sandbox}>
          <Boxes />
          Sandbox
        </NavLink>
      </nav>
      <div className="tools">
        {!lab && (
          <button
            className="tour"
            aria-label={tour ? 'Stop cinematic tour' : 'Start cinematic tour'}
            title={tour ? 'Stop cinematic tour' : 'Start cinematic tour'}
            onClick={startTour}
          >
            {tour ? <Square size={14} fill="currentColor" /> : <Video size={16} />}
            <span>{tour ? 'Stop tour' : 'Start tour'}</span>
          </button>
        )}
        <IconButton
          title={flight ? 'Return to orbit (G)' : 'Free flight (G)'}
          aria-pressed={flight}
          onClick={toggleFlight}
        >
          <Navigation />
        </IconButton>
        <IconButton title="Photo Mode (P)" onClick={togglePhoto}>
          <Camera />
        </IconButton>
        <IconButton className="fullscreen-btn" title="Fullscreen (F)" onClick={fullscreen}>
          {isFullscreen ? <Minimize /> : <Maximize />}
        </IconButton>
        <IconButton
          title="Settings"
          className="settings-btn"
          aria-pressed={panel === 'settings'}
          onClick={() => {
            sim.sciencePanel = false
            setPanel(panel === 'settings' ? null : 'settings')
          }}
        >
          <Gear />
        </IconButton>
      </div>
    </header>
  )
}

function FpsReadout() {
  const { sim } = useOrbitalRuntime()
  const fps = useSimSelector(sim, 'fps', (n) => n)
  return <span>{fps} FPS</span>
}

export function StatusBar() {
  const { sim, setPanel } = useOrbitalRuntime()
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const showFps = useSimSelector(sim, 'settings', (s) => s.fps)
  const realistic = useSimSelector(sim, 'settings', (s) => s.realistic)
  return (
    <div className="status">
      {showFps && <FpsReadout />}
      <button
        title="Open display settings"
        onClick={() => {
          sim.sciencePanel = false
          setPanel('settings')
        }}
      >
        {lab ? '1 Mm = 1,000 km' : realistic ? 'True scale' : 'Illustrated scale'}
      </button>
    </div>
  )
}

export function ViewTools() {
  const { sim, worldRef, select, change } = useOrbitalRuntime()
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const orbits = useSimSelector(sim, 'settings', (s) => s.orbits)
  const labels = useSimSelector(sim, 'settings', (s) => s.labels)
  return (
    <section className="viewtools glass" aria-label="View controls">
      <IconButton title="Zoom in" onClick={() => worldRef.current?.rig.zoom(0.72)}>
        <Plus />
      </IconButton>
      <IconButton title="Zoom out" onClick={() => worldRef.current?.rig.zoom(1.39)}>
        <Minus />
      </IconButton>
      <hr />
      <IconButton title="Reset camera" onClick={() => select(null)}>
        <Focus />
      </IconButton>
      <hr />
      <IconButton
        title={lab ? 'Predicted paths (O)' : 'Orbit paths (O)'}
        aria-pressed={orbits}
        onClick={() => change('orbits', !orbits)}
      >
        <Orbit />
      </IconButton>
      <IconButton
        title="Body labels (L)"
        aria-pressed={labels}
        onClick={() => change('labels', !labels)}
      >
        <Tags />
      </IconButton>
    </section>
  )
}

export function useGlobalShortcuts() {
  const runtime = useOrbitalRuntime()
  const {
    sim,
    panel,
    setPanel,
    sidebar,
    sidebarTo,
    closePanel,
    hide,
    togglePhoto,
    toggleFlight,
    select,
    capture,
    stopTour,
    pause,
    reset,
    change,
    fullscreen,
    rate,
  } = runtime

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      if (
        e.key !== 'Escape' &&
        e.target instanceof Element &&
        e.target.closest('input:not([type=range]),textarea,select,[contenteditable=true]')
      )
        return
      if (e.key === 'Escape') {
        if (e.target instanceof HTMLInputElement && e.target.type === 'search') return
        if (panel) closePanel()
        else if (sim.hideUi) hide()
        else if (sim.photo) togglePhoto()
        else if (sim.flight) toggleFlight()
        else if (isNarrow() && sidebar) sidebarTo(false)
        else select(null)
        return
      }
      if (panel === 'editor' || panel === 'help' || panel === 'calendar' || e.repeat) return
      const k = e.key.toLowerCase()
      if (k === ' ' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
        return
      if (k === 'p') {
        if (sim.photo) void capture()
        else togglePhoto()
        return
      }
      if (sim.photo && k === 'h') {
        hide()
        return
      }
      if (sim.photo && ![' ', 'f', '[', ']'].includes(k)) return
      if (k === 'g') {
        toggleFlight()
        return
      }
      if (k === 't' && !sim.inLab) {
        stopTour()
        setPanel('calendar')
        return
      }
      if (sim.flight && ![' ', 'f', '[', ']', 'home'].includes(k)) return
      switch (k) {
        case ' ':
          e.preventDefault()
          pause()
          break
        case 'r':
          reset()
          break
        case 'home':
          select(null)
          break
        case 'o':
          change('orbits', !sim.settings.orbits)
          break
        case 'l':
          change('labels', !sim.settings.labels)
          break
        case 'f':
          void fullscreen()
          break
        case '[':
          rate(sim.speeds.indexOf(sim.rate) - 1)
          break
        case ']':
          rate(sim.speeds.indexOf(sim.rate) + 1)
          break
        case '/':
          if (!sim.inLab) {
            e.preventDefault()
            sidebarTo(true)
            requestAnimationFrame(() => document.getElementById('search')?.focus())
          }
          break
        case '?':
          setPanel('help')
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}
