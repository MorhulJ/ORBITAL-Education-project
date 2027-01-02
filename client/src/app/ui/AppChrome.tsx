import { useEffect, useState, useRef } from 'react'
import { NavLink } from 'react-router'
import {
  Boxes,
  Camera,
  Compass,
  Focus,
  Maximize,
  Minimize,
  Minus,
  Ellipsis,
  Navigation,
  Orbit,
  Plus,
  Settings as Gear,
  Square,
  Tags,
  UserCircle2,
  Video,
} from 'lucide-react'
import { publicAssetUrl } from '@/shared/config/assetUrl'
import { IconButton } from '@/shared/ui'
import { useSimSelector } from '@/entities/simulation/react'
import { formatMessage } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { APP_ROUTES } from '../router/routes'
import { useSession } from '../providers/SessionProvider'
import { isNarrow, useOrbitalRuntime } from '@/widgets/viewport'

export function AppHeader() {
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 490px)').matches)
  const more = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const query = matchMedia('(max-width: 490px)')
    const sync = () => setCompact(query.matches)
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  const runtime = useOrbitalRuntime()
  const { snapshot: session } = useSession()
  const { t } = useI18n()
  const { sim, tour, panel, setPanel, startTour, toggleFlight, togglePhoto, fullscreen, isFullscreen } =
    runtime
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const flight = useSimSelector(sim, 'shell', (s) => s.flight)
  const user = session.status === 'authenticated' ? session.user : null
  return (
    <header>
      <NavLink
        className="brand"
        to={APP_ROUTES.home}
        style={{ textDecoration: 'none', color: 'inherit' }}
      >
        <img src={publicAssetUrl('orbital.svg')} alt="" />
        ORBITAL<sup>2.0</sup>
      </NavLink>
      <nav aria-label={t.nav.primaryModes}>
        <NavLink to={APP_ROUTES.explore}>
          <Compass />
          {t.nav.explore}
        </NavLink>
        <NavLink to={APP_ROUTES.sandbox}>
          <Boxes />
          {t.nav.sandbox}
        </NavLink>
      </nav>
      <div className="tools">
        {compact && (
          <IconButton title={t.nav.moreTools} popoverTarget="camera-tools">
            <Ellipsis />
          </IconButton>
        )}
        <div
          id="camera-tools"
          ref={more}
          popover={compact ? 'auto' : undefined}
          onClickCapture={() => {
            if (compact) more.current?.hidePopover()
          }}
        >
          {!lab && (
            <button
              className="tour"
              aria-label={tour ? t.nav.stopTourAria : t.nav.startTourAria}
              title={tour ? t.nav.stopTourAria : t.nav.startTourAria}
              onClick={startTour}
            >
              {tour ? <Square size={14} fill="currentColor" /> : <Video size={16} />}
              <span>{tour ? t.nav.stopTour : t.nav.startTour}</span>
            </button>
          )}
          <IconButton
            title={flight ? t.nav.returnToOrbit : t.nav.freeFlight}
            aria-pressed={flight}
            onClick={toggleFlight}
          >
            <Navigation />
          </IconButton>
          <IconButton title={t.nav.photoMode} onClick={togglePhoto}>
            <Camera />
          </IconButton>
          <IconButton
            className="fullscreen-btn"
            title={t.nav.fullscreen}
            onClick={() => void fullscreen()}
          >
            {isFullscreen ? <Minimize /> : <Maximize />}
          </IconButton>
        </div>
        <NavLink
          className="scene-account-link"
          to={user ? APP_ROUTES.account : APP_ROUTES.login}
          aria-label={user ? t.home.navAccount : t.home.navSignIn}
          title={user ? `${user.displayName} (${t.auth.roles[user.role]})` : t.home.navSignIn}
        >
          <UserCircle2 size={18} aria-hidden="true" />
          <span className="scene-account-label">{user ? t.home.navAccount : t.home.navSignIn}</span>
        </NavLink>
        <IconButton
          title={t.nav.settings}
          className="settings-btn"
          aria-pressed={panel === 'settings'}
          onClick={() => {
            sim.setControl('sciencePanel', false)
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
  const { t } = useI18n()
  const fps = useSimSelector(sim, 'fps', (n) => n)
  return <span>{formatMessage(t.status.fps, { fps })}</span>
}

export function StatusBar() {
  const { sim, setPanel } = useOrbitalRuntime()
  const { t } = useI18n()
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const showFps = useSimSelector(sim, 'settings', (s) => s.fps)
  const realistic = useSimSelector(sim, 'settings', (s) => s.realistic)
  return (
    <div className="status">
      {showFps && <FpsReadout />}
      <button
        title={t.status.openSettings}
        onClick={() => {
          sim.setControl('sciencePanel', false)
          setPanel('settings')
        }}
      >
        {lab ? t.status.sandboxScale : realistic ? t.status.trueScale : t.status.illustratedScale}
      </button>
    </div>
  )
}

export function ViewTools() {
  const { sim, worldRef, select, change } = useOrbitalRuntime()
  const { t } = useI18n()
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const orbits = useSimSelector(sim, 'settings', (s) => s.orbits)
  const labels = useSimSelector(sim, 'settings', (s) => s.labels)
  return (
    <section className="viewtools glass" aria-label={t.viewTools.aria}>
      <IconButton title={t.viewTools.zoomIn} onClick={() => worldRef.current?.rig.zoom(0.72)}>
        <Plus />
      </IconButton>
      <IconButton title={t.viewTools.zoomOut} onClick={() => worldRef.current?.rig.zoom(1.39)}>
        <Minus />
      </IconButton>
      <hr />
      <IconButton title={t.viewTools.resetCamera} onClick={() => select(null)}>
        <Focus />
      </IconButton>
      <hr />
      <IconButton
        title={lab ? t.viewTools.predictedPaths : t.viewTools.orbitPaths}
        aria-pressed={orbits}
        onClick={() => change('orbits', !orbits)}
      >
        <Orbit />
      </IconButton>
      <IconButton
        title={t.viewTools.bodyLabels}
        aria-pressed={labels}
        onClick={() => change('labels', !labels)}
      >
        <Tags />
      </IconButton>
    </section>
  )
}

export function useGlobalShortcuts(active = true) {
  const runtime = useOrbitalRuntime()
  const {
    sim,
    worldRef,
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
    if (!active) return
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.isComposing) return
      if (
        document.querySelector('dialog[open]') ||
        document.querySelector('#camera-tools[popover]')?.matches(':popover-open')
      )
        return
      if (
        e.key !== 'Escape' &&
        e.target instanceof Element &&
        e.target.closest('input,textarea,select,[contenteditable=true]')
      )
        return
      if (e.key === 'Escape') {
        if (panel) closePanel()
        else if (sim.hideUi) hide()
        else if (sim.photo) togglePhoto()
        else if (sim.flight) toggleFlight()
        else if (isNarrow() && sidebar) sidebarTo(false)
        else select(null)
        return
      }
      if (panel === 'editor' || panel === 'help' || panel === 'calendar') return
      if (
        e.target instanceof HTMLCanvasElement &&
        !sim.flight &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(e.key)
      ) {
        const rig = worldRef.current?.rig
        if (!rig) return
        const step = Math.PI / 24
        switch (e.key) {
          case 'ArrowLeft':
            rig.orbit(-step, 0)
            break
          case 'ArrowRight':
            rig.orbit(step, 0)
            break
          case 'ArrowUp':
            rig.orbit(0, -step)
            break
          case 'ArrowDown':
            rig.orbit(0, step)
            break
          case '+':
          case '=':
            rig.zoom(0.84)
            break
          case '-':
            rig.zoom(1 / 0.84)
            break
          default:
            break
        }
        e.preventDefault()
        stopTour()
        return
      }
      if (e.repeat || (!sim.settings.shortcuts && e.key.length === 1 && e.key !== ' ')) return
      const k = e.key.toLowerCase()
      if (k === ' ' && e.target instanceof Element && e.target.closest('button, summary, a')) return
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
          sim.setControl('sciencePanel', false)
          setPanel('help')
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}
