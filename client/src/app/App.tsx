import { useLayoutEffect, useRef, useState } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { Keyboard } from 'lucide-react'
import {
  FlightTools,
  PhotoTools,
  LoadingOverlay,
  SceneHost,
  useOrbitalRuntime,
} from '@/widgets/viewport'
import { Controls } from './ui/Controls'
import { DocumentHeader } from './ui/DocumentHeader'
import { SettingsPanel, Shortcuts } from './ui/Settings'
import { useSimSelector } from '@/entities/simulation/react'
import { useI18n } from '@/shared/i18n/context'
import { AppHeader, StatusBar, ViewTools, useGlobalShortcuts } from './ui/AppChrome'
import { APP_ROUTES, isScenePath, modeForPath, normalizeBasename, stripBasename } from './router/routes'
import { RouteGuard } from './router/RouteGuard'
import { OrbitalRuntimeProvider } from './providers/OrbitalRuntimeProvider'
import { SessionProvider, useSession } from './providers/SessionProvider'
import { ExploreScreen } from '@/pages/explore'
import { SandboxScreen } from '@/pages/sandbox'
import { HomeScreen } from '@/pages/home'
import {
  AccountPage,
  ForgotPasswordPage,
  LoginPage,
  NotFoundPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
  type AuthRoutes,
} from '@/pages/auth'
import './styles/upgrade.css'
import './styles/accessibility.css'
import './styles/stage1-auth.css'

const AUTH_ROUTES: AuthRoutes = {
  home: APP_ROUTES.home,
  explore: APP_ROUTES.explore,
  login: APP_ROUTES.login,
  register: APP_ROUTES.register,
  verify: APP_ROUTES.verify,
  forgotPassword: APP_ROUTES.forgotPassword,
  resetPassword: APP_ROUTES.resetPassword,
  account: APP_ROUTES.account,
}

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
  const { pathname } = useLocation()
  const inScene = isScenePath(pathname)
  const [sceneMounted, setSceneMounted] = useState(inScene)
  if (inScene && !sceneMounted) {
    setSceneMounted(true)
  }

  const runtime = useOrbitalRuntime()
  const { store: sessionStore, snapshot: session } = useSession()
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
  useGlobalShortcuts(inScene)

  // Panels that leave the scene interactive are non-modal. Restore a stable
  // equivalent when changing modes has unmounted the original trigger.
  const sidebarWasOpen = useRef(runtime.sidebar)
  const previousPanel = useRef(panel)
  const trigger = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (!inScene) return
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
  }, [inScene, runtime.sidebar, panel, flight, photo, selected])

  return (
    <main
      className={inScene ? (selected ? 'focused' : '') : 'doc-shell'}
      data-projector={projector}
      data-reduced-motion={reducedMotion}
    >
      <ModeRouteSync />
      {sceneMounted && <SceneHost active={inScene} />}

      {inScene && !editing && !photo && (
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

      {!inScene && (
        <>
          <a className="doc-skip" href="#doc-content">
            {t.home.skipToContent}
          </a>
          <DocumentHeader />
        </>
      )}

      <div id={inScene ? undefined : 'doc-content'} className={inScene ? undefined : 'doc-content'}>
        <Routes>
          <Route
            path={APP_ROUTES.home}
            element={
              <HomeScreen
                session={session}
                routes={{
                  explore: APP_ROUTES.explore,
                  sandbox: APP_ROUTES.sandbox,
                  login: APP_ROUTES.login,
                  register: APP_ROUTES.register,
                  account: APP_ROUTES.account,
                }}
              />
            }
          />
          <Route path={APP_ROUTES.explore} element={<ExploreScreen />} />
          <Route path={APP_ROUTES.sandbox} element={<SandboxScreen />} />
          <Route
            path={APP_ROUTES.login}
            element={<LoginPage session={session} store={sessionStore} routes={AUTH_ROUTES} />}
          />
          <Route
            path={APP_ROUTES.register}
            element={<RegisterPage session={session} store={sessionStore} routes={AUTH_ROUTES} />}
          />
          <Route
            path={APP_ROUTES.verify}
            element={<VerifyEmailPage session={session} store={sessionStore} routes={AUTH_ROUTES} />}
          />
          <Route
            path={APP_ROUTES.forgotPassword}
            element={<ForgotPasswordPage session={session} store={sessionStore} routes={AUTH_ROUTES} />}
          />
          <Route
            path={APP_ROUTES.resetPassword}
            element={<ResetPasswordPage session={session} store={sessionStore} routes={AUTH_ROUTES} />}
          />
          <Route
            path={APP_ROUTES.account}
            element={
              <RouteGuard allowedRoles={['teacher', 'admin']}>
                <AccountPage session={session} store={sessionStore} routes={AUTH_ROUTES} />
              </RouteGuard>
            }
          />
          <Route
            path="*"
            element={<NotFoundPage routes={{ home: APP_ROUTES.home, explore: APP_ROUTES.explore }} />}
          />
        </Routes>
      </div>

      {inScene && photo && !hideUi && world && (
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
      {inScene && <LoadingOverlay />}
    </main>
  )
}

export default function App() {
  const base = import.meta.env.BASE_URL
  const basename = normalizeBasename(base)
  const initialPath =
    typeof window !== 'undefined' ? stripBasename(window.location.pathname, base) : APP_ROUTES.home
  const initialMode = modeForPath(initialPath) ?? 'explore'

  return (
    <BrowserRouter basename={basename}>
      <SessionProvider>
        <OrbitalRuntimeProvider initialMode={initialMode}>
          <PersistentShell />
        </OrbitalRuntimeProvider>
      </SessionProvider>
    </BrowserRouter>
  )
}
