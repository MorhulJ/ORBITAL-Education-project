import { publicAssetUrl } from './assetUrl'
import { useEffect, useReducer, useRef, useState } from 'react'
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
export default function App() {
  const [sim] = useState(() => new Simulation())
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLDivElement>(null)
  const world = useRef<World | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [sidebar, setSidebar] = useState(!narrow())
  const [progress, setProgress] = useState('')
  const [leg, setLeg] = useState(-1)
  const tour = leg >= 0
  const draft = useRef<{ id?: string; duplicate: boolean; auto: boolean }>({
    duplicate: false,
    auto: false,
  })
  const prePhoto = useRef({ orbits: true, trails: false, cinematic: false })
  const returning = useRef<string | null>(null)
  const trailPreference = useRef({ explore: false, sandbox: true })
  const wasPaused = useRef(false),
    wasCinematic = useRef(false),
    fps = useRef(0)
  const [message, setMessage] = useState('')
  const [, refresh] = useReducer((i) => i + 1, 0)
  const lab = sim.inLab,
    s = sim.settings
  function sidebarTo(value: boolean) {
    setSidebar(value)
    if (world.current) world.current.rig.sidebar = value
  }
  function stopTour() {
    if (sim.tour) {
      s.cinematic = wasCinematic.current
      sim.tour = false
      setLeg(-1)
    }
  }
  function select(id: string | null, shot: Shot = 'default') {
    sim.sciencePanel = false
    stopTour()
    if (narrow()) sidebarTo(false)
    setPanel(null)
    world.current?.focus(id, false, shot)
    refresh()
  }
  function startTour() {
    if (tour) {
      stopTour()
      return
    }
    wasCinematic.current = s.cinematic
    s.cinematic = true
    if (narrow()) sidebarTo(false)
    sim.tour = true
    sim.sciencePanel = false
    setPanel(null)
    travel(0)
  }
  function travel(index: number) {
    const i = (index + route.length) % route.length
    setLeg(i)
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
    refresh()
  }
  function togglePhoto() {
    stopTour()
    setPanel(null)
    sim.sciencePanel = false
    if (!sim.photo) {
      prePhoto.current = { orbits: s.orbits, trails: s.trails, cinematic: s.cinematic }
      s.orbits = false
      s.trails = false
      s.cinematic = false
    } else Object.assign(s, prePhoto.current)
    sim.photo = !sim.photo
    sim.hideUi = false
    setMessage('')
    refresh()
  }
  function hide() {
    sim.hideUi = !sim.hideUi
    setMessage('')
    refresh()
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
    sim.settings.ephemeris = byDate
    closePanel()
    if (!sim.flight) world.current?.focus(sim.selected, true, world.current.rig.shot)
    refresh()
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
    s.cinematic = false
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
    Object.assign(s, { [key]: value })
    if (key === 'realistic') world.current?.focus(sim.selected, true, world.current.rig.shot)
    refresh()
  }
  function rate(index: number) {
    if (sim.speeds[index]) sim.setRate(sim.speeds[index])
    refresh()
  }
  function pause() {
    sim.paused = !sim.paused
    refresh()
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
    s.trails = trailPreference.current[m]
    sidebarTo(true)
    select(null)
    if (narrow() && sim.inLab) sidebarTo(true)
  }
  function closePanel() {
    if (panel === 'editor') {
      sim.paused = wasPaused.current
      sim.editing = false
      s.cinematic = draft.current.auto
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
    refresh()
  }
  function preset(id: string) {
    sim.sandbox.load(id)
    sim.paused = false
    select(null)
    setMessage(scenarios.find((p) => p.id === id)!.description)
  }
  const callback = useRef({ select, stopTour })
  callback.current = { select, stopTour }
  useEffect(() => {
    try {
      const instance = new World(canvas.current!, overlay.current!, sim, {
        tick: (n) => {
          fps.current = n
          if (sim.dateWarning) {
            sim.dateWarning = false
            setMessage('Outside 1800–2050. Continuing with illustrative positions.')
          }
          refresh()
        },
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
    <main className={sim.selected ? 'focused' : ''}>
      <canvas
        ref={canvas}
        onClick={() => {
          if (sim.photo && sim.hideUi) hide()
        }}
        aria-label="Interactive 3D solar system. Drag to rotate, scroll to zoom, right drag to pan."
      />
      <div className="markers" ref={overlay} />
      {!sim.editing && !sim.photo && (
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
                title={sim.flight ? 'Return to orbit (G)' : 'Free flight (G)'}
                aria-pressed={sim.flight}
                onClick={toggleFlight}
              >
                <Navigation />
              </IconButton>
              <IconButton title="Photo Mode (P)" onClick={togglePhoto}>
                <Camera />
              </IconButton>
              <IconButton className="fullscreen-btn" title="Fullscreen (F)" onClick={fullscreen}>
                {document.fullscreenElement ? <Minimize /> : <Maximize />}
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
          {sim.flight && world.current ? (
            <FlightTools sim={sim} world={world.current} close={toggleFlight} update={refresh} />
          ) : sidebar ? (
            <Library
              key={sim.mode}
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
          {!sim.selected && !sim.flight && !sim.sciencePanel && (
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
                aria-pressed={s.orbits}
                onClick={() => change('orbits', !s.orbits)}
              >
                <Orbit />
              </IconButton>
              <IconButton
                title="Body labels (L)"
                aria-pressed={s.labels}
                onClick={() => change('labels', !s.labels)}
              >
                <Tags />
              </IconButton>
            </section>
          )}
          {sim.selected && (
            <Details
              sim={sim}
              select={select}
              shot={world.current?.rig.shot ?? 'default'}
              frame={(shot) => select(sim.selected, shot)}
              edit={edit}
              remove={(id) => {
                sim.sandbox.remove(id)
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
            key={'time-' + sim.mode}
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
          <div className="status">
            {s.fps && <span>{fps.current} FPS</span>}
            <button
              title="Open display settings"
              onClick={() => {
                sim.sciencePanel = false
                setPanel('settings')
              }}
            >
              {lab ? '1 Mm = 1,000 km' : s.realistic ? 'True scale' : 'Illustrated scale'}
            </button>
          </div>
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
      {sim.photo && !sim.hideUi && world.current && (
        <PhotoTools
          world={world.current}
          sim={sim}
          update={refresh}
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
