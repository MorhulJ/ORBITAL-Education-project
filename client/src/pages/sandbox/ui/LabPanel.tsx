import { useState, useRef } from 'react'
import { Download, Upload, Save, Trash2, FolderOpen } from 'lucide-react'
import { STEP, measure, parseSnapshot, type ScenarioSnapshot, type Vec3 } from '@/shared/lib/physics'
import type { Simulation } from '@/entities/simulation'
import { useSimSelector, useSimSnapshot } from '@/entities/simulation/react'
import { formatMessage, formatNumber, pluralize, translateError } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { Close, IconButton } from '@/shared/ui'
import './sandbox.css'

type Metric = 'kinetic' | 'potential' | 'energy'
function scientific(n: number) {
  return n === 0 ? '0' : n.toExponential(3).replace('e+', 'e')
}
function xyz(v: Vec3) {
  return v.map((n) => (Math.abs(n) < 0.00001 ? '0' : Number(n.toPrecision(4)))).join(', ')
}

function Science({ sim }: { sim: Simulation }) {
  const { locale, t } = useI18n()
  const { sandbox: s } = sim
  const [metric, setMetric] = useState<Metric>('energy')
  useSimSnapshot(sim, 'telemetry')
  const overlays = useSimSnapshot(sim, 'overlays')
  const paused = useSimSelector(sim, 'playback', (p) => p.paused)
  const trails = useSimSelector(sim, 'settings', (st) => st.trails)
  const orbits = useSimSelector(sim, 'settings', (st) => st.orbits)

  const units: Record<Metric, string> = {
    kinetic: t.lab.kinetic,
    potential: t.lab.potential,
    energy: t.lab.energy,
  }
  const state = measure(s.bodies)
  const drift =
    s.initialEnergy !== 0 ? ((state.energy - s.initialEnergy) / Math.abs(s.initialEnergy)) * 100 : null
  const data = s.samples.map((p) => p[metric])
  if (s.samples.at(-1)?.time !== s.time) data.push(state[metric])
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
    ['velocity', t.lab.overlayVelocity, '#81d5ff'],
    ['acceleration', t.lab.overlayAcceleration, '#ef9f88'],
    ['center', t.lab.overlayCenter, '#ffc071'],
    ['trails', t.lab.overlayTrails],
    ['orbits', t.lab.overlayOrbits],
  ] as const
  const bodyLabel = pluralize(locale, s.bodies.length, t.plurals.body)
  return (
    <>
      <div className="lab-caption">
        <span>
          {s.bodies.length} {bodyLabel}
        </span>
        <span>
          {formatMessage(t.lab.step, { step: Number((STEP / s.substeps).toPrecision(4)) })}{' '}
          {s.substeps > 1 ? '× ' + s.substeps : ''}
        </span>
      </div>
      <dl className="lab-metrics">
        {(Object.keys(units) as Metric[]).map((k) => (
          <div key={k}>
            <dt>{formatMessage(t.lab.energySuffix, { metric: units[k] })}</dt>
            <dd>
              {scientific(state[k])} {t.units.j}
            </dd>
          </div>
        ))}
        <div>
          <dt>{t.lab.energyDrift}</dt>
          <dd title={t.lab.driftTitle}>
            {drift === null ? t.lab.undefined : drift === 0 ? '0%' : Number(drift.toPrecision(3)) + '%'}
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
          <span>
            {high.toPrecision(6)} {t.units.j}
          </span>
          <span>
            {age ? formatMessage(t.lab.lastSeconds, { age: formatNumber(locale, age) }) : t.lab.start}
          </span>
        </div>
        <svg
          viewBox="0 0 260 54"
          role="img"
          aria-label={formatMessage(t.lab.chartAria, { metric: units[metric] })}
        >
          <path d="M0 3H260 M0 27H260 M0 51H260" stroke="#8598b343" strokeDasharray="3 4" />
          {data.length > 1 ? (
            <polyline points={points} fill="none" stroke="var(--gold)" strokeWidth="1.5" />
          ) : (
            <circle cx="2" cy="27" r="2" fill="var(--gold)" />
          )}
        </svg>
        <div className="lab-caption">
          <span>
            {low.toPrecision(6)} {t.units.j}
          </span>
          <span>{paused ? t.lab.paused : t.lab.now}</span>
        </div>
      </div>
      <dl className="lab-metrics lab-magnitude">
        <div title={'XYZ (' + t.units.kgms + '): ' + xyz(state.momentum)}>
          <dt>{t.lab.linearMomentum}</dt>
          <dd>
            {scientific(Math.hypot(...state.momentum))} {t.units.kgms}
          </dd>
        </div>
        <div title={'XYZ (' + t.units.kgm2s + '): ' + xyz(state.angular)}>
          <dt>{t.lab.angularMomentum}</dt>
          <dd>
            {scientific(Math.hypot(...state.angular))} {t.units.kgm2s}
          </dd>
        </div>
        <div>
          <dt>{t.lab.centerOfMass}</dt>
          <dd>{s.bodies.length ? '(' + xyz(state.center) + ')' : t.lab.undefined}</dd>
        </div>
      </dl>
      <h3>{t.lab.sceneOverlays}</h3>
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
      <p className="note">{t.lab.energyNote}</p>
    </>
  )
}

const STORE = 'orbital.systems.v1'
function readSaved(): ScenarioSnapshot[] {
  const data: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]')
  if (!Array.isArray(data)) throw new Error('Cannot read the saved systems.')
  return data.map(parseSnapshot)
}
function Files({ sim, loaded }: { sim: Simulation; loaded: (name: string) => void }) {
  const { locale, t } = useI18n()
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
        e instanceof SyntaxError ? t.lab.invalidJson : translateError(locale, (e as Error).message),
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
      <p className="note">{t.lab.filesNote}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(() => {
            const data = sim.sandbox.snapshot(name)
            const all = readSaved().filter((d) => d.name !== data.name)
            save([data, ...all])
            setMessage(t.lab.savedToast)
          })
        }}
      >
        <div className="grid">
          <label>
            {t.lab.systemName}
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
          {saved?.some((r) => r.name === name.trim()) ? t.lab.replaceSaved : t.lab.saveLocally}
        </button>
      </form>
      <div className="lab-suggestions">
        <button className="secondary" onClick={() => run(exportFile)}>
          <Download size={15} />
          {t.lab.exportJson}
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label={t.lab.systemJsonAria}
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            if (f.size > 100000) {
              setError(t.lab.fileTooLarge)
              return
            }
            void f
              .text()
              .then((text) => {
                if (file.current) run(() => restore(parseSnapshot(JSON.parse(text))))
              })
              .catch(() => setError(t.lab.fileReadError))
          }}
        />
        <button className="secondary" onClick={() => file.current?.click()}>
          <Upload size={15} />
          {t.lab.importJson}
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <h3>{t.lab.savedOnDevice}</h3>
      {!saved ? (
        <p className="note">{t.lab.storageUnavailable}</p>
      ) : !saved.length ? (
        <p className="empty">{t.lab.noSavedSystems}</p>
      ) : (
        saved.map((r) => (
          <div className="lab-saved" key={r.name}>
            <button
              className="lab-restore"
              title={formatMessage(t.lab.restorePrefix, { name: r.name })}
              onClick={() => run(() => restore(r))}
            >
              <FolderOpen size={16} />
              <span>
                {r.name}
                <small>
                  {r.bodies.length} {pluralize(locale, r.bodies.length, t.plurals.body)}
                </small>
              </span>
            </button>
            {remove === r.name ? (
              <button
                className="remove"
                onClick={() => run(() => save(readSaved().filter((s) => s.name !== r.name)))}
              >
                {t.lab.confirmDelete}
              </button>
            ) : (
              <IconButton
                title={formatMessage(t.lab.deletePrefix, { name: r.name })}
                onClick={() => setRemove(r.name)}
              >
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
  const { t } = useI18n()
  const title = tab === 'science' ? t.lab.measurementsTitle : t.lab.savedTitle
  return (
    <section className="glass lab-panel" aria-label={title}>
      <div className="heading">
        <h2>{title}</h2>
        <Close close={close} title={t.shortcuts.close} />
      </div>
      <div className="lab-scroll">
        {tab === 'science' ? <Science sim={sim} /> : <Files sim={sim} loaded={loaded} />}
      </div>
    </section>
  )
}
