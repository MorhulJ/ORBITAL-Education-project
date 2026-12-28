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
import type { Simulation } from '../state/model'
import { useSimSelector, useSimSnapshot } from '../hooks/useSimulation'
import { bodies, AU_KM } from '../data/astronomy'
import type { Shot } from '../controls/framing'
import { kindNames, limits } from '../physics'
import { Close, IconButton, Thumb } from './Elements'
const fmt = (n: number, digits = 2) => n.toLocaleString('en-US', { maximumFractionDigits: digits })
const period = (d: number) => (d > 730 ? fmt(d / 365.256) + ' years' : fmt(d) + ' days')
function mass(value: number) {
  const [a, b] = value.toExponential(3).split('e')
  return (
    <>
      {Number(a)} × 10<sup>{Number(b)}</sup> kg
    </>
  )
}
function useSheetHeight(sim: Simulation, id: string | null) {
  const sheet = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = sheet.current
    if (!el) return
    const resize = () => {
      sim.sheetHeight = window.innerWidth < 880 ? el.offsetHeight : 0
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return () => {
      observer.disconnect()
      sim.sheetHeight = 0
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
    ['Mass', fmt(obj.mass, 5) + ' M⊕'],
    ['Radius', fmt(obj.radius) + ' Mm'],
    ['Speed', fmt(Math.hypot(...obj.velocity), 4) + ' km/s'],
  ]
  return (
    <aside ref={sheet} className={'details glass ' + (open ? 'expanded' : '')}>
      <div className="heading">
        <span className="eyebrow">
          <i style={{ background: obj.color }} />
          {kindNames[obj.kind ?? 'planet']}
        </span>
        <IconButton
          className="expand"
          title={open ? 'Collapse details' : 'Expand details'}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown /> : <ChevronUp />}
        </IconButton>
        <Close close={() => select(null)} title="Close details and return to overview" />
      </div>
      <div className="heading planet-title">
        <h1>{obj.name}</h1>
        {roster.bodies.length > 1 && (
          <>
            <IconButton title="Previous body" onClick={() => cycle(-1)}>
              <ArrowLeft size={17} />
            </IconButton>
            <IconButton title="Next body" onClick={() => cycle(1)}>
              <ArrowRight size={17} />
            </IconButton>
          </>
        )}
      </div>
      <div className="edit-tools">
        <button className="secondary" onClick={() => edit(obj.id, false)}>
          <Pencil size={14} />
          Edit body
        </button>
        <button
          className="secondary"
          disabled={roster.bodies.length >= limits.count}
          title={roster.bodies.length >= limits.count ? 'Remove a body first' : 'Duplicate body'}
          onClick={() => edit(obj.id, true)}
        >
          <Copy size={14} />
          Duplicate
        </button>
      </div>
      <div className="facts" key={id}>
        <dl>
          {data.map(([label, value]) => (
            <div key={String(label)}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <table className="lab-vectors" aria-label="Position and velocity">
          <thead>
            <tr>
              <th scope="col">Axis</th>
              <th scope="col">Position · Mm</th>
              <th scope="col">Velocity · km/s</th>
            </tr>
          </thead>
          <tbody>
            {['X', 'Y', 'Z'].map((axis, i) => (
              <tr key={axis}>
                <th scope="row">{axis}</th>
                {[obj.position[i], obj.velocity[i]].map((n, j) => (
                  <td key={j} title={String(n)}>
                    {Math.abs(n) < 0.00005 ? '0' : fmt(n, 4)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <button className="secondary wide" onClick={() => select(obj.id)}>
          <Crosshair size={16} />
          Recenter camera
        </button>
        <button className="remove wide" onClick={() => remove(obj.id)}>
          <Trash2 size={15} />
          Delete body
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
  const [open, setOpen] = useState(false)
  const sheet = useSheetHeight(sim, id)
  const p = bodies.find((b) => b.id === id)
  if (!p) return null
  const parent = bodies.find((b) => b.id === p.parent)
  const moons = bodies.filter((b) => b.parent === id)
  const shots: [Shot, string][] =
    id === 'earth'
      ? [
          ['sunrise', 'Sunrise'],
          ['night', 'Night side'],
          ['pair', 'Earth + Moon'],
        ]
      : id === 'sun'
        ? [['corona', 'Corona']]
        : id === 'saturn'
          ? [
              ['ring', 'Rings'],
              ['system', 'Moons'],
            ]
          : moons.length
            ? [
                ['horizon', 'Limb'],
                ['system', 'Moons'],
              ]
            : [
                ['horizon', 'Limb'],
                ['polar', 'Polar view'],
              ]
  const idx = bodies.findIndex((b) => b.id === id)
  function cycle(d: number) {
    select(bodies[(idx + d + bodies.length) % bodies.length].id)
  }
  const data = [
    ['Mass', mass(p.mass)],
    ['Diameter', fmt(p.diameter) + ' km'],
    ...(p.period
      ? [
          [
            parent ? 'Mean ' + parent.name + ' distance' : 'Mean Sun distance',
            parent ? fmt(p.distance * AU_KM, 0) + ' km' : fmt(p.distance, 3) + ' AU',
          ],
          ['Orbital period', period(p.period)],
        ]
      : []),
    [
      'Rotation period',
      Math.abs(p.rotation) > 48
        ? fmt(Math.abs(p.rotation) / 24) + ' days'
        : fmt(Math.abs(p.rotation)) + ' h',
    ],
    ['Axial tilt', id === 'halley' || id === 'eris' ? 'Uncertain' : fmt(p.tilt) + '°'],
    ['Gravity', fmt(p.gravity, p.gravity < 0.1 ? 6 : 3) + ' m/s²'],
    ['Mean temperature', id === 'halley' ? 'Variable' : fmt(p.temperature) + ' °C'],
    ...(p.moons !== undefined ? [['Known moons', p.moons]] : []),
  ]
  return (
    <aside ref={sheet} className={'details glass ' + (open ? 'expanded' : '')}>
      <div className="heading">
        <span className="eyebrow">
          <i style={{ background: p.color }} />
          {p.kind}
        </span>
        <IconButton
          className="expand"
          title={open ? 'Collapse details' : 'Expand details'}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown /> : <ChevronUp />}
        </IconButton>
        <Close close={() => select(null)} title="Close details and return to overview" />
      </div>
      <div className="heading planet-title">
        <h1>{p.name}</h1>
        <IconButton title="Previous body" onClick={() => cycle(-1)}>
          <ArrowLeft size={17} />
        </IconButton>
        <IconButton title="Next body" onClick={() => cycle(1)}>
          <ArrowRight size={17} />
        </IconButton>
      </div>
      <div className="shot-switch">
        <button aria-pressed={shot === 'default'} onClick={() => frame('default')}>
          Globe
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
                {b.name}
              </button>
            ))}
          </div>
        )}
        <p>{p.description}</p>
        <dl>
          {data.map(([label, value]) => (
            <div key={String(label)}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {p.id === 'sun' && <p className="note">Solar activity is an artistic simulation.</p>}
        {p.rotation < 0 && <p className="note">Rotation is retrograde.</p>}
        <button className="secondary wide" onClick={() => select(p.id)}>
          <Crosshair size={16} />
          Recenter camera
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
