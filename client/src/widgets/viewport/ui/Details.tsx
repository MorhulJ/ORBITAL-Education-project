import {
  ArrowLeft,
  ArrowRight,
  Trash2,
  Copy,
  Pencil,
  Crosshair,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { useState, useRef, useLayoutEffect } from 'react'
import type { Simulation } from '@/entities/simulation'
import { useSimSelector, useSimSnapshot } from '@/entities/simulation/react'
import { bodies, AU_KM } from '@/shared/lib/astronomy'
import type { Shot } from '../lib/controls/framing'
import { limits } from '@/shared/lib/physics'
import {
  bodyDescription,
  bodyKind,
  bodyName,
  formatMessage,
  formatNumber,
  sandboxKindName,
} from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { Close, IconButton, Thumb } from '@/shared/ui'

function useSheetHeight(sim: Simulation, id: string | null) {
  const sheet = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = sheet.current
    if (!el) return
    const resize = () => {
      sim.setControl('sheetHeight', window.innerWidth < 880 ? el.offsetHeight : 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return () => {
      observer.disconnect()
      sim.setControl('sheetHeight', 0)
    }
  }, [sim, id])
  return sheet
}

function SandboxDetails({
  sim,
  id,
  select,
  remove,
  edit,
}: {
  sim: Simulation
  id: string
  select: (id: string | null) => void
  remove: (id: string) => void
  edit: (id: string, duplicate: boolean) => void
}) {
  const { locale, t } = useI18n()
  const fmt = (n: number, digits = 2) => formatNumber(locale, n, { maximumFractionDigits: digits })
  const [open, setOpen] = useState(false)
  useSimSnapshot(sim, 'telemetry')
  const roster = useSimSnapshot(sim, 'roster')
  const sheet = useSheetHeight(sim, id)
  const list = sim.sandbox.bodies
  const obj = list.find((b) => b.id === id)
  if (!obj) return null
  const idx = list.findIndex((b) => b.id === id)
  function cycle(d: number) {
    select(list[(idx + d + list.length) % list.length].id)
  }
  const data = [
    [t.details.mass, fmt(obj.mass, 5) + ' ' + t.units.earthMass],
    [t.details.radius, fmt(obj.radius) + ' ' + t.units.mm],
    [t.details.speed, fmt(Math.hypot(...obj.velocity), 4) + ' ' + t.units.kms],
  ]
  return (
    <aside ref={sheet} className={'details glass ' + (open ? 'expanded' : '')}>
      <div className="heading">
        <span className="eyebrow">
          <i style={{ background: obj.color }} />
          {sandboxKindName(locale, obj.kind ?? 'planet')}
        </span>
        <IconButton
          className="expand"
          aria-expanded={open}
          title={open ? t.details.collapse : t.details.expand}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown /> : <ChevronUp />}
        </IconButton>
        <Close close={() => select(null)} title={t.details.closeAndOverview} />
      </div>
      <div className="heading planet-title">
        <h1>{obj.name}</h1>
        {roster.bodies.length > 1 && (
          <>
            <IconButton title={t.details.previousBody} onClick={() => cycle(-1)}>
              <ArrowLeft size={17} />
            </IconButton>
            <IconButton title={t.details.nextBody} onClick={() => cycle(1)}>
              <ArrowRight size={17} />
            </IconButton>
          </>
        )}
      </div>
      <div className="edit-tools">
        <button className="secondary" onClick={() => edit(obj.id, false)}>
          <Pencil size={14} />
          {t.details.editBody}
        </button>
        <button
          className="secondary"
          disabled={roster.bodies.length >= limits.count}
          title={roster.bodies.length >= limits.count ? t.details.removeBodyFirst : t.details.duplicate}
          onClick={() => edit(obj.id, true)}
        >
          <Copy size={14} />
          {t.details.duplicate}
        </button>
      </div>
      <div className="facts" key={id}>
        <dl>
          {data.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <table className="lab-vectors" aria-label={t.details.vectorsAria}>
          <thead>
            <tr>
              <th scope="col">{t.details.axis}</th>
              <th scope="col">{t.details.positionMm}</th>
              <th scope="col">{t.details.velocityKms}</th>
            </tr>
          </thead>
          <tbody>
            {['X', 'Y', 'Z'].map((axis, i) => (
              <tr key={axis}>
                <th scope="row">{axis}</th>
                {[obj.position[i], obj.velocity[i]].map((n, j) => (
                  <td
                    key={j}
                    title={formatNumber(locale, n, { maximumSignificantDigits: 17, useGrouping: false })}
                  >
                    {Math.abs(n) < 0.00005 ? '0' : fmt(n, 4)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <button className="secondary wide" onClick={() => select(obj.id)}>
          <Crosshair size={16} />
          {t.details.recenter}
        </button>
        <button className="remove wide" onClick={() => remove(obj.id)}>
          <Trash2 size={15} />
          {t.details.deleteBody}
        </button>
      </div>
    </aside>
  )
}

function ExploreDetails({
  sim,
  id,
  select,
  frame,
  shot,
}: {
  sim: Simulation
  id: string
  select: (id: string | null) => void
  frame: (shot: Shot) => void
  shot: Shot
}) {
  const { locale, t } = useI18n()
  const fmt = (n: number, digits = 2) => formatNumber(locale, n, { maximumFractionDigits: digits })
  const period = (d: number) =>
    d > 730
      ? formatMessage(t.details.years, { value: fmt(d / 365.256) })
      : formatMessage(t.details.days, { value: fmt(d) })
  const mass = (value: number) => {
    const [a, b] = value.toExponential(3).split('e')
    return (
      <>
        {formatNumber(locale, Number(a), { maximumFractionDigits: 3 })} × 10<sup>{Number(b)}</sup>{' '}
        {t.units.kg}
      </>
    )
  }
  const [open, setOpen] = useState(false)
  const sheet = useSheetHeight(sim, id)
  const p = bodies.find((b) => b.id === id)
  if (!p) return null
  const parent = bodies.find((b) => b.id === p.parent)
  const moons = bodies.filter((b) => b.parent === id)
  const shots: [Shot, string][] =
    id === 'earth'
      ? [
          ['sunrise', t.details.shots.sunrise],
          ['night', t.details.shots.night],
          ['pair', t.details.shots.pair],
        ]
      : id === 'sun'
        ? [['corona', t.details.shots.corona]]
        : id === 'saturn'
          ? [
              ['ring', t.details.shots.ring],
              ['system', t.details.shots.system],
            ]
          : moons.length
            ? [
                ['horizon', t.details.shots.horizon],
                ['system', t.details.shots.system],
              ]
            : [
                ['horizon', t.details.shots.horizon],
                ['polar', t.details.shots.polar],
              ]
  const idx = bodies.findIndex((b) => b.id === id)
  function cycle(d: number) {
    select(bodies[(idx + d + bodies.length) % bodies.length].id)
  }
  const data: [string, React.ReactNode][] = [
    [t.details.mass, mass(p.mass)],
    [t.details.diameter, fmt(p.diameter) + ' ' + t.units.km],
    ...(p.period
      ? ([
          [
            parent
              ? formatMessage(t.details.meanParentDistance, {
                  name: bodyName(locale, parent.id, parent.name),
                })
              : t.details.meanSunDistance,
            parent
              ? fmt(p.distance * AU_KM, 0) + ' ' + t.units.km
              : fmt(p.distance, 3) + ' ' + t.units.au,
          ],
          [t.details.orbitalPeriod, period(p.period)],
        ] satisfies [string, string][])
      : []),
    [
      t.details.rotationPeriod,
      Math.abs(p.rotation) > 48
        ? formatMessage(t.details.days, { value: fmt(Math.abs(p.rotation) / 24) })
        : formatMessage(t.details.hours, { value: fmt(Math.abs(p.rotation)) }),
    ],
    [t.details.axialTilt, id === 'halley' || id === 'eris' ? t.details.uncertain : fmt(p.tilt) + '°'],
    [t.details.gravity, fmt(p.gravity, p.gravity < 0.1 ? 6 : 3) + ' ' + t.units.ms2],
    [t.details.meanTemperature, id === 'halley' ? t.details.variable : fmt(p.temperature) + ' °C'],
    ...(p.moons !== undefined
      ? ([[t.details.knownMoons, fmt(p.moons, 0)]] satisfies [string, string][])
      : []),
  ]
  return (
    <aside ref={sheet} className={'details glass ' + (open ? 'expanded' : '')}>
      <div className="heading">
        <span className="eyebrow">
          <i style={{ background: p.color }} />
          {bodyKind(locale, p.kind)}
        </span>
        <IconButton
          className="expand"
          aria-expanded={open}
          title={open ? t.details.collapse : t.details.expand}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown /> : <ChevronUp />}
        </IconButton>
        <Close close={() => select(null)} title={t.details.closeAndOverview} />
      </div>
      <div className="heading planet-title">
        <h1>{bodyName(locale, p.id, p.name)}</h1>
        <IconButton title={t.details.previousBody} onClick={() => cycle(-1)}>
          <ArrowLeft size={17} />
        </IconButton>
        <IconButton title={t.details.nextBody} onClick={() => cycle(1)}>
          <ArrowRight size={17} />
        </IconButton>
      </div>
      <div className="shot-switch">
        <button aria-pressed={shot === 'default'} onClick={() => frame('default')}>
          {t.details.globe}
        </button>
        {shots.map(([view, name]) => (
          <button key={view} aria-pressed={shot === view} onClick={() => frame(view)}>
            {name}
          </button>
        ))}
      </div>
      <div className="facts" key={id}>
        {(parent || moons.length > 0) && (
          <div className="related">
            {(parent ? [parent] : moons).map((b) => (
              <button key={b.id} onClick={() => select(b.id)}>
                <Thumb id={b.id} />
                {bodyName(locale, b.id, b.name)}
              </button>
            ))}
          </div>
        )}
        <p>{bodyDescription(locale, p.id, p.description)}</p>
        <dl>
          {data.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {p.id === 'sun' && <p className="note">{t.details.sunNote}</p>}
        {p.rotation < 0 && <p className="note">{t.details.retrogradeNote}</p>}
        <button className="secondary wide" onClick={() => select(p.id)}>
          <Crosshair size={16} />
          {t.details.recenter}
        </button>
      </div>
    </aside>
  )
}

export function Details({
  sim,
  select,
  remove,
  edit,
  frame,
  shot,
}: {
  sim: Simulation
  select: (id: string | null) => void
  remove: (id: string) => void
  edit: (id: string, duplicate: boolean) => void
  frame: (shot: Shot) => void
  shot: Shot
}) {
  const id = useSimSelector(sim, 'shell', (s) => s.selected)
  const inLab = useSimSelector(sim, 'shell', (s) => s.inLab)
  if (!id) return null
  return inLab ? (
    <SandboxDetails sim={sim} id={id} select={select} remove={remove} edit={edit} />
  ) : (
    <ExploreDetails sim={sim} id={id} select={select} frame={frame} shot={shot} />
  )
}
