import { bitmapMap, release } from './surfaces/assets'
import * as THREE from 'three'

const STAR_COUNT = 39_000
const GALAXY_COUNT = 48

function makeStarField() {
  // Sample solid angle uniformly. The seeded sequence keeps the sky fixed on
  // reload and gives each quality level a subset of the same visible stars.
  let seed = 1931
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const count = GALAXY_COUNT + STAR_COUNT
  const position = new Float32Array(count * 3)
  const appearance = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const phi = random() * Math.PI * 2
    const height = 2 * random() - 1
    const radius = Math.sqrt(1 - height * height)
    position[3 * i] = 900 * radius * Math.cos(phi)
    position[3 * i + 1] = 900 * height
    position[3 * i + 2] = 900 * radius * Math.sin(phi)
    // Negative brightness reserves the wider sprites for distant galaxies.
    appearance[3 * i] = i < GALAXY_COUNT ? -random() : random() ** 3
    appearance[3 * i + 1] = random()
    appearance[3 * i + 2] = random() * 2 * Math.PI
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('appearance', new THREE.BufferAttribute(appearance, 3))
  const material = new THREE.ShaderMaterial({
    // Draw with the opaque background, before any bodies. This avoids depth
    // precision problems when the camera is close to a moon at true scale.
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      pixelRatio: { value: 1 },
      effects: { value: 1 },
    },
    vertexShader: `
      attribute vec3 appearance;
      uniform float time, pixelRatio, effects;
      varying vec3 vColor;
      varying vec3 vProfile;
      void main() {
        float b = appearance.x, tint = appearance.y, phase = appearance.z;
        // A small number of hot blue and cool amber stars surround a much
        // larger neutral population. The brightest cores roll toward white.
        float sparkle = 1.0 + effects * 0.04 * sin(time * (0.6 + tint) + phase);
        vec3 ice = mix(vec3(0.52,0.68,1.0), vec3(0.97,0.98,1.0), smoothstep(0.,.64,tint));
        vec3 hue = mix(ice, vec3(1.0,0.72,0.50), smoothstep(0.7,1.0,tint));
        float size = 2.0 + 1.5 * b + effects*10.0 * smoothstep(0.925,1.0,b);
        vColor = hue * (0.125 + 0.78 * b) * sparkle;
        vProfile = vec3(b, size, phase);
        if (b < 0.0) {
          size = 22.0 - 26.0 * b;
          vColor = hue * 0.42;
          vProfile.y = 1.8 + tint * 2.6;
        }
        gl_PointSize = size * pixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        gl_Position.z = gl_Position.w * .9999;
      }
    `,
    fragmentShader: `
      varying vec3 vColor, vProfile;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p,p);
        if (vProfile.x < 0.0) {
          float a = vProfile.z;
          vec2 uv = mat2(cos(a),-sin(a),sin(a),cos(a)) * p;
          uv.y *= vProfile.y;
          float r = length(uv);
          float arms = 0.79 + 0.21 * cos(2.0 * atan(uv.y,uv.x+1.e-6) + 15.0 * r);
          vec3 core = vec3(1.0,0.89,0.8) * (0.35 * exp(-26.0*r));
          float lane=1.-.25*exp(-abs(uv.y)*40.)*smoothstep(.06,.3,r);
          gl_FragColor = vec4((core + vColor * arms * exp(-5.4*r))*lane, 1.0);
          gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
        } else {
          float width = vProfile.y / (0.83 + 0.65 * vProfile.x);
          float star = exp(-r2 * width * width);
          float halo = vProfile.x * 0.115 * exp(-r2 * 4.0);
          vec3 center=mix(vColor,vec3(1.),.3*smoothstep(.88,1.,vProfile.x));
          gl_FragColor = vec4(center * star + vColor * halo, 1.0);
          gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
        }
      }
    `,
  })
  const points = new THREE.Points(geometry, material)
  points.onBeforeRender = (renderer) => {
    material.uniforms.pixelRatio.value = renderer.getPixelRatio()
  }
  return points
}

export class Sky {
  readonly group = new THREE.Group()
  private readonly stars = makeStarField()
  private readonly panorama = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 96, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: { skyMap: { value: null as THREE.Texture | null }, exposure: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position.z = gl_Position.w * .9999;
        }
      `,
      // This unlit background reads the JPEG in display space and writes
      // directly to the sRGB canvas, preserving its faint dust and star colors.
      fragmentShader: `
        uniform sampler2D skyMap;
        uniform float exposure;
        varying vec2 vUv;
        void main() {
          vec3 haze = texture2D(skyMap, vUv).rgb * vec3(0.82,0.81,0.98);
          gl_FragColor = vec4(vec3(0.009,0.015,0.034) + exposure * haze, 1.0);
          gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
        }
      `,
    }),
  )
  private request?: AbortController
  private width = 0
  private loadedAt: number | undefined

  constructor(quality: string) {
    this.group.renderOrder = -1000
    this.panorama.renderOrder = -1
    this.panorama.rotation.set(-0.355, Math.PI / 2 - 0.24, 0.39, 'XZY')
    this.group.add(this.panorama, this.stars)
    this.selectMap(quality)
  }

  private selectMap(quality: string) {
    const width = quality === 'Ultra' ? 8192 : quality === 'Low' ? 2048 : 4096
    if (this.width === width) return
    this.width = width
    this.request?.abort()
    this.request = new AbortController()
    const { signal } = this.request
    const path = width === 8192 ? 'sky.jpg' : width === 2048 ? 'economy/sky-low.jpg' : 'economy/sky.jpg'
    THREE.DefaultLoadingManager.itemStart(path)
    bitmapMap(path, width, signal)
      .then((map) => {
        if (!map) return
        if (signal.aborted) return release(map)
        map.wrapS = THREE.RepeatWrapping
        map.generateMipmaps = false
        map.minFilter = THREE.LinearFilter
        const sky = this.panorama.material.uniforms.skyMap
        if (sky.value) release(sky.value)
        sky.value = map
      })
      .catch(() => {
        // Retain the previous panorama or the procedural star field.
      })
      .finally(() => THREE.DefaultLoadingManager.itemEnd(path))
  }

  update(camera: THREE.PerspectiveCamera, seconds: number, effects: boolean, quality: string) {
    this.selectMap(quality)
    this.group.position.copy(camera.position)
    const sky = this.panorama.material.uniforms
    if (sky.skyMap.value) {
      this.loadedAt ??= seconds
      sky.exposure.value = Math.min(1, (seconds - this.loadedAt) * 1.6) * (effects ? 0.8 : 0.42)
    }
    const stars = this.stars
    stars.material.uniforms.time.value = seconds
    stars.material.uniforms.effects.value = effects ? 1 : 0
    const count =
      quality === 'Low' ? 8500 : quality === 'Medium' ? 16000 : quality === 'High' ? 26000 : STAR_COUNT
    const start = effects ? 0 : GALAXY_COUNT
    stars.geometry.setDrawRange(start, count + GALAXY_COUNT - start)
  }

  dispose() {
    this.request?.abort()
    const map = this.panorama.material.uniforms.skyMap.value
    if (map) release(map)
    this.panorama.geometry.dispose()
    this.panorama.material.dispose()
    this.stars.geometry.dispose()
    this.stars.material.dispose()
    this.group.clear()
  }
}
