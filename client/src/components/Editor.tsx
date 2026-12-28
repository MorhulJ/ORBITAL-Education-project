import { useLayoutEffect, useMemo, useState, type PointerEvent } from 'react'
import { Orbit, MoveUpRight, Crosshair, Navigation } from 'lucide-react'
import {
  type Body,
  type Kind,
  kindNames,
  limits,
  suggestBody,
  suggestVelocity,
  type Vec3,
} from '../physics'
import { copyBody, validateBody, inputBounds } from '../physics/model'
import type { Simulation } from '../state/model'
import type { World } from '../scene/world'
import { Close } from './Elements'
import { Placement } from './Placement'
import { fitSpan } from '../controls/framing'
import { planePoint, velocityScale as arrowScale } from '../controls/placement'
import { balancedLaunch, outerPlacement } from '../physics/launch'
import '../styles/sandbox.css'

const kinds: Record<Kind, [number, number, string]> = {
  planet: [0.5, 4, '#58d6b7'],
  gas: [95, 11, '#e8ad74'],
  star: [320, 15, '#ffb65c'],
  asteroid: [0.0001, 1.8, '#b49686'],
  comet: [0.002, 2.4, '#96e6ff'],
}

type VectorKey = 'position' | 'velocity'
function startDraft(sim: Simulation, sourceId?: string, duplicate?: boolean): Body {
  const source = sim.sandbox.bodies.find((b) => b.id === sourceId)
  if (!source) return suggestBody(sim.sandbox)
  const body = copyBody(source)
  if (duplicate) {
    body.id = suggestBody(sim.sandbox).id
    body.name = body.name.slice(0, 27) + ' copy'
    // Keep the copied velocity. Offset by more than two radii to avoid instant contact.
    body.position[2] += (body.position[2] > 0 ? -1 : 1) * (body.radius * 2 + 5)
  }
  return body
}

export function Editor({
  sim,
  world,
  sourceId,
  duplicate = false,
  close,
  done,
}: {
  sim: Simulation
  world: World
  sourceId?: string
  duplicate?: boolean
  close: () => void
  done: (id: string) => void
}) {
  const sandbox = sim.sandbox
  const editing = !!sourceId && !duplicate
  const original = editing ? sandbox.bodies.find((b) => b.id === sourceId) : undefined
  const [input, setDraft] = useState(() => startDraft(sim, sourceId, duplicate))
  const [named, setNamed] = useState(false)
  const [assisted, setAssisted] = useState(false)
  const launch = useMemo(() => {
    if (!assisted) return null
    try {
      return balancedLaunch(sandbox.bodies, input)
    } catch (err) {
      return (err as Error).message
    }
  }, [assisted, input, sandbox])
  const plan = launch && typeof launch !== 'string' ? launch : null
  const draft = plan?.body ?? input
  const unavailable = typeof launch === 'string' ? launch : ''
  const [raw, setRaw] = useState<Record<string, string>>({})
  const [tool, setTool] = useState<VectorKey>('position')
  const [error, setError] = useState('')
  const others = sandbox.bodies.filter((b) => b.id !== draft.id)
  const [primaryId, setPrimaryId] = useState(() => others.slice().sort((a, b) => b.mass - a.mass)[0]?.id)
  const primary = others.find((b) => b.id === primaryId)
  const contact = others.find(
    (b) => Math.hypot(...b.position.map((n, i) => n - draft.position[i])) <= b.radius + draft.radius,
  )
  const title = editing ? 'Edit body' : duplicate ? 'Duplicate body' : 'Create body'
  useLayoutEffect(() => {
    try {
      // Blank labels are allowed temporarily while typing. A bad number must
      // never reach the renderer or the prediction solver.
      validateBody(
        { ...draft, name: draft.name.trim() || 'Preview' },
        sandbox.bodies.filter((b) => b.id !== draft.id),
        original,
      )
      sandbox.setPreview(draft, plan?.recoil)
    } catch {
      sandbox.setPreview()
    }
  }, [draft, sandbox, original, plan])
  useLayoutEffect(() => () => sandbox.setPreview(), [sandbox])

  function outer(body: Body) {
    try {
      const position = outerPlacement(sandbox.bodies, body)
      const next = { ...body, position }
      const suggested = balancedLaunch(sandbox.bodies, next)
      validateBody({ ...suggested.body, name: body.name.trim() || 'Preview' }, sandbox.bodies)
      setDraft(suggested.body)
      setAssisted(true)
      setTool('position')
      setRaw({})
      setError('')
      world.rig.placement.reframe()
      sim.placementSpan = fitSpan([...sandbox.bodies, suggested.body])
    } catch (err) {
      setError((err as Error).message)
    }
  }
  function manual() {
    setDraft(draft)
    setAssisted(false)
    setError('')
  }

  function changeVector(key: VectorKey, value: Vec3) {
    if (key === 'velocity') setAssisted(false)
    setRaw((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(key))))
    setDraft({ ...draft, [key]: value })
    setError('')
  }
  function place(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const velocityScale = arrowScale(world.rig.placement.span)
    const y = draft.position[1] + (tool === 'velocity' ? draft.velocity[1] * velocityScale : 0)
    const point = planePoint(world.rig.camera, bounds, event.clientX, event.clientY, y)
    if (!point || !Number.isFinite(point.x)) return
    const next = point.toArray()
    for (const k of [0, 2]) {
      const value = tool === 'position' ? next[k] : (next[k] - draft.position[k]) / velocityScale
      next[k] = Math.max(limits[tool][0], Math.min(limits[tool][1], Math.round(value * 10000) / 10000))
    }
    next[1] = draft[tool][1]
    changeVector(tool, next)
  }
  function suggest(escape: boolean) {
    if (!primary) return
    try {
      const velocity = suggestVelocity(draft, primary, escape)
      validateBody({ ...draft, velocity }, others, original)
      changeVector('velocity', velocity)
    } catch (err) {
      setError((err as Error).message)
    }
  }
  function numberField(key: 'radius' | 'mass' | VectorKey, index?: number) {
    const n = draft[key],
      id = key + (index ?? '')
    const value = typeof n === 'number' ? n : n[index!]
    const [min, max] = inputBounds(key, index ?? 0, original)
    return (
      <input
        name={id}
        type="number"
        step="any"
        min={min}
        max={max}
        required
        aria-label={index === undefined ? undefined : key + ' ' + 'XYZ'[index]}
        value={raw[id] ?? (Number.isFinite(value) ? String(value) : '')}
        onChange={(e) => {
          setError('')
          if (key === 'velocity') setAssisted(false)
          setRaw({ ...raw, [id]: e.target.value })
          const next = copyBody(draft)
          const v = e.target.valueAsNumber
          if (key === 'mass' || key === 'radius') next[key] = v
          else next[key][index!] = v
          setDraft(next)
        }}
      />
    )
  }
  return (
    <>
      <Placement sim={sim} place={place} radius={draft.radius} rig={world.rig} />
      <form
        className="glass lab-editor"
        aria-label={title}
        onInvalidCapture={(event) => {
          const section = (event.target as HTMLElement).closest('details')
          if (section) section.open = true
        }}
        onSubmit={(event) => {
          event.preventDefault()
          if (unavailable) return
          try {
            if (editing) sandbox.edit(draft)
            else sandbox.add(draft, plan?.recoil)
            done(draft.id)
          } catch (err) {
            setError((err as Error).message)
          }
        }}
      >
        <div className="heading">
          <h2>{title}</h2>
          <span className="lab-live" title={tool === 'position' ? 'Distance from the origin' : 'Speed'}>
            {draft[tool].every(Number.isFinite) ? Math.hypot(...draft[tool]).toFixed(2) : '—'}{' '}
            {tool === 'position' ? 'Mm' : 'km/s'}
          </span>
          <Close close={close} />
        </div>
        <div className="lab-fields">
          <div className="lab-identity">
            <div className="grid identity">
              <label>
                Name
                <input
                  name="name"
                  required
                  maxLength={limits.name}
                  value={draft.name}
                  onChange={(e) => {
                    setNamed(true)
                    setDraft({ ...draft, name: e.target.value })
                  }}
                />
              </label>
              <label>
                Color
                <input
                  name="color"
                  type="color"
                  value={draft.color}
                  onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                />
              </label>
            </div>
            <label>
              Body type
              <select
                value={draft.kind ?? 'planet'}
                onChange={(e) => {
                  const kind = e.target.value as Kind
                  const [mass, radius, color] = kinds[kind]
                  if (sourceId) {
                    setDraft({ ...draft, kind })
                    return
                  }
                  const name = named
                    ? draft.name
                    : `${kind === 'planet' ? 'Planet' : kindNames[kind]} ${draft.id.slice(7)}`
                  const next = { ...draft, name, kind, mass, radius, color }
                  setError('')
                  setAssisted(false)
                  setRaw({})
                  setDraft(next)
                  if (kind === 'gas' && others.length) outer(next)
                  else if (assisted && primary) {
                    try {
                      setDraft({ ...next, velocity: suggestVelocity(next, primary) })
                    } catch {
                      setError('Move the body clear of its primary to calculate a circular speed.')
                    }
                  }
                }}
              >
                {Object.entries(kindNames).map(([k, name]) => (
                  <option key={k} value={k}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid">
              <label title="Earth masses">Mass · M⊕{numberField('mass')}</label>
              <label title="1 Mm is 1,000 km">Radius · Mm{numberField('radius')}</label>
            </div>
          </div>
          <div className="lab-drag">
            <div className="choice">
              <button
                type="button"
                aria-pressed={tool === 'position'}
                onClick={() => setTool('position')}
              >
                <Crosshair size={15} />
                Position
              </button>
              <button
                type="button"
                aria-pressed={tool === 'velocity'}
                onClick={() => setTool('velocity')}
              >
                <Navigation size={15} />
                Velocity
              </button>
            </div>
            <p className="note">
              {tool === 'position' ? 'Left-drag to place the body.' : 'Left-drag to set velocity.'}{' '}
              Right-drag to pan. Scroll to zoom at the pointer. Dashes predict motion.
            </p>
            {primary && assisted ? (
              <div className="orbit-assist">
                <div className="heading">
                  <strong>
                    <Orbit size={15} />
                    Outer orbit
                  </strong>
                  <button type="button" className="goldlink" onClick={manual}>
                    Manual
                  </button>
                </div>
                {plan && Number.isFinite(plan.period) && (
                  <div className="launch-estimate">
                    ≈ {(plan.period / 3600).toFixed(1)} h per orbit ·{' '}
                    {Math.hypot(...draft.velocity).toFixed(2)} km/s
                  </div>
                )}
                <p className="note">Moving the body updates its speed. Inner bodies share the recoil.</p>
              </div>
            ) : (
              primary && (
                <>
                  <label>
                    Orbit around
                    <select
                      aria-label="Orbit around"
                      value={primary.id}
                      onChange={(e) => setPrimaryId(e.target.value)}
                    >
                      {others.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="lab-suggestions">
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => suggest(false)}
                      title="Two-body circular speed relative to the selected primary"
                    >
                      <Orbit size={15} />
                      Circular
                    </button>
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => suggest(true)}
                      title="Two-body escape speed relative to the selected primary"
                    >
                      <MoveUpRight size={15} />
                      Escape
                    </button>
                    {!sourceId && (
                      <button
                        className="secondary"
                        type="button"
                        onClick={() => outer(draft)}
                        title="Place beyond the existing bodies with balanced orbital velocity"
                      >
                        Outer orbit
                      </button>
                    )}
                  </div>
                </>
              )
            )}
          </div>
          <details
            className="lab-advanced"
            onToggle={(e) => {
              if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' })
            }}
          >
            <summary>Numerical coordinates</summary>
            {(['position', 'velocity'] as const).map((key) => (
              <fieldset key={key}>
                <legend>
                  {key === 'position' ? 'Initial position · Mm' : 'Initial velocity · km/s'}
                </legend>
                <div className="grid">
                  {['X', 'Y', 'Z'].map((axis, i) => (
                    <label key={axis}>
                      {axis}
                      {numberField(key, i)}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <p className="note">Y points up. 1 Mm is 1,000 km. M⊕ denotes an Earth mass.</p>
          </details>
        </div>
        {error || unavailable ? (
          <p role="alert">{error || unavailable}</p>
        ) : plan?.close ? (
          <p className="lab-warning">
            Close to the inner orbits. Move farther out to reduce disturbances.
          </p>
        ) : contact ? (
          <p className="lab-warning">Overlaps {contact.name}. They will merge on the next step.</p>
        ) : null}
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={!!unavailable}>
            {editing ? 'Save changes' : duplicate ? 'Duplicate body' : 'Create body'}
          </button>
        </div>
      </form>
    </>
  )
}
