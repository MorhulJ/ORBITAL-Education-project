import * as T from 'three'
import { AU_KM, bodies, type BodyId } from '../data/astronomy'
import { createDateOrbit, earthNorthPole, orbitPosition } from '../data/orbits'
import { DAY, epoch, type Simulation } from '../state/model'
import { PlanetTextures } from './surfaces/assets'
import { createSurface } from './surfaces'
import { createMinorSurface } from './minor'

// Radius, semimajor axis and initial bearing in the illustrated overview.
// The phase is composed for legibility and does not represent an ephemeris.
const layout: Record<BodyId, [number, number, number]> = {
  sun: [8.85, 0, 0],
  mercury: [1.19, 16.3, 0.46],
  venus: [2.04, 24, -2.54],
  earth: [2.58, 33, 2.08],
  moon: [0.67, 6.1, 0.22],
  mars: [1.6, 41, 2.93],
  jupiter: [6.5, 58, 0.73],
  saturn: [5.9, 73, -0.54],
  uranus: [3.62, 86, -2.31],
  neptune: [3.51, 103, -1.37],
  phobos: [0.18, 3.8, 0.72],
  deimos: [0.13, 5.4, -2.62],
  io: [0.52, 10.6, 0.15],
  europa: [0.48, 13.4, 2.95],
  ganymede: [0.71, 16.3, -1.92],
  callisto: [0.68, 19.5, -0.87],
  titan: [0.82, 21.4, -2.26],
  enceladus: [0.36, 16.1, -0.28],
  triton: [0.62, 9.3, 0.61],
  pluto: [0.83, 124, 3.72],
  ceres: [0.47, 49.5, 1.42],
  eris: [0.81, 159, 1.68],
  halley: [0.245, 78, -0.31],
}
const AU = 3.45
export interface Target {
  id: string
  name: string
  position: T.Vector3
  radius: number
  color: string
  hidden?: boolean
  apparentRadius?: number
}

function beltLayer(index: number) {
  // Several narrow distributions separated by darker gaps. One draw call per layer.
  const outer = index >= 5
  const geometry = new T.IcosahedronGeometry(1, 0)
  const vertices = geometry.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i)
    const h = 1 + 0.22 * Math.sin(5 * x + 3 * y + z + index)
    vertices.setXYZ(i, x * h, y * h, z * h)
  }
  geometry.computeVertexNormals()
  const material = new T.MeshStandardMaterial({
    roughness: 1,
    flatShading: true,
    emissive: 0x292522,
    transparent: true,
  })
  const count = 1900
  const mesh = new T.InstancedMesh(geometry, material, count)
  const tmp = new T.Object3D(),
    color = new T.Color()
  const rand = () => T.MathUtils.seededRandom()
  const radius = outer ? 111 + (index - 5) * 10 : 46.5 + index * 1.55
  for (let i = 0; i < count; i++) {
    const t = rand() * Math.PI * 2
    const r = radius + (rand() + rand() - 1) * (outer ? 12 : 1.6)
    const size = 0.037 + Math.pow(rand(), 4) * 0.149
    tmp.position.set(
      Math.cos(t) * r,
      (rand() + rand() - 1) * (outer ? 5 + rand() * 12 : 1 + rand() * 2.2),
      Math.sin(t) * r,
    )
    tmp.scale.set(size * (0.6 + rand()), size * (0.6 + rand()), size)
    tmp.rotation.set(t, rand() * 6, rand() * 5)
    tmp.updateMatrix()
    mesh.setMatrixAt(i, tmp.matrix)
    mesh.setColorAt(
      i,
      color.setHSL((outer ? 0.52 : 0.06) + rand() * 0.05, rand() * 0.19, 0.12 + rand() * 0.35),
    )
  }
  return mesh
}

function makePlanet(body: (typeof bodies)[number], assets: PlanetTextures) {
  const minor =
    (!!body.parent && body.id !== 'moon') || body.kind === 'Dwarf planet' || body.kind === 'Comet'
  const surface = minor ? createMinorSurface(body, assets) : createSurface(body.id, assets)
  const [radius, axis, angle] = layout[body.id]
  // The lunar inclination is ecliptic. For other satellites use the parent's
  // equatorial plane as an approximation of the local Laplace plane.
  const parent = bodies.find((b) => b.id === body.parent)
  const plane = new T.Quaternion(),
    inverse = new T.Quaternion()
  if (parent && body.id !== 'moon') {
    const rad = T.MathUtils.degToRad
    plane.setFromEuler(new T.Euler(0, parent.id === 'saturn' ? -0.18 : 0, rad(parent.tilt), 'YXZ'))
    surface.group.quaternion
      .copy(plane)
      .multiply(
        new T.Quaternion().setFromEuler(new T.Euler(rad(body.inclination), rad(body.node), 0, 'YXZ')),
      )
    inverse.copy(surface.group.quaternion).invert()
  }
  const line = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      color: 0xa7bdd1,
    }),
  )
  const positions = new Float32Array(65 * 3),
    colors = new Float32Array(65 * 4)
  const color = new T.Color(body.color)
  for (let i = 0; i <= 64; i++) colors.set([color.r, color.g, color.b, (1 - i / 64) * 0.86], i * 4)
  const trail = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
    }),
  )
  trail.geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  trail.geometry.setAttribute('color', new T.BufferAttribute(colors, 4))
  trail.frustumCulled = false
  const target: Target = {
    id: body.id,
    name: body.name,
    position: surface.group.position,
    radius,
    color: body.color,
  }
  line.quaternion.copy(plane)
  trail.quaternion.copy(plane)
  line.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(641 * 3), 3))
  return {
    body,
    surface,
    line,
    trail,
    target,
    axis,
    angle,
    minor,
    plane,
    inverse,
    dated: createDateOrbit(body),
  }
}

type Model = ReturnType<typeof makePlanet>
function sample(
  p: Model,
  days: number,
  turns: number,
  dated: boolean,
  real: boolean,
  out: [number, number, number],
) {
  if (dated && p.dated) return p.dated.position(p.axis, turns, out)
  orbitPosition(p.body, days + turns * p.body.period, p.axis, p.angle, out)
  if (p.body.id === 'halley') {
    const r = Math.hypot(...out)
    if (!turns) p.surface.group.userData.distanceAU = (p.body.distance * r) / p.axis
    // Keep perihelion outside the enlarged Sun in the compressed view.
    if (!real) {
      const factor = 1 + 16 / r
      out[0] *= factor
      out[1] *= factor
      out[2] *= factor
    }
  }
  return out
}

export class SolarScene {
  group = new T.Group()
  private assets: PlanetTextures
  private planets: Model[]
  targets: Target[]
  private belt = [0, 1, 2, 3, 4, 5, 6, 7].map(beltLayer)
  private real?: boolean
  private dated?: boolean
  private guideDay = -Infinity
  private fade = 1
  private contextScale = 1
  private prevTime = 0
  private scratch: [number, number, number] = [0, 0, 0]
  private lookup: Map<string, Target>
  private local = new T.Vector3()
  private earthPole = new T.Vector3()
  constructor(renderer?: T.WebGLRenderer) {
    this.assets = new PlanetTextures(renderer)
    this.planets = bodies.map((body) => makePlanet(body, this.assets))
    this.targets = this.planets.map((p) => p.target)
    this.lookup = new Map(this.targets.map((t) => [t.id, t]))
    const light = new T.PointLight(0xffffff, 2.8, 0, 0)
    this.group.add(light, ...this.belt)
    for (const p of this.planets) this.group.add(p.surface.group, p.line, p.trail)
  }
  private setScale(real: boolean, dated: boolean, days: number) {
    this.real = real
    this.dated = dated
    this.guideDay = days
    for (const p of this.planets) {
      const { body, target, surface, line } = p
      target.radius = real ? (body.diameter / 2 / AU_KM) * AU : layout[body.id][0]
      surface.group.scale.setScalar(target.radius)
      p.axis = real ? body.distance * AU : layout[body.id][1]
      if (!body.period) continue
      const points = line.geometry.attributes.position
      if (dated) p.dated?.update(epoch + days * DAY)
      for (let j = 0; j <= 640; j++) {
        // Concentrate samples around the comet's short perihelion passage.
        const turns = body.id === 'halley' ? (j / 640 - 0.5) ** 3 * 4 : j / 640
        points.setXYZ(j, ...sample(p, 0, turns, dated, real, this.scratch))
      }
      points.needsUpdate = true
      line.geometry.computeBoundingSphere()
    }
  }
  update(sim: Simulation, seconds: number, distance: number, camera?: T.PerspectiveCamera) {
    const { settings, days } = sim
    // Let paths and debris recede during a close-up.
    const dt = seconds - this.prevTime
    this.prevTime = seconds
    const selected = sim.selected ? this.lookup.get(sim.selected) : undefined
    const family = bodies.find((b) => b.id === sim.selected)?.parent ?? sim.selected
    // Bodies enlarged for the diagram can dwarf the subject in a close-up.
    // Ease unrelated artwork out as the subject fills the frame, while
    // preserving the actual size, orbital state and all true-scale views.
    const { realistic: real, ephemeris: dated } = settings
    const utcMs = epoch + days * DAY
    if (dated) this.earthPole.fromArray(earthNorthPole(utcMs, this.scratch))
    const scaleGoal = selected && !real ? T.MathUtils.smoothstep(distance / selected.radius, 17, 32) : 1
    this.contextScale =
      real || sim.flight
        ? 1
        : T.MathUtils.lerp(this.contextScale, scaleGoal, 1 - Math.exp(-Math.max(0, dt) * 9))
    const framing = sim.selected ? T.MathUtils.smoothstep(distance, 60, 130) * this.contextScale : 1
    this.fade += (framing - this.fade) * (1 - Math.exp(-dt * 5))
    if (this.real !== real || this.dated !== dated || (dated && Math.abs(days - this.guideDay) > 90))
      this.setScale(real, dated, days)
    // At most one large texture set can be active, even in a close grouping
    // of moons. Free flight promotes the largest nearby apparent disk.
    let detail = sim.selected
    if (sim.flight && camera) {
      detail = null
      let nearest = 30
      for (const t of this.targets) {
        const ratio = t.position.distanceTo(camera.position) / t.radius
        if (ratio < nearest) {
          nearest = ratio
          detail = t.id
        }
      }
    }
    for (const p of this.planets) {
      const { body, target, surface, line, trail, axis } = p
      const active = body.id === sim.selected
      const parent = body.parent && this.lookup.get(body.parent)
      if (dated) p.dated?.update(utcMs)
      target.position.fromArray(sample(p, days, 0, dated, real, this.scratch))
      if (parent) {
        target.position.applyQuaternion(p.plane)
        this.local.copy(target.position).applyQuaternion(p.inverse)
        target.position.add(parent.position)
        line.position.copy(parent.position)
        trail.position.copy(parent.position)
      }
      const span = camera
        ? target.position.distanceTo(camera.position) / target.radius
        : distance / target.radius
      const nearby = active || body.parent === sim.selected
      const size = (body.parent ?? body.id) === family ? 1 : this.contextScale
      target.apparentRadius = target.radius * size
      target.hidden = size < 0.008 || (p.minor && !nearby && span > 1350)
      surface.group.scale.setScalar(Math.max(0.001, size) * target.radius)
      surface.group.visible = !target.hidden
      surface.update(
        days,
        seconds,
        settings.effects,
        settings.quality,
        p.minor ? active || (span < 30 && seconds > 0 && !target.hidden) : detail === body.id,
        dated && body.id === 'earth' ? this.earthPole : undefined,
      )
      // The local +X meridian always faces the parent. Phases use the actual
      // orbital bearing rather than a uniform one-turn-per-period animation.
      if (parent) surface.lock?.(Math.atan2(this.local.z, -this.local.x))
      const fade =
        parent && nearby
          ? T.MathUtils.smoothstep(distance, 0.9 * axis, 2.5 * axis) *
            T.MathUtils.smoothstep(distance / parent.radius, 7, 14)
          : this.fade
      const guide = !!body.period && (!p.minor || nearby) && fade > 0.01
      line.visible = settings.orbits && guide
      line.material.color.set(active ? 0xffbe70 : 0x9aacbf)
      line.material.opacity = (active ? 0.75 : parent ? 0.19 : 0.36) * fade
      trail.visible = settings.trails && guide
      trail.material.opacity = fade
      if (trail.visible) {
        const attr = trail.geometry.attributes.position
        for (let i = 0; i <= 64; i++) {
          sample(p, days, -i / 300, dated, real, this.scratch)
          attr.setXYZ(i, ...this.scratch)
        }
        attr.needsUpdate = true
      }
    }
    for (let i = 0; i < this.belt.length; i++) {
      const belt = this.belt[i]
      belt.visible = !settings.realistic && this.fade > 0.02
      belt.material.opacity = this.fade * (i < 5 ? 0.85 : 0.42)
      belt.count =
        settings.quality === 'Low'
          ? 440
          : settings.quality === 'Medium'
            ? 900
            : settings.quality === 'Ultra'
              ? 1900
              : 1400
      belt.rotation.y = (days * 2 * Math.PI) / (i < 5 ? 1140 + i * 164 : 63000 + (i - 5) * 18000)
      belt.rotation.x = (i - 2) * 0.012
    }
  }
  releaseDetail() {
    for (const p of this.planets) p.surface.releaseDetail?.()
  }
  dispose() {
    for (const p of this.planets) {
      p.surface.dispose()
      p.line.geometry.dispose()
      p.line.material.dispose()
      p.trail.geometry.dispose()
      p.trail.material.dispose()
    }
    for (const mesh of this.belt) {
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose()
    }
    this.assets.dispose()
    this.group.clear()
  }
}
