import { useLayoutEffect, useRef } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Keyboard } from 'lucide-react'
import {
  FlightTools,
  PhotoTools,
  LoadingOverlay,
  SceneHost,
  useOrbitalRuntime,
} from '@/widgets/viewport'
import { Controls } from './ui/Controls'
import { SettingsPanel, Shortcuts } from './ui/Settings'
import { useSimSelector } from '@/entities/simulation/react'
import { useI18n } from '@/shared/i18n/context'
import { AppHeader, StatusBar, ViewTools, useGlobalShortcuts } from './ui/AppChrome'
import { APP_ROUTES, modeForPath, normalizeBasename, stripBasename } from './router/routes'
import { OrbitalRuntimeProvider } from './providers/OrbitalRuntimeProvider'
import { ExploreScreen } from '@/pages/explore'
import { SandboxScreen } from '@/pages/sandbox'
import './styles/upgrade.css'
import './styles/accessibility.css'

function ModeRouteSync() {
  const { pathname } = useLocation()
  const { syncMode } = useOrbitalRuntime()
  const targetMode = modeForPath(pathname)

  useLayoutEffect(() => {
    if (targetMode) syncMode(targetMode)
  }, [targetMode, syncMode])

  return null
}

function PersistentShell() {
  const runtime = useOrbitalRuntime()
  const { t } = useI18n()
  const {
    sim,
    world,
    panel,
    setPanel,
    closePanel,
    message,
    stopTour,
    rate,
    reset,
    pause,
    select,
    change,
    toggleFlight,
    togglePhoto,
    capture,
    hide,
  } = runtime

  const modeValue = useSimSelector(sim, 'shell', (s) => s.mode)
  const selected = useSimSelector(sim, 'shell', (s) => s.selected)
  const flight = useSimSelector(sim, 'shell', (s) => s.flight)
  const photo = useSimSelector(sim, 'shell', (s) => s.photo)
  const hideUi = useSimSelector(sim, 'shell', (s) => s.hideUi)
  const editing = useSimSelector(sim, 'shell', (s) => s.editing)
  const sciencePanel = useSimSelector(sim, 'shell', (s) => s.sciencePanel)

  const projector = useSimSelector(sim, 'settings', (s) => s.projector)
  const reducedMotion = useSimSelector(sim, 'settings', (s) => s.reducedMotion)
  useGlobalShortcuts()

  // Panels that leave the scene interactive are non-modal. Restore a stable
  // equivalent when changing modes has unmounted the original trigger.
  const sidebarWasOpen = useRef(runtime.sidebar)
  const previousPanel = useRef(panel)
  const trigger = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const last = previousPanel.current
    previousPanel.current = panel
    const hadSidebar = sidebarWasOpen.current
    sidebarWasOpen.current = runtime.sidebar
    const focus = (selector: string) => document.querySelector<HTMLElement>(selector)?.focus()
    if (panel === 'editor' || panel === 'science' || panel === 'files') {
      if (last !== panel) {
        trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        focus('.lab-editor .heading button, .lab-panel .heading button')
      }
    } else if (!panel) {
      if (last === 'editor' || last === 'science' || last === 'files') {
        if (trigger.current?.isConnected && trigger.current !== document.body) trigger.current.focus()
        else focus('.details .planet-title button, .lab-list-title button:not(:disabled), .open-sidebar')
        trigger.current = null
      } else if (hadSidebar !== runtime.sidebar && !photo && !flight) {
        if (runtime.sidebar) focus('.library .heading button')
        else if (selected) focus('.details .planet-title button')
        else focus('.open-sidebar')
      }
    }
  }, [runtime.sidebar, panel, flight, photo, selected])

  return (
    <main
      className={selected ? 'focused' : ''}
      data-projector={projector}
      data-reduced-motion={reducedMotion}
    >
      <ModeRouteSync />
      <SceneHost />
      {!editing && !photo && (
        <>
          <AppHeader />
          {flight && world && <FlightTools sim={sim} world={world} close={toggleFlight} />}
          {!selected && !flight && !sciencePanel && <ViewTools />}
          <button
            aria-label={t.nav.controlsTitle}
            className="help"
            title={t.nav.controlsTitle}
            onClick={() => {
              sim.setControl('sciencePanel', false)
              setPanel('help')
            }}
          >
            <Keyboard size={18} />
            <span>{t.nav.controls}</span>
          </button>
          <Controls
            key={'time-' + modeValue}
            sim={sim}
            calendarOpen={() => {
              stopTour()
              setPanel('calendar')
            }}
            rate={rate}
            reset={reset}
            pause={pause}
            home={() => select(null)}
          />
          <StatusBar />
          {panel === 'settings' && <SettingsPanel sim={sim} change={change} close={closePanel} />}
          {panel === 'help' && <Shortcuts close={closePanel} />}
        </>
      )}
      <Routes>
        <Route path="/" element={<Navigate to={APP_ROUTES.explore} replace />} />
        <Route path={APP_ROUTES.explore} element={<ExploreScreen />} />
        <Route path={APP_ROUTES.sandbox} element={<SandboxScreen />} />
        <Route path="*" element={<Navigate to={APP_ROUTES.explore} replace />} />
      </Routes>
      {photo && !hideUi && world && (
        <PhotoTools
          world={world}
          sim={sim}
          close={togglePhoto}
          capture={() => void capture()}
          hide={hide}
          pause={pause}
        />
      )}
      {message && (
        <div className="toast glass" role="status">
          {message}
        </div>
      )}
      <LoadingOverlay />
    </main>
  )
}

export default function App() {
  const base = import.meta.env.BASE_URL
  const basename = normalizeBasename(base)
  const initialPath =
    typeof window !== 'undefined' ? stripBasename(window.location.pathname, base) : APP_ROUTES.explore
  const initialMode = modeForPath(initialPath) ?? 'explore'

  return (
    <BrowserRouter basename={basename}>
      <OrbitalRuntimeProvider initialMode={initialMode}>
        <PersistentShell />
      </OrbitalRuntimeProvider>
    </BrowserRouter>
  )
}
