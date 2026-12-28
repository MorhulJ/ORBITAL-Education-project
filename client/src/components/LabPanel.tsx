import { useState, useRef } from 'react'
import { Download, Upload, Save, Trash2, FolderOpen } from 'lucide-react'
import { STEP, measure, parseSnapshot, type ScenarioSnapshot, type Vec3 } from '../physics'
import type { Simulation } from '../state/model'
import { useSimSelector, useSimSnapshot } from '../hooks/useSimulation'
import { Close, IconButton } from './Elements'
import '../styles/sandbox.css'

const units = { kinetic: 'Kinetic', potential: 'Potential', energy: 'Mechanical' }
type Metric = keyof typeof units
function scientific(n: number) {
  return n === 0 ? '0' : n.toExponential(3).replace('e+', 'e')
}
function xyz(v: Vec3) {
  return v.map((n) => (Math.abs(n) < 0.00001 ? '0' : Number(n.toPrecision(4)))).join(', ')
}

function Science({ sim }: { sim: Simulation }) {
  const { sandbox: s } = sim
  const [metric, setMetric] = useState<Metric>('energy')
  useSimSnapshot(sim, 'telemetry')
  const overlays = useSimSnapshot(sim, 'overlays')
  const paused = useSimSelector(sim, 'playback', (p) => p.paused)
  const trails = useSimSelector(sim, 'settings', (st) => st.trails)
  const orbits = useSimSelector(sim, 'settings', (st) => st.orbits)

  const state = measure(s.bodies)
  const drift =
    s.initialEnergy !== 0 ? ((state.energy - s.initialEnergy) / Math.abs(s.initialEnergy)) * 100 : null
  const data = s.samples.map((p) => p[metric])
  if (s.samples.at(-1)?.time !== s.time) data.push(state[metric])
  // Keep tiny numerical variations visually small for a stable orbit.
  // A minimum vertical span also keeps the two axis labels distinguishable.
  const margin = Math.max(0, Math.abs(data[0]) * 0.0001 - (Math.max(...data) - Math.min(...data))) / 2
  const low = Math.min(...data) - margin,
    high = Math.max(...data) + margin
  const start = s.samples[0].time
  const age = s.time - start
  const points = data
    .map(
      (n, i) =>
        String((260 * ((s.samples[i]?.time ?? s.time) - start)) / Math.max(1, age)) +
        ',' +
        (high === low ? 27 : 51 - ((n - low) * 48) / (high - low)),
    )
    .join(' ')
  const switches = [
    ['velocity', 'Velocity vectors', '#81d5ff'],
    ['acceleration', 'Acceleration vectors', '#ef9f88'],
    ['center', 'Center of mass', '#ffc071'],
    ['trails', 'Trails · solid'],
    ['orbits', 'Predictions · dashed'],
  ] as const
  return (
    <>
      <div className="lab-caption">
        <span>
          {s.bodies.length} {s.bodies.length === 1 ? 'body' : 'bodies'}
        </span>
        <span>
          Step {Number((STEP / s.substeps).toPrecision(4))} s {s.substeps > 1 ? '× ' + s.substeps : ''}
        </span>
      </div>
      <dl className="lab-metrics">
        {(Object.keys(units) as Metric[]).map((k) => (
          <div key={k}>
            <dt>{units[k]} energy</dt>
            <dd>{scientific(state[k])} J</dd>
          </div>
        ))}
        <div>
          <dt>Energy drift</dt>
          <dd title="Signed change relative to absolute starting energy">
            {drift === null ? 'Undefined' : drift === 0 ? '0%' : Number(drift.toPrecision(3)) + '%'}
          </dd>
        </div>
      </dl>
      <div className="choice">
        {(Object.keys(units) as Metric[]).map((k) => (
          <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>
            {units[k]}
          </button>
        ))}
      </div>
      <div className="lab-chart">
        <div className="lab-caption">
          <span>{high.toPrecision(6)} J</span>
          <span>{age ? 'Last ' + age.toLocaleString('en-US') + ' s' : 'Start'}</span>
        </div>
        <svg viewBox="0 0 260 54" role="img" aria-label={units[metric] + ' energy over time, in joules'}>
          <path d="M0 3H260 M0 27H260 M0 51H260" stroke="#8598b343" strokeDasharray="3 4" />
          {data.length > 1 ? (
            <polyline points={points} fill="none" stroke="var(--gold)" strokeWidth="1.5" />
          ) : (
            <circle cx="2" cy="27" r="2" fill="var(--gold)" />
          )}
        </svg>
        <div className="lab-caption">
          <span>{low.toPrecision(6)} J</span>
          <span>{paused ? 'Paused' : 'Now'}</span>
        </div>
      </div>
      <dl className="lab-metrics lab-magnitude">
        <div title={'XYZ in kg·m/s (' + xyz(state.momentum) + ')'}>
          <dt>Linear |p|</dt>
          <dd>{scientific(Math.hypot(...state.momentum))} kg·m/s</dd>
        </div>
        <div title={'XYZ in kg·m²/s (' + xyz(state.angular) + ')'}>
          <dt>Angular |L|</dt>
          <dd>{scientific(Math.hypot(...state.angular))} kg·m²/s</dd>
        </div>
        <div>
          <dt>Center of mass · XYZ (Mm)</dt>
          <dd>{s.bodies.length ? '(' + xyz(state.center) + ')' : 'Undefined'}</dd>
        </div>
      </dl>
      <h3>Scene overlays</h3>
      {switches.map(([key, label, color]) => {
        const checked = key === 'trails' ? trails : key === 'orbits' ? orbits : overlays[key]
        return (
          <button
            className="switch"
            key={key}
            role="switch"
            aria-checked={checked}
            onClick={() => {
              if (key === 'trails' || key === 'orbits') sim.setSetting(key, !checked)
              else sim.setOverlay(key, !checked)
            }}
          >
            <span style={{ color }}>{label}</span>
            <i />
          </button>
        )
      })}
      <p className="note">
        Energy drift includes collision losses. Loading or editing a system resets the reference energy.
      </p>
    </>
  )
}

const STORE = 'orbital.systems.v1'
function readSaved(): ScenarioSnapshot[] {
  const data = JSON.parse(localStorage.getItem(STORE) ?? '[]')
  if (!Array.isArray(data)) throw new Error('Cannot read the saved systems.')
  return data.map(parseSnapshot)
}
function Files({ sim, loaded }: { sim: Simulation; loaded: (name: string) => void }) {
  const [name, setName] = useState(sim.sandbox.scenarioName)
  const file = useRef<HTMLInputElement>(null)
  const [saved, setSaved] = useState<ScenarioSnapshot[] | null>(() => {
    try {
      return readSaved()
    } catch {
      return null
    }
  })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [remove, setRemove] = useState('')
  function run(action: () => void) {
    setMessage('')
    setError('')
    setRemove('')
    try {
      action()
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? 'The file is not valid JSON. Choose an exported ORBITAL system.'
          : (e as Error).message,
      )
    }
  }
  function save(all: ScenarioSnapshot[]) {
    localStorage.setItem(STORE, JSON.stringify(all))
    setSaved(all)
  }
  function restore(record: ScenarioSnapshot) {
    sim.restoreScenario(record)
    setName(record.name)
    loaded(record.name)
  }
  function exportFile() {
    const data = sim.sandbox.snapshot(name)
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = data.name.replace(/[^\w-]+/g, '-') + '.orbital.json'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <>
      <p className="note">
        Capture current positions and velocities. Restoring a system starts a new clock.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(() => {
            const data = sim.sandbox.snapshot(name)
            const all = readSaved().filter((d) => d.name !== data.name)
            save([data, ...all])
            setMessage('Saved on this device.')
          })
        }}
      >
        <div className="grid">
          <label>
            System name
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setMessage('')
              }}
              maxLength={48}
              required
            />
          </label>
        </div>
        <button className="primary wide" disabled={!saved}>
          <Save size={16} />
          {saved?.some((r) => r.name === name.trim()) ? 'Replace saved system' : 'Save locally'}
        </button>
      </form>
      <div className="lab-suggestions">
        <button className="secondary" onClick={() => run(exportFile)}>
          <Download size={15} />
          Export JSON
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="System JSON"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            if (f.size > 100000) {
              setError('Choose a system file under 100 kB.')
              return
            }
            try {
              const text = await f.text()
              if (file.current) run(() => restore(parseSnapshot(JSON.parse(text))))
            } catch {
              setError('Could not read this file.')
            }
          }}
        />
        <button className="secondary" onClick={() => file.current?.click()}>
          <Upload size={15} />
          Import JSON
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <h3>On this device</h3>
      {!saved ? (
        <p className="note">Local storage is unavailable. Use JSON files to keep your systems.</p>
      ) : !saved.length ? (
        <p className="empty">No saved systems yet.</p>
      ) : (
        saved.map((r) => (
          <div className="lab-saved" key={r.name}>
            <button
              className="lab-restore"
              title={'Restore ' + r.name}
              onClick={() => run(() => restore(r))}
            >
              <FolderOpen size={16} />
              <span>
                {r.name}
                <small>
                  {r.bodies.length} {r.bodies.length === 1 ? 'body' : 'bodies'}
                </small>
              </span>
            </button>
            {remove === r.name ? (
              <button
                className="remove"
                onClick={() => run(() => save(readSaved().filter((s) => s.name !== r.name)))}
              >
                Delete?
              </button>
            ) : (
              <IconButton title={'Delete ' + r.name} onClick={() => setRemove(r.name)}>
                <Trash2 size={16} />
              </IconButton>
            )}
          </div>
        ))
      )}
    </>
  )
}

export function LabPanel({
  sim,
  tab,
  close,
  loaded,
}: {
  sim: Simulation
  tab: 'science' | 'files'
  close: () => void
  loaded: (name: string) => void
}) {
  const title = tab === 'science' ? 'Measurements' : 'Saved systems'
  return (
    <section className="glass lab-panel" aria-label={title}>
      <div className="heading">
        <h2>{title}</h2>
        <Close close={close} />
      </div>
      <div className="lab-scroll">
        {tab === 'science' ? <Science sim={sim} /> : <Files sim={sim} loaded={loaded} />}
      </div>
    </section>
  )
}
