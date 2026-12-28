import { publicAssetUrl } from './assetUrl'
import { useEffect, useRef, useState } from 'react'
import {
  Boxes,
  Camera,
  Navigation,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Settings as Gear,
  Compass,
  Video,
  Square,
  Keyboard,
  Plus,
  Minus,
  PanelLeftOpen,
  Orbit,
  Tags,
  Focus,
  Menu,
} from 'lucide-react'
import { Simulation, type Settings, type Mode } from './state/model'
import { useSimSelector } from './hooks/useSimulation'
import { World } from './scene/world'
import { fitSpan } from './controls/framing'
import { IconButton } from './components/Elements'
import { Library } from './components/Library'
import { Details } from './components/Details'
import { Controls } from './components/Controls'
import { SettingsPanel, Shortcuts } from './components/Settings'
import { Editor } from './components/Editor'
import { Calendar } from './components/Calendar'
import { FlightTools, PhotoTools, route } from './components/CameraTools'
import { LabPanel } from './components/LabPanel'
import type { Shot } from './controls/framing'
import './styles/upgrade.css'
import { scenarios } from './physics'

const narrow = () => window.innerWidth < 880
type Panel = 'settings' | 'help' | 'editor' | 'calendar' | 'science' | 'files' | null

function FpsReadout({ sim }: { sim: Simulation }) {
  const fps = useSimSelector(sim, 'fps', (n) => n)
  return <span>{fps} FPS</span>
}

function StatusBar({ sim, openSettings }: { sim: Simulation; openSettings: () => void }) {
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const showFps = useSimSelector(sim, 'settings', (s) => s.fps)
  const realistic = useSimSelector(sim, 'settings', (s) => s.realistic)
  return (
    <div className="status">
      {showFps && <FpsReadout sim={sim} />}
      <button title="Open display settings" onClick={openSettings}>
        {lab ? '1 Mm = 1,000 km' : realistic ? 'True scale' : 'Illustrated scale'}
      </button>
    </div>
  )
}

function ViewTools({
  sim,
  world,
  select,
  change,
}: {
  sim: Simulation
  world: React.RefObject<World | null>
  select: (id: string | null) => void
  change: (key: keyof Settings, value: string | boolean) => void
}) {
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const orbits = useSimSelector(sim, 'settings', (s) => s.orbits)
  const labels = useSimSelector(sim, 'settings', (s) => s.labels)
  return (
    <section className="viewtools glass" aria-label="View controls">
      <IconButton title="Zoom in" onClick={() => world.current?.rig.zoom(0.72)}>
        <Plus />
      </IconButton>
      <IconButton title="Zoom out" onClick={() => world.current?.rig.zoom(1.39)}>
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

export default function App() {
  const [sim] = useState(() => new Simulation())
  const modeValue = useSimSelector(sim, 'shell', (s) => s.mode)
  const selected = useSimSelector(sim, 'shell', (s) => s.selected)
  const flight = useSimSelector(sim, 'shell', (s) => s.flight)
  const photo = useSimSelector(sim, 'shell', (s) => s.photo)
  const hideUi = useSimSelector(sim, 'shell', (s) => s.hideUi)
  const editing = useSimSelector(sim, 'shell', (s) => s.editing)
  const sciencePanel = useSimSelector(sim, 'shell', (s) => s.sciencePanel)
  const lab = modeValue === 'sandbox'
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLDivElement>(null)
  const world = useRef<World | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [sidebar, setSidebar] = useState(!narrow())
  const [progress, setProgress] = useState('')
  const [leg, setLeg] = useState(-1)
  const [shot, setShot] = useState<Shot>('default')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const tour = leg >= 0
  const draft = useRef<{ id?: string; duplicate: boolean; auto: boolean }>({
    duplicate: false,
    auto: false,
  })
  const prePhoto = useRef({ orbits: true, trails: false, cinematic: false })
  const returning = useRef<string | null>(null)
  const trailPreference = useRef({ explore: false, sandbox: true })
  const wasPaused = useRef(false),
    wasCinematic = useRef(false)
  const [message, setMessage] = useState('')
  const s = sim.settings
  function sidebarTo(value: boolean) {
    setSidebar(value)
    if (world.current) world.current.rig.sidebar = value
  }
  function stopTour() {
    if (sim.tour) {
      sim.setSetting('cinematic', wasCinematic.current)
      sim.tour = false
      setLeg(-1)
    }
  }
  function select(id: string | null, nextShot: Shot = 'default') {
    sim.sciencePanel = false
    stopTour()
    if (narrow()) sidebarTo(false)
    setPanel(null)
    setShot(nextShot)
    world.current?.focus(id, false, nextShot)
  }
  function startTour() {
    if (tour) {
      stopTour()
      return
    }
    wasCinematic.current = s.cinematic
    sim.setSetting('cinematic', true)
    if (narrow()) sidebarTo(false)
    sim.tour = true
    sim.sciencePanel = false
    setPanel(null)
    travel(0)
  }
  function travel(index: number) {
    const i = (index + route.length) % route.length
    setLeg(i)
    setShot(route[i][1])
    world.current?.focus(route[i][0], false, route[i][1])
  }
  function toggleFlight() {
    stopTour()
    setPanel(null)
    sim.sciencePanel = false
    if (!sim.flight) {
      returning.current = sim.selected
      sidebarTo(false)
      world.current?.rig.setFlight(true)
    } else {
      sidebarTo(!narrow())
      select(returning.current)
    }
  }
  function togglePhoto() {
    stopTour()
    setPanel(null)
    sim.sciencePanel = false
    if (!sim.photo) {
      prePhoto.current = { orbits: s.orbits, trails: s.trails, cinematic: s.cinematic }
      sim.assignSettings({ orbits: false, trails: false, cinematic: false })
    } else sim.assignSettings(prePhoto.current)
    sim.photo = !sim.photo
    sim.hideUi = false
    setMessage('')
  }
  function hide() {
    sim.hideUi = !sim.hideUi
    setMessage('')
  }
  async function capture() {
    try {
      const filename = await world.current!.capture()
      if (!sim.hideUi) setMessage('PNG ready · ' + filename)
    } catch {
      setMessage('Could not export this frame. Try a lower graphics preset.')
    }
  }
  function setDate(days: number, byDate: boolean) {
    sim.setDays(days)
    sim.setSetting('ephemeris', byDate)
    closePanel()
    if (!sim.flight) world.current?.focus(sim.selected, true, world.current.rig.shot)
  }
  function openLab(tab: 'files' | 'science') {
    select(null)
    sim.sciencePanel = true
    setPanel(tab)
  }
  function edit(id?: string, duplicate = false) {
    stopTour()
    draft.current = { id, duplicate, auto: s.cinematic }
    wasPaused.current = sim.paused
    sim.setSetting('cinematic', false)
    sim.editing = true
    sim.placementSpan = fitSpan(sim.sandbox.bodies)
    sim.sciencePanel = false
    sim.paused = true
    setMessage('')
    world.current?.focus(null, true)
    setPanel('editor')
  }
  function change(key: keyof Settings, value: string | boolean) {
    if (key === 'cinematic') stopTour()
    sim.setSetting(key, value as Settings[typeof key])
    if (key === 'realistic') world.current?.focus(sim.selected, true, world.current.rig.shot)
  }
  function rate(index: number) {
    if (sim.speeds[index]) sim.setRate(sim.speeds[index])
  }
  function pause() {
    sim.paused = !sim.paused
  }
  function reset() {
    sim.reset()
    select(null)
    setMessage(lab ? 'Scenario restarted' : 'Simulation reset')
  }
  function mode(m: Mode) {
    if (sim.mode === m) return
    stopTour()
    trailPreference.current[sim.mode] = s.trails
    sim.mode = m
    sim.paused = false
    sim.setSetting('trails', trailPreference.current[m])
    sidebarTo(true)
    select(null)
    if (narrow() && sim.inLab) sidebarTo(true)
  }
  function closePanel() {
    if (panel === 'editor') {
      sim.paused = wasPaused.current
      sim.editing = false
      sim.setSetting('cinematic', draft.current.auto)
      world.current?.focus(null, true)
    }
    sim.sciencePanel = false
    setPanel(null)
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setMessage('Fullscreen is unavailable in this browser window.')
    }
    setIsFullscreen(!!document.fullscreenElement)
  }
  function preset(id: string) {
    sim.loadScenario(id)
    sim.paused = false
    select(null)
    setMessage(scenarios.find((p) => p.id === id)!.description)
  }
  const callback = useRef({ select, stopTour })
  callback.current = { select, stopTour }
  useEffect(() => {
    const onFullscreen = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])
  useEffect(() => {
    return sim.subscribe('notice', () => {
      if (sim.getNoticeSnapshot().dateWarning) {
        sim.dateWarning = false
        setMessage('Outside 1800–2050. Continuing with illustrative positions.')
      }
    })
  }, [sim])
  useEffect(() => {
    try {
      const instance = new World(canvas.current!, overlay.current!, sim, {
        progress: (count, total) => setProgress(count + ' / ' + total),
        ready: () => setReady(true),
        pick: (id) => callback.current.select(id),
        manual: () => callback.current.stopTour(),
        fail: () => setError(true),
      })
      instance.rig.sidebar = !narrow()
      world.current = instance
      const mq = matchMedia('(max-width:879px)')
      const resize = () => sidebarTo(!mq.matches)
      mq.addEventListener('change', resize)
      return () => {
        mq.removeEventListener('change', resize)
        instance.dispose()
        world.current = null
      }
    } catch (e) {
      console.error(e)
      setError(true)
    }
  }, [sim])
  useEffect(() => {
    if (!tour) return
    const handle = setTimeout(() => {
      if (leg + 1 >= route.length) select(null)
      else travel(leg + 1)
    }, 9000)
    return () => clearTimeout(handle)
  }, [leg])
  useEffect(() => {
    if (!message) return
    const handle = setTimeout(() => setMessage(''), 3600)
    return () => clearTimeout(handle)
  }, [message])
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
        else if (narrow() && sidebar) sidebarTo(false)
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
      if (k === 't' && !lab) {
        stopTour()
        setPanel('calendar')
        return
      }
      if (sim.flight && ![' ', 'f', '[', ']', 'home'].includes(k)) return
      switch (e.key.toLowerCase()) {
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
          change('orbits', !s.orbits)
          break
        case 'l':
          change('labels', !s.labels)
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
          if (!lab) {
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
  return (
    <main className={selected ? 'focused' : ''}>
      <canvas
        ref={canvas}
        onClick={() => {
          if (sim.photo && sim.hideUi) hide()
        }}
        aria-label="Interactive 3D solar system. Drag to rotate, scroll to zoom, right drag to pan."
      />
      <div className="markers" ref={overlay} />
      {!editing && !photo && (
        <>
          <header>
            <div className="brand">
              <img src={publicAssetUrl('orbital.svg')} alt="" />
              ORBITAL<sup>2.0</sup>
            </div>
            <nav>
              <button aria-pressed={!lab} onClick={() => mode('explore')}>
                <Compass />
                Explore
              </button>
              <button aria-pressed={lab} onClick={() => mode('sandbox')}>
                <Boxes />
                Sandbox
              </button>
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
          {tour && (
            <div className="route glass">
              <IconButton title="Previous view" onClick={() => travel(leg - 1)}>
                <ChevronLeft />
              </IconButton>
              <span>
                <b>
                  {leg + 1} / {route.length}
                </b>{' '}
                {route[leg][2]}
              </span>
              <IconButton title="Next view" onClick={() => travel(leg + 1)}>
                <ChevronRight />
              </IconButton>
            </div>
          )}
          {flight && world.current ? (
            <FlightTools sim={sim} world={world.current} close={toggleFlight} />
          ) : sidebar ? (
            <Library
              key={modeValue}
              sim={sim}
              select={select}
              collapse={() => sidebarTo(false)}
              preset={preset}
              add={() => edit()}
              open={openLab}
            />
          ) : (
            <IconButton
              title="Show sidebar"
              className="open-sidebar glass"
              onClick={() => sidebarTo(true)}
            >
              {narrow() ? (
                <>
                  <Menu />
                  <span>{lab ? 'Scenarios' : 'Bodies'}</span>
                </>
              ) : (
                <PanelLeftOpen />
              )}
            </IconButton>
          )}
          {!selected && !flight && !sciencePanel && (
            <ViewTools sim={sim} world={world} select={select} change={change} />
          )}
          {selected && (
            <Details
              sim={sim}
              select={select}
              shot={shot}
              frame={(nextShot) => select(sim.selected, nextShot)}
              edit={edit}
              remove={(id) => {
                sim.removeBody(id)
                select(null)
              }}
            />
          )}
          <button
            className="help"
            title="Controls and keyboard shortcuts (?)"
            onClick={() => {
              sim.sciencePanel = false
              setPanel('help')
            }}
          >
            <Keyboard size={18} />
            <span>Controls</span>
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
          <StatusBar
            sim={sim}
            openSettings={() => {
              sim.sciencePanel = false
              setPanel('settings')
            }}
          />
          {panel === 'settings' && <SettingsPanel sim={sim} change={change} close={closePanel} />}
          {panel === 'help' && <Shortcuts close={closePanel} />}
          {panel === 'calendar' && <Calendar sim={sim} apply={setDate} close={closePanel} />}
          {(panel === 'science' || panel === 'files') && (
            <LabPanel
              key={panel}
              tab={panel}
              sim={sim}
              close={closePanel}
              loaded={(name) => {
                select(null)
                setMessage(name + ' loaded')
              }}
            />
          )}
        </>
      )}
      {photo && !hideUi && world.current && (
        <PhotoTools
          world={world.current}
          sim={sim}
          close={togglePhoto}
          capture={capture}
          hide={hide}
          pause={pause}
        />
      )}
      {panel === 'editor' && world.current && (
        <Editor
          sim={sim}
          world={world.current}
          sourceId={draft.current.id}
          duplicate={draft.current.duplicate}
          close={closePanel}
          done={(id) => {
            closePanel()
            select(null)
            setMessage(
              sim.sandbox.bodies.find((b) => b.id === id)?.name +
                (draft.current.id && !draft.current.duplicate ? ' updated' : ' added'),
            )
          }}
        />
      )}
      {message && (
        <div className="toast glass" role="status">
          {message}
        </div>
      )}
      {(!ready || error) && (
        <div className="loading">
          <div className="brand">
            <img src={publicAssetUrl('orbital.svg')} alt="" />
            ORBITAL
          </div>
          {error ? (
            <>
              <p>Couldn’t start the 3D view. Check that WebGL 2 is available.</p>
              <button className="primary" onClick={() => location.reload()}>
                Reload
              </button>
            </>
          ) : (
            <>
              <div className="progress" />
              <p>Preparing solar system {progress}</p>
            </>
          )}
        </div>
      )}
    </main>
  )
}
