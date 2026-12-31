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
  copyBody,
  validateBody,
  inputBounds,
  balancedLaunch,
  outerPlacement,
} from '@/shared/lib/physics'
import type { Simulation } from '@/entities/simulation'
import { type World, fitSpan, planePoint, velocityScale as arrowScale } from '@/widgets/viewport'
import { Close } from '@/shared/ui'
import { Placement } from './Placement'
import { formatMessage, formatNumber, sandboxKindName, translateError } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import './sandbox.css'

const kinds: Record<Kind, [number, number, string]> = {
  planet: [0.5, 4, '#58d6b7'],
  gas: [95, 11, '#e8ad74'],
  star: [320, 15, '#ffb65c'],
  asteroid: [0.0001, 1.8, '#b49686'],
  comet: [0.002, 2.4, '#96e6ff'],
}

type VectorKey = 'position' | 'velocity'
function startDraft(
  sim: Simulation,
  planet: string,
  copy: string,
  sourceId?: string,
  duplicate?: boolean,
): Body {
  const source = sim.sandbox.bodies.find((b) => b.id === sourceId)
  if (!source) {
    const body = suggestBody(sim.sandbox)
    body.name = planet + ' ' + body.id.slice(7)
    return body
  }
  const body = copyBody(source)
  if (duplicate) {
    body.id = suggestBody(sim.sandbox).id
    body.name = body.name.slice(0, limits.name - copy.length - 1) + ' ' + copy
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
  const { locale, t } = useI18n()
  const fixed = (n: number, digits: number) =>
    formatNumber(locale, n, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: false,
    })
  const sandbox = sim.sandbox
  const editing = !!sourceId && !duplicate
  const original = editing ? sandbox.bodies.find((b) => b.id === sourceId) : undefined
  const [input, setDraft] = useState(() =>
    startDraft(sim, t.editor.planetFallback, t.editor.copySuffix, sourceId, duplicate),
  )
  const [named, setNamed] = useState(false)
  const [assisted, setAssisted] = useState(false)
  const launch = useMemo(() => {
    if (!assisted) return null
    try {
      return balancedLaunch(sandbox.bodies, input)
    } catch (err) {
      return translateError(locale, (err as Error).message)
    }
  }, [assisted, input, sandbox, locale])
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
  const title = editing ? t.editor.editTitle : duplicate ? t.editor.duplicateTitle : t.editor.createTitle
  useLayoutEffect(() => {
    try {
      validateBody(
        { ...draft, name: draft.name.trim() || t.editor.previewFallback },
        sandbox.bodies.filter((b) => b.id !== draft.id),
        original,
      )
      sandbox.setPreview(draft, plan?.recoil)
    } catch {
      sandbox.setPreview()
    }
  }, [draft, sandbox, original, plan, t])
  useLayoutEffect(() => () => sandbox.setPreview(), [sandbox])

  function outer(body: Body) {
    try {
      const position = outerPlacement(sandbox.bodies, body)
      const next = { ...body, position }
      const suggested = balancedLaunch(sandbox.bodies, next)
      validateBody(
        { ...suggested.body, name: body.name.trim() || t.editor.previewFallback },
        sandbox.bodies,
      )
      setDraft(suggested.body)
      setAssisted(true)
      setTool('position')
      setRaw({})
      setError('')
      world.rig.placement.reframe()
      sim.setControl('placementSpan', fitSpan([...sandbox.bodies, suggested.body]))
    } catch (err) {
      setError(translateError(locale, (err as Error).message))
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
      setError(translateError(locale, (err as Error).message))
    }
  }
  function numberField(key: 'radius' | 'mass' | VectorKey, index?: number) {
    const n = draft[key],
      id = key + (index ?? '')
    const value = typeof n === 'number' ? n : n[index!]
    const [min, max] = inputBounds(key, index ?? 0, original)
    const keyLabel =
      key === 'position'
        ? t.editor.position
        : key === 'velocity'
          ? t.editor.velocity
          : key === 'mass'
            ? t.details.mass
            : t.details.radius
    return (
      <input
        name={id}
        type="number"
        step="any"
        min={min}
        max={max}
        required
        aria-label={
          index === undefined
            ? undefined
            : formatMessage(t.editor.axisAria, { key: keyLabel, axis: 'XYZ'[index] })
        }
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
            if (editing) sim.editBody(draft)
            else sim.addBody(draft, plan?.recoil)
            done(draft.id)
          } catch (err) {
            setError(translateError(locale, (err as Error).message))
          }
        }}
      >
        <div className="heading">
          <h2>{title}</h2>
          <span
            className="lab-live"
            title={tool === 'position' ? t.editor.distanceTitle : t.editor.speedTitle}
          >
            {draft[tool].every(Number.isFinite) ? fixed(Math.hypot(...draft[tool]), 2) : '—'}{' '}
            {tool === 'position' ? t.units.mm : t.units.kms}
          </span>
          <Close close={close} title={t.shortcuts.close} />
        </div>
        <div className="lab-fields">
          <div className="lab-identity">
            <div className="grid identity">
              <label>
                {t.editor.name}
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
                {t.editor.color}
                <input
                  name="color"
                  type="color"
                  value={draft.color}
                  onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                />
              </label>
            </div>
            <label>
              {t.editor.bodyType}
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
                    : `${kind === 'planet' ? t.editor.planetFallback : sandboxKindName(locale, kind)} ${draft.id.slice(7)}`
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
                      setError(t.editor.circularClearError)
                    }
                  }
                }}
              >
                {Object.keys(kindNames).map((k) => (
                  <option key={k} value={k}>
                    {sandboxKindName(locale, k)}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid">
              <label title={t.editor.massTitle}>
                {t.editor.massLabel}
                {numberField('mass')}
              </label>
              <label title={t.editor.radiusTitle}>
                {t.editor.radiusLabel}
                {numberField('radius')}
              </label>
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
                {t.editor.position}
              </button>
              <button
                type="button"
                aria-pressed={tool === 'velocity'}
                onClick={() => setTool('velocity')}
              >
                <Navigation size={15} />
                {t.editor.velocity}
              </button>
            </div>
            <p className="note">
              {tool === 'position' ? t.editor.dragPositionNote : t.editor.dragVelocityNote}
            </p>
            {primary && assisted ? (
              <div className="orbit-assist">
                <div className="heading">
                  <strong>
                    <Orbit size={15} />
                    {t.editor.outerOrbit}
                  </strong>
                  <button type="button" className="goldlink" onClick={manual}>
                    {t.editor.manual}
                  </button>
                </div>
                {plan && Number.isFinite(plan.period) && (
                  <div className="launch-estimate">
                    {formatMessage(t.editor.launchEstimate, {
                      hours: fixed(plan.period / 3600, 1),
                      speed: fixed(Math.hypot(...draft.velocity), 2),
                    })}
                  </div>
                )}
                <p className="note">{t.editor.outerOrbitNote}</p>
              </div>
            ) : (
              primary && (
                <>
                  <label>
                    {t.editor.orbitAround}
                    <select
                      aria-label={t.editor.orbitAround}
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
                      title={t.editor.circularTitle}
                    >
                      <Orbit size={15} />
                      {t.editor.circular}
                    </button>
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => suggest(true)}
                      title={t.editor.escapeTitle}
                    >
                      <MoveUpRight size={15} />
                      {t.editor.escape}
                    </button>
                    {!sourceId && (
                      <button
                        className="secondary"
                        type="button"
                        onClick={() => outer(draft)}
                        title={t.editor.outerOrbitTitle}
                      >
                        {t.editor.outerOrbit}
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
            <summary>{t.editor.numericCoords}</summary>
            {(['position', 'velocity'] as const).map((key) => (
              <fieldset key={key}>
                <legend>
                  {key === 'position' ? t.editor.initialPosition : t.editor.initialVelocity}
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
            <p className="note">{t.editor.axesNote}</p>
          </details>
        </div>
        {error || unavailable ? (
          <p role="alert">{error || unavailable}</p>
        ) : plan?.close ? (
          <p className="lab-warning">{t.editor.closeWarning}</p>
        ) : contact ? (
          <p className="lab-warning">{formatMessage(t.editor.overlapWarning, { name: contact.name })}</p>
        ) : null}
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            {t.editor.cancel}
          </button>
          <button className="primary" disabled={!!unavailable}>
            {editing
              ? t.editor.saveChanges
              : duplicate
                ? t.editor.duplicateAction
                : t.editor.createAction}
          </button>
        </div>
      </form>
    </>
  )
}
