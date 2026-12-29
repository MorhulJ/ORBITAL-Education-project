import { Integrator } from './integrator'
import { copyBody, circularSpeed, STEP, validateBody, inputBounds, type Body, type Vec3 } from './model'
import { initialBodies, scenarios } from './scenarios'
import { measure } from './analysis'
import { parseSnapshot, type ScenarioSnapshot } from './snapshot'
import { companionPeriod } from './launch'

export { limits, STEP, kindNames, VELOCITY_SCALE, type Body, type Kind, type Vec3 } from './model'
export { measure, suggestVelocity } from './analysis'
export { parseSnapshot, type ScenarioSnapshot } from './snapshot'
export { accelerations } from './integrator'
export { copyBody, inputBounds, validateBody } from './model'
export { balancedLaunch, outerPlacement } from './launch'
export { scenarios } from './scenarios'

const HISTORY_INTERVAL = 40
const HISTORY_POINTS = 250
const FORECAST_INTERVAL = 80
const FORECAST_DURATION = 12800

export class Sandbox {
  scenarioId = 'orbit'
  private custom?: ScenarioSnapshot
  get scenarioName() {
    return this.scenarioId === 'custom'
      ? this.custom!.name
      : scenarios.find((s) => s.id === this.scenarioId)!.name
  }
  readonly overlays = { velocity: false, acceleration: false, center: false }
  private draft?: Body
  private previewSystem?: Body[]
  private previewPeers = new Map<string, Body>()
  get preview() {
    return this.draft
  }
  get displayBodies() {
    return this.previewSystem ?? this.bodies
  }
  readonly samples: { time: number; kinetic: number; potential: number; energy: number }[] = []
  initialEnergy = 0
  substeps = 1
  bodies: Body[] = []
  time = 0
  readonly trails = new Map<string, Vec3[]>()
  private readonly solver = new Integrator()
  private remainder = 0

  constructor() {
    this.reset()
  }

  load(id: string) {
    this.bodies = id === 'custom' && this.custom ? this.custom.bodies.map(copyBody) : initialBodies(id)
    this.scenarioId = id
    this.time = this.remainder = 0
    this.trails.clear()
    for (const body of this.bodies) this.trails.set(body.id, [[...body.position]])
    this.restartMeasurements()
  }

  snapshot(name = this.scenarioName) {
    return parseSnapshot({ version: 1, name, bodies: this.bodies })
  }

  restore(data: unknown) {
    this.custom = parseSnapshot(data)
    this.load('custom')
  }

  private sample() {
    const { kinetic, potential, energy } = measure(this.bodies)
    if (this.samples.length >= 120) this.samples.shift()
    this.samples.push({ time: this.time, kinetic, potential, energy })
    return energy
  }

  private restartMeasurements() {
    this.setPreview()
    this.substeps = 1
    this.samples.length = 0
    this.initialEnergy = this.sample()
  }

  setPreview(body?: Body, recoil?: Vec3) {
    // Cache peer meshes only for a single paused edit. Once time resumes,
    // previously copied positions and even the list of survivors can change.
    if (!body || !recoil) this.previewPeers.clear()
    this.draft = body
    if (!body) this.previewSystem = undefined
    else {
      // Keep source order so the preview matches even equal-mass merger ties.
      const list = this.bodies.map((b) => {
        if (!recoil) return b
        let peer = this.previewPeers.get(b.id)
        if (!peer) {
          peer = copyBody(b)
          this.previewPeers.set(b.id, peer)
        }
        for (let k = 0; k < 3; k++) peer.velocity[k] = b.velocity[k] + recoil[k]
        return peer
      })
      const i = list.findIndex((b) => b.id === body.id)
      list[i < 0 ? list.length : i] = body
      this.previewSystem = list
    }
  }

  edit(body: Body) {
    const i = this.bodies.findIndex((b) => b.id === body.id)
    if (i < 0) throw new Error('This body no longer exists.')
    validateBody(
      body,
      this.bodies.filter((b) => b.id !== body.id),
      this.bodies[i],
    )
    this.bodies[i] = copyBody({ ...body, name: body.name.trim() })
    this.trails.set(body.id, [[...body.position]])
    this.restartMeasurements()
  }

  reset() {
    this.load(this.scenarioId)
  }

  add(body: Body, recoil?: Vec3) {
    validateBody(body, this.bodies)
    if (recoil) {
      if (recoil.length !== 3 || !recoil.every(Number.isFinite))
        throw new Error('Invalid recoil velocity.')
      const [min, max] = inputBounds('velocity', 0, 'snapshot')
      if (this.bodies.some((b) => b.velocity.some((v, k) => v + recoil[k] < min || v + recoil[k] > max)))
        throw new RangeError(
          'This orbit exceeds the saved velocity range. Try a wider orbit or manual velocity.',
        )
      for (const b of this.bodies) for (let k = 0; k < 3; k++) b.velocity[k] += recoil[k]
    }
    const copy = copyBody(body)
    copy.name = copy.name.trim()
    this.bodies.push(copy)
    this.trails.set(copy.id, [[...copy.position]])
    this.restartMeasurements()
  }

  remove(id: string) {
    const index = this.bodies.findIndex((body) => body.id === id)
    if (index >= 0) this.bodies.splice(index, 1)
    this.trails.delete(id)
    this.restartMeasurements()
  }

  /** Pass simulated seconds. Fractions of the fixed tick carry between frames. */
  advance(seconds: number) {
    if (!Number.isFinite(seconds) || seconds <= 0) return
    this.remainder += seconds
    let work = 0
    // Fractional frames (e.g. 240 × 1/60 s) may undershoot a tick by a few ulps.
    while (this.remainder + 1e-10 >= STEP) {
      this.substeps = this.solver.step(this.bodies)
      work += this.substeps
      this.time += STEP
      this.remainder = Math.max(0, this.remainder - STEP)
      if (this.trails.size !== this.bodies.length) {
        for (const id of this.trails.keys()) {
          if (!this.bodies.some((body) => body.id === id)) this.trails.delete(id)
        }
      }
      if (this.time % HISTORY_INTERVAL === 0) {
        this.sample()
        for (const body of this.bodies) {
          const points = this.trails.get(body.id)!
          if (points.length >= HISTORY_POINTS) points.shift()
          points.push([...body.position])
        }
      }
      // Discard excess catch-up time after an extreme stall instead of
      // accumulating an unbounded physics backlog on the rendering thread.
      if (work >= (this.bodies.length <= 4 ? 100000 : 25000)) {
        this.remainder %= STEP
        break
      }
    }
  }

  /** Forecast from a deep copy so previewing a collision never commits it. */
  predict(alignToClock = false, extendGasOrbits = false): Map<string, Vec3[]> {
    const paths = new Map<string, Vec3[]>()
    const future = this.displayBodies.map(copyBody)
    for (const body of future) paths.set(body.id, [[...body.position]])
    // Absolute-time sampling keeps the forecast dashes stationary between
    // refreshes. The first point always remains the current body position.
    const phase = alignToClock ? this.time : 0
    let duration = FORECAST_DURATION
    const extended = new Map<string, number>()
    if (extendGasOrbits && future.length <= 4) {
      for (const body of future) {
        if (body.kind !== 'gas') continue
        const horizon = Math.min(
          102400,
          Math.ceil(companionPeriod(future, body) / FORECAST_INTERVAL) * FORECAST_INTERVAL,
        )
        if (horizon > FORECAST_DURATION) {
          extended.set(body.id, horizon)
          duration = Math.max(duration, horizon)
        }
      }
    }
    // Keep 160 or fewer samples per long trajectory. Use the very same
    // integration ticks as playback even when the plot samples less often.
    const budget = extended.size ? Math.ceil(duration / STEP) + 800 : future.length <= 4 ? 12800 : 4000
    let work = 0
    for (let t = STEP; t <= duration; t += STEP) {
      work += this.solver.step(future)
      if ((t + phase) % FORECAST_INTERVAL === 0) {
        for (const body of future) {
          const span = extended.get(body.id) ?? FORECAST_DURATION
          if (t <= span && (t + phase) % (FORECAST_INTERVAL * Math.ceil(span / FORECAST_DURATION)) === 0)
            paths.get(body.id)!.push([...body.position])
        }
      }
      // Shorten the forecast for very dense systems with many substeps.
      if (work >= budget) break
    }
    return paths
  }
}

/** Place a new body near a circular orbit without overlapping existing ones. */
export function suggestBody(sandbox: Sandbox): Body {
  const { bodies } = sandbox
  let serial = 1
  while (bodies.some((body) => body.id === `custom-${serial}`)) serial++
  const mass = 0.5
  const radius = 4
  const total = bodies.reduce((sum, body) => sum + body.mass, 0)
  const round = (n: number) => Math.round(n * 100) / 100
  let position: Vec3 = [0, 0, 0]
  let velocity: Vec3 = [0, 0, 0]
  if (total > 0) {
    for (let i = 0; i < 80; i++) {
      const r = 55 + 3 * i
      const angle = 2.4 * (bodies.length + i + 2)
      const x = Math.cos(angle),
        z = Math.sin(angle)
      position = [round(r * x), 0, round(r * z)]
      const speed = Math.min(490, circularSpeed(total + mass, r))
      velocity = [round(-speed * z), 0, round(speed * x)]
      if (
        bodies.every(
          (body) =>
            Math.hypot(
              body.position[0] - position[0],
              body.position[1],
              body.position[2] - position[2],
            ) >
            body.radius + radius + 5,
        )
      )
        break
    }
  }
  return {
    id: `custom-${serial}`,
    name: `Planet ${serial}`,
    kind: 'planet',
    mass,
    radius,
    color: '#58d6b7',
    position,
    velocity,
  }
}
