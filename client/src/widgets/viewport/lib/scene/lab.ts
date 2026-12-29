import { publicAssetUrl } from '@/shared/config/assetUrl'
import * as THREE from 'three'
import type { Body, Vec3 } from '@/shared/lib/physics'
import type { Simulation } from '@/entities/simulation'
import { coronaVertex } from './surfaces/solar.glsl'
import { debris, LabOverlay } from './labOverlay'

const surfaceVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 st;
  varying vec3 eye, norm;
  void main() {
    st = uv;
    eye = cameraPosition - (modelMatrix * vec4(position, 1.)).xyz;
    norm = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    #include <logdepthbuf_vertex>
  }
`

const surfaceFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec2 st;
  varying vec3 eye, norm;
  uniform vec3 tint, lightDir;
  uniform float seconds, effects, star, ready, flash, gas, rock;
  uniform sampler2D surface;
  void main() {
    #include <logdepthbuf_fragment>
    vec3 n = normalize(norm);
    float facing = clamp(dot(n, normalize(eye)), 0., 1.);
    float rim = pow(1. - facing, 3.);
    float clock = seconds * effects * star;
    float granules = texture2D(surface, st * vec2(5., 3.) + .003 * clock).g;
    vec2 sampleUV = st + .009 * star * vec2(sin(clock * .3 + 30. * st.y),granules - .5);
    if(gas>.5) sampleUV.x += .0009 * seconds * effects * sin(st.y * 42.);
    float height = texture2D(surface, sampleUV).g;
    if (ready < .5) {
      // Procedural bands remain visible while local textures initialize.
      height = .51 + .18 * sin(32. * st.y + sin(st.x * 18.85)) + .07 * sin(st.y * 102.);
    }
    vec3 color;
    if (star > .5) {
      float heat = clamp(height * .98 + .41 * granules - .32, 0., 1.);
      color = tint * (.68 + heat * 1.24) + .58 * pow(heat, 4.);
      color *= .63 + .37 * sqrt(facing);
      color += tint * rim * .5 * effects;
    } else {
      float light = max(0., dot(n, lightDir));
      vec3 albedo = mix(tint * .16, tint, smoothstep(.19, .56, height));
      albedo += .48 * smoothstep(.47, .83, height);
      if(gas>.5) albedo=mix(tint*.37,tint+.21,smoothstep(.22,.91,height));
      if(rock>.5) albedo=tint*mix(.24,1.22,smoothstep(.24,.76,height));
      color = albedo * (.055 + 1.28 * pow(light, .66));
      color += (1. - rock) * effects * (tint + .18) * rim * (.16 + .86 * light);
    }
    color += vec3(1., .49, .15) * 2. * flash;
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`

const glowFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec2 vDisk;
  uniform vec3 tint;
  uniform float star, flash, seconds;
  void main() {
    #include <logdepthbuf_fragment>
    float h = max(0., length(vDisk) - 1.);
    float angle = atan(vDisk.y, vDisk.x);
    float plume = .08 * sin(13.*angle + sin(5.*angle + seconds)) + .05 * sin(39.*angle - seconds);
    float glow = (.64 + plume)*exp(-9.*h) + .19*exp(-2.*h) + .08*exp(-.89*h);
    vec3 color = sqrt(tint) * star * glow;
    // A short expanding wave makes a change in mass legible at impact.
    float wave = abs(h - (1. - flash) * 2.8);
    color += vec3(1.,.55,.18) * flash * (1.6*exp(-1.6*h) + .65*exp(-16.*wave));
    gl_FragColor = vec4(color, 1. - smoothstep(3.,4.,h));
    gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
  }
`

// Ion tails point away from the luminous body, independently of velocity.
// Orient a soft ribbon along that axis with its width facing the camera.
const tailVertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 st;
  uniform vec3 lightDir;
  void main() {
    st = uv;
    vec3 center = modelMatrix[3].xyz;
    float radius = length(modelMatrix[0].xyz);
    vec3 side = cross(lightDir, normalize(cameraPosition - center));
    side /= max(length(side), .001);
    vec3 offset = -lightDir * uv.x * 11. + side * (uv.y - .5) * (2. + uv.x * 2.8);
    gl_Position = projectionMatrix * viewMatrix * vec4(center + offset * radius, 1.);
    #include <logdepthbuf_vertex>
  }
`

const tailFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec2 st;
  uniform vec3 tint;
  void main() {
    #include <logdepthbuf_fragment>
    float width = abs(st.y - .5);
    float alpha = (.24 * exp(-width * 7.) + .42 * exp(-width * 36.)) * pow(1. - st.x, 2.);
    gl_FragColor = vec4(sqrt(tint), alpha);
    gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
  }
`

/** Recycle vertex buffers. Forecast dashes and solid fading trails are
 * deliberately different, even where an orbit retraces its own history. */
class Path {
  private readonly position = new THREE.BufferAttribute(new Float32Array(512 * 3), 3)
  private readonly colors = new THREE.BufferAttribute(new Float32Array(512 * 4), 4)
  private readonly tint: THREE.Color
  private readonly forecast: boolean
  readonly line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>

  constructor(color: string, forecast: boolean) {
    this.forecast = forecast
    this.tint = new THREE.Color(color).lerp(new THREE.Color('#d7eaff'), forecast ? 0.56 : 0.17)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', this.position.setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('color', this.colors.setUsage(THREE.DynamicDrawUsage))
    geometry.setDrawRange(0, 0)
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    })
    this.line = forecast
      ? new THREE.LineSegments(geometry, material)
      : new THREE.Line(geometry, material)
    this.line.frustumCulled = false
    this.line.renderOrder = forecast ? 1 : 2
  }

  write(points: Vec3[], end?: Vec3) {
    let count = 0
    const { r, g, b } = this.tint
    if (this.forecast) {
      for (let i = 1; i < points.length; i++) {
        const [x, y, z] = points[i - 1]
        const [a, c, d] = points[i]
        this.position.setXYZ(count, x, y, z)
        this.position.setXYZ(count + 1, x + 0.68 * (a - x), y + 0.68 * (c - y), z + 0.68 * (d - z))
        const alpha = 0.72 - (0.32 * i) / points.length
        this.colors.setXYZW(count++, r, g, b, alpha)
        this.colors.setXYZW(count++, r, g, b, alpha)
      }
    } else {
      for (const point of points) {
        this.position.setXYZ(count, ...point)
        this.colors.setXYZW(count, r, g, b, 0.9 * Math.sqrt(count / points.length))
        count++
      }
      if (end) {
        this.position.setXYZ(count, ...end)
        this.colors.setXYZW(count++, r, g, b, 0.94)
      }
    }
    this.line.geometry.setDrawRange(0, count)
    this.position.needsUpdate = this.colors.needsUpdate = true
  }

  dispose() {
    this.line.geometry.dispose()
    this.line.material.dispose()
  }
}

class LabBody {
  readonly group = new THREE.Group()
  readonly forecast: Path
  readonly trail: Path
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  readonly tail?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly uniforms
  private mass: number
  private phase = 0
  private impact = -Infinity
  private lastRadius: number
  private sparks?: ReturnType<typeof debris>

  constructor(
    body: Body,
    sphere: THREE.SphereGeometry,
    plane: THREE.PlaneGeometry,
    texture: THREE.Texture,
  ) {
    const uniforms = {
      tint: { value: new THREE.Color(body.color) },
      lightDir: { value: new THREE.Vector3() },
      surface: { value: texture },
      ready: { value: 0 },
      seconds: { value: 0 },
      effects: { value: 1 },
      star: { value: Number(body.kind === 'star') },
      gas: { value: Number(body.kind === 'gas') },
      rock: { value: Number(body.kind === 'asteroid' || body.kind === 'comet') },
      flash: { value: 0 },
    }
    this.uniforms = uniforms
    this.mass = body.mass
    this.lastRadius = body.radius
    for (const letter of body.id) this.phase = (this.phase * 31 + letter.charCodeAt(0)) % 628
    this.phase *= 0.01
    this.mesh = new THREE.Mesh(
      sphere,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: surfaceVertex,
        fragmentShader: surfaceFragment,
      }),
    )
    this.glow = new THREE.Mesh(
      plane,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: coronaVertex,
        fragmentShader: glowFragment,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    if (body.kind === 'comet') {
      this.tail = new THREE.Mesh(
        plane,
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: tailVertex,
          fragmentShader: tailFragment,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      )
      this.tail.material.forceSinglePass = true
      this.tail.frustumCulled = false
      this.group.add(this.tail)
    }
    this.trail = new Path(body.color, false)
    this.forecast = new Path(body.color, true)
    this.group.add(this.mesh, this.glow, this.forecast.line, this.trail.line)
  }

  update(body: Body, sim: Simulation, seconds: number) {
    const { effects, orbits, trails } = sim.settings
    const { sandbox } = sim
    const uniforms = this.uniforms
    const preview = sandbox.preview === body
    if (body.mass > this.mass && !preview && effects) {
      this.impact = seconds
      this.lastRadius = this.mesh.scale.x
      if (!this.sparks) this.group.add((this.sparks = debris()))
    }
    this.mass = body.mass
    uniforms.seconds.value = seconds
    uniforms.ready.value = Number(!!uniforms.surface.value.image)
    uniforms.effects.value = Number(effects)
    uniforms.flash.value = effects ? Math.max(0, 1 - (seconds - this.impact) / 1.5) : 0
    this.mesh.position.fromArray(body.position)
    const flash = uniforms.flash.value
    this.mesh.scale.setScalar(THREE.MathUtils.lerp(body.radius, this.lastRadius, flash ** 6))
    if (body.kind === 'asteroid') this.mesh.scale.multiplyScalar(0.94).multiply(asteroidShape)
    if (this.sparks) {
      this.sparks.visible = flash > 0
      this.sparks.position.copy(this.mesh.position)
      this.sparks.scale.setScalar(body.radius * (1 + 4 * (1 - flash ** 2)))
      this.sparks.material.opacity = flash * 0.96
    }
    this.mesh.rotation.set(0.16, this.phase + sandbox.time * 0.00048, 0.24)
    this.glow.visible = effects && (body.kind === 'star' || uniforms.flash.value > 0)
    this.glow.position.copy(this.mesh.position)
    this.glow.scale.copy(this.mesh.scale)
    // Use the nearest luminous body, or a distant key light for starless scenes.
    const light: THREE.Vector3 = uniforms.lightDir.value
    light.set(-1.6, 1, 0.84)
    let nearest = Infinity
    for (const other of sandbox.displayBodies) {
      if (other.kind !== 'star' || other === body) continue
      const x = other.position[0] - body.position[0]
      const y = other.position[1] - body.position[1]
      const z = other.position[2] - body.position[2]
      const d2 = x * x + y * y + z * z
      if (d2 > 0 && d2 < nearest) {
        nearest = d2
        light.set(x, y, z)
      }
    }
    light.normalize()
    if (this.tail) {
      this.tail.visible = effects && Number.isFinite(nearest)
      this.tail.position.copy(this.mesh.position)
      this.tail.scale.copy(this.mesh.scale)
    }
    this.forecast.line.visible = orbits || !!sandbox.preview
    this.trail.line.visible = trails && !preview
    if (this.trail.line.visible) this.trail.write(sandbox.trails.get(body.id)!, body.position)
  }

  dispose() {
    this.sparks?.geometry.dispose()
    this.sparks?.material.dispose()
    this.mesh.material.dispose()
    this.glow.material.dispose()
    this.tail?.material.dispose()
    this.trail.dispose()
    this.forecast.dispose()
  }
}

const asteroidShape = new THREE.Vector3(1, 0.8, 1.18)
export class LabScene {
  readonly group = new THREE.Group()
  private readonly overlay = new LabOverlay()
  private draft?: Body
  private pendingForecast = false
  constructor() {
    this.group.add(this.overlay.group)
  }
  private readonly views = new Map<Body, LabBody>()
  private readonly sphere = new THREE.SphereGeometry(1, 64, 48)
  private readonly plane = new THREE.PlaneGeometry(10, 10)
  private readonly textures = new Map<string, THREE.Texture>()
  private predictedAt = -Infinity
  private predictedTime = -1

  private texture(name: string, economy: boolean) {
    const path = `${economy ? 'economy' : 'textures'}/${name}.jpg`
    let texture = this.textures.get(path)
    if (!texture) {
      // Sample encoded channels directly as scalar height/heat maps.
      texture = new THREE.TextureLoader().load(publicAssetUrl(path))
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      this.textures.set(path, texture)
    }
    return texture
  }

  updateOverlay(sim: Simulation, span: number) {
    this.overlay.group.visible = !sim.photo
    if (!sim.photo) this.overlay.update(sim.sandbox, sim.editing ? span : 240)
  }

  update(sim: Simulation, seconds: number) {
    const { sandbox } = sim
    const bodies = sandbox.displayBodies
    const draft = sandbox.preview
    if (this.draft !== draft) {
      // Reuse the preview mesh, paths and materials during pointer movement.
      if (this.draft && draft && this.draft.color === draft.color && this.draft.kind === draft.kind) {
        const view = this.views.get(this.draft)
        if (view) {
          this.views.delete(this.draft)
          this.views.set(draft, view)
          this.pendingForecast = true
        }
      }
      this.draft = draft
    }
    for (const [body, view] of this.views) {
      if (!bodies.includes(body)) {
        this.group.remove(view.group)
        view.dispose()
        this.views.delete(body)
        this.predictedTime = -1
      }
    }
    for (const body of bodies) {
      let view = this.views.get(body)
      if (!view) {
        const map = this.texture(
          body.kind === 'star' ? 'sun' : body.kind === 'gas' ? 'jupiter' : 'moon',
          sim.settings.quality === 'Low',
        )
        view = new LabBody(body, this.sphere, this.plane, map)
        this.views.set(body, view)
        this.group.add(view.group)
        this.predictedTime = -1
      }
      view.update(body, sim, seconds)
    }
    const longForecast = bodies.length <= 4 && bodies.some((b) => b.kind === 'gas')
    const age = seconds - this.predictedAt
    if (!sim.settings.orbits && !draft) this.predictedTime = -1
    else if (
      this.predictedTime < 0 ||
      (this.pendingForecast && age > (bodies.length > 7 ? 0.16 : longForecast ? 0.09 : 0.06)) ||
      (sandbox.time !== this.predictedTime && age >= 0.3) ||
      (bodies.length <= 5 &&
        sandbox.time - this.predictedTime >= 160 &&
        age >= (longForecast ? 0.17 : 0.08))
    ) {
      const forecast = sandbox.predict(true, longForecast)
      for (const [body, view] of this.views) view.forecast.write(forecast.get(body.id)!)
      this.predictedAt = seconds
      this.pendingForecast = false
      this.predictedTime = sandbox.time
    }
  }

  dispose() {
    this.overlay.dispose()
    for (const view of this.views.values()) view.dispose()
    for (const texture of this.textures.values()) texture.dispose()
    this.sphere.dispose()
    this.plane.dispose()
    this.group.clear()
    this.views.clear()
    this.textures.clear()
  }
}
