import * as THREE from 'three'
import { bodies } from '@/shared/lib/astronomy'
import type { PlanetTextures } from './surfaces/assets'
import { SurfaceMaps } from './surfaces/textures'
import { planetVertex, planetFragment, atmosphereFragment, ringFragment } from './surfaces/planet.glsl'
import { solarFragment, coronaVertex, coronaFragment } from './surfaces/solar.glsl'

interface Appearance {
  tint: [number, number, number]
  roughness: number
  contrast?: number
  atmosphere?: [string, number]
  meridian?: number
}

const appearance: Record<string, Appearance> = {
  sun: { tint: [1, 1, 1], roughness: 1 },
  mercury: { tint: [1.12, 1.04, 0.98], roughness: 0.64 },
  venus: { tint: [1, 0.99, 0.97], roughness: 0.75, atmosphere: ['#ffcc7b', 0.03] },
  earth: { tint: [1.07, 1.15, 1.13], roughness: 0.84, atmosphere: ['#589eff', 0.034], meridian: 1.008 },
  moon: { tint: [1, 1.02, 1.01], roughness: 0.69 },
  mars: { tint: [1, 1.19, 1.16], roughness: 0.79, atmosphere: ['#f8ab7d', 0.016], meridian: 0.84 },
  jupiter: {
    tint: [1.08, 0.96, 0.85],
    roughness: 0.77,
    contrast: 1.3,
    atmosphere: ['#ffdbb0', 0.013],
    meridian: 0.644,
  },
  saturn: { tint: [1, 0.98, 0.92], roughness: 0.8, contrast: 1.22, atmosphere: ['#ffe6b4', 0.013] },
  uranus: { tint: [0.94, 1.02, 1.05], roughness: 0.9, contrast: 1.13, atmosphere: ['#91ecff', 0.02] },
  neptune: { tint: [0.83, 0.96, 1.1], roughness: 0.8, atmosphere: ['#78b6ff', 0.021] },
}

export interface Surface {
  group: THREE.Group
  update(
    days: number,
    seconds: number,
    effects: boolean,
    quality: string,
    focused: boolean,
    northPole?: THREE.Vector3,
  ): void
  lock?(phase: number): void
  releaseDetail?(): void
  dispose(): void
}

// All surfaces share two detail levels. Release their GPU resources after
// the last surface has gone away (including a dev-mode React remount).
let spheres: [THREE.SphereGeometry, THREE.SphereGeometry] | undefined
let instances = 0

export function createSurface(id: string, assets: PlanetTextures): Surface {
  const body = bodies.find((entry) => entry.id === id)
  if (!body) throw new Error(`Unknown celestial body: ${id}`)
  const style = appearance[body.id]
  const group = new THREE.Group()
  group.name = body.name
  const axis = new THREE.Group()
  const tilt = THREE.MathUtils.degToRad(body.tilt)
  axis.rotation.z = tilt
  // Give Saturn's tilted ring plane depth from the default +Z viewpoint.
  if (id === 'saturn') {
    axis.rotation.order = 'YXZ'
    axis.rotation.y = -0.18
  }
  group.add(axis)

  const maps = new SurfaceMaps(assets)
  const albedo = maps.uniform(id, body.color)
  const atmosphere = style.atmosphere
  const outer = 1 + (atmosphere?.[1] ?? 0)
  const gas = ['venus', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(id)
  const relief = id === 'earth' ? 'terrain' : id === 'moon' ? 'lunar' : id === 'mars' ? 'mola' : null
  const defines = { [id.toUpperCase()]: 1, ...(gas ? { WEATHER: 1 } : {}) }
  const uniforms = {
    albedo,
    tint: { value: new THREE.Vector3(...style.tint) },
    contrast: { value: style.contrast ?? 1 },
    roughness: { value: style.roughness },
    haze: { value: new THREE.Color(atmosphere?.[0] ?? '#000000') },
    horizon: { value: Math.sqrt(1 - 1 / (outer * outer)) },
    clouds: id === 'earth' ? maps.uniform('clouds') : albedo,
    night: id === 'earth' ? maps.uniform('night') : albedo,
    normals: relief ? maps.uniform(relief) : albedo,
    ringMap: id === 'saturn' ? maps.uniform('rings') : albedo,
    seconds: { value: 0 },
    effects: { value: 1 },
    weather: { value: 0 },
    detail: { value: 1 },
  }
  const material = new THREE.ShaderMaterial({
    name: `${body.name} surface`,
    defines,
    vertexShader: planetVertex,
    fragmentShader: id === 'sun' ? solarFragment : planetFragment,
    uniforms,
  })
  instances++
  spheres ??= [new THREE.SphereGeometry(1, 192, 96), new THREE.SphereGeometry(1, 48, 24)]
  const detailLevels: THREE.LOD[] = []
  function sphere(layer: THREE.ShaderMaterial) {
    const lod = new THREE.LOD()
    lod.addLevel(new THREE.Mesh(spheres![0], layer), 0)
    lod.addLevel(new THREE.Mesh(spheres![1], layer), 25, 0.08)
    detailLevels.push(lod)
    return lod
  }
  const globe = sphere(material)
  axis.add(globe)
  let envelope: THREE.Object3D | undefined
  let envelopeMaterial: THREE.ShaderMaterial | undefined
  let corona: THREE.PlaneGeometry | undefined
  let rings: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial> | undefined

  if (atmosphere || id === 'sun') {
    const star = id === 'sun'
    envelopeMaterial = new THREE.ShaderMaterial({
      name: `${body.name} ${star ? 'corona' : 'atmosphere'}`,
      vertexShader: star ? coronaVertex : planetVertex,
      fragmentShader: star ? coronaFragment : atmosphereFragment,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: star ? THREE.FrontSide : THREE.BackSide,
      blending: THREE.AdditiveBlending,
    })
    if (star) corona = new THREE.PlaneGeometry(11, 11)
    envelope = corona ? new THREE.Mesh(corona, envelopeMaterial) : sphere(envelopeMaterial)
    envelope.scale.setScalar(outer)
    envelope.traverse((layer) => {
      layer.raycast = () => {}
    })
    group.add(envelope)
  }
  if (id === 'saturn' || id === 'uranus' || id === 'neptune') {
    const ringMaterial = new THREE.ShaderMaterial({
      name: `${body.name} rings`,
      defines,
      uniforms,
      vertexShader: planetVertex,
      fragmentShader: ringFragment,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    ringMaterial.forceSinglePass = true
    const [inner, outer] = id === 'saturn' ? [1.17, 2.32] : id === 'uranus' ? [1.52, 2.08] : [1.63, 2.61]
    rings = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 384), ringMaterial)
    rings.rotation.x = -Math.PI / 2
    axis.add(rings)
  }

  // Each axis already encodes retrograde rotation through tilt >90°.
  const turnsPerDay = 24 / Math.abs(body.rotation)
  const phase = 0.25 - (style.meridian ?? 0.5)
  let disposed = false
  return {
    group,
    releaseDetail() {
      maps.releaseDetail()
    },
    lock(phase) {
      globe.rotation.y = phase
    },
    update(days, seconds, effects, quality, focused, northPole) {
      // Daily spin stays local to the globe. Restore the composed pose on leaving date mode.
      if (northPole) axis.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, northPole)
      else if (id === 'earth') axis.rotation.set(0, 0, tilt)
      // LOD distances are in world units. Keep the projected switching
      // radius the same at both illustrated and astronomical scales.
      for (const lod of detailLevels) lod.levels[1].distance = group.scale.x * 25
      globe.rotation.y = 2 * Math.PI * ((days * turnsPerDay + phase) % 1)
      maps.update(quality, focused)
      uniforms.detail.value = quality === 'Low' ? 0 : quality === 'Medium' ? 0.5 : 1
      uniforms.seconds.value = seconds
      // Clouds drift independently of the surface. Keep longitude periodic
      // across negative simulation dates and large forward jumps.
      uniforms.weather.value = (days * (id === 'venus' ? 0.244 : 0.032)) % 1
      uniforms.effects.value = effects ? 1 : 0
      if (envelope) envelope.visible = effects
    },
    dispose() {
      if (disposed) return
      disposed = true
      group.removeFromParent()
      maps.dispose()
      material.dispose()
      envelopeMaterial?.dispose()
      corona?.dispose()
      rings?.material.dispose()
      rings?.geometry.dispose()
      if (--instances === 0) {
        spheres?.forEach((geometry) => geometry.dispose())
        spheres = undefined
      }
    },
  }
}
