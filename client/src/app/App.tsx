import { useLayoutEffect } from 'react'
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

  useGlobalShortcuts()

  return (
    <main className={selected ? 'focused' : ''}>
      <ModeRouteSync />
      <SceneHost />
      {!editing && !photo && (
        <>
          <AppHeader />
          {flight && world && <FlightTools sim={sim} world={world} close={toggleFlight} />}
          {!selected && !flight && !sciencePanel && <ViewTools />}
          <button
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
