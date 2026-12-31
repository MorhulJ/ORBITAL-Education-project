import { bitmapMap, PlanetTextures, release } from './surfaces/assets'
import * as T from 'three'
import type { AstroBody } from '@/shared/lib/astronomy'
import type { Surface } from './surfaces'

// Two translucent fans share a camera-facing ribbon. The narrow plasma tail
// points directly away from the Sun and the broader dust component curves off.
function makeTail() {
  const geometry = new T.PlaneGeometry(1, 1, 1, 24)
  const uniforms = { activity: { value: 0 }, time: { value: 0 } }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    uniform float activity;
    varying vec2 vUv;
    void main(){
      vUv=uv;
      vec3 direction = normalize(mat3(viewMatrix)*modelMatrix[3].xyz);
      vec2 side = normalize(vec2(-direction.y,direction.x)+vec2(1.e-6,0.));
      float radius=length(modelMatrix[0].xyz);
      float span=1.5+uv.y*13.;
      vec3 delta = direction * (20. + 48. * activity) * uv.y
                 + vec3(side,0.) * (uv.x-.5)*span;
      gl_Position=projectionMatrix*(modelViewMatrix[3]+vec4(delta*radius,0.));
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform float time,activity;
    varying vec2 vUv;
    void main(){
      #include <logdepthbuf_fragment>
      float x=vUv.x-.5,y=vUv.y;
      float filament=x+.012*sin(22.*y-time)*y;
      float dust=x-.225*y;
      vec3 gas=vec3(.27,.61,1.)*exp(-filament*filament*150.);
      vec3 plume=vec3(1.,.89,.72)*exp(-dust*dust*51.);
      vec3 c=(gas+.35*plume)*pow(1.-y,2.)*activity*.72;
      gl_FragColor=vec4(c,1.);
      gl_FragColor=linearToOutputTexel(sRGBTransferEOTF(gl_FragColor));
    }`,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

function globeShape(id: string, resolution: number) {
  const geo = new T.SphereGeometry(1, resolution, resolution / 2)
  if (['phobos', 'deimos', 'halley'].includes(id)) {
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const h =
        0.92 +
        0.052 * Math.sin(6 * x + 5 * y) * Math.cos(5 * z) +
        0.026 * Math.cos(x * 12 - y * 8 + z * 13)
      pos.setXYZ(
        i,
        x * h,
        y * h * (id === 'halley' ? 0.55 : 0.78),
        z * h * (id === 'deimos' ? 0.84 : 0.72),
      )
    }
    geo.computeVertexNormals()
  }
  return geo
}

/** Generated maps load only when needed. Evict old maps independently of the
 * shared catalogue so visiting every moon doesn't retain them all on the GPU. */
export function createMinorSurface(body: AstroBody, assets: PlanetTextures): Surface {
  const group = new T.Group()
  group.name = body.name
  const material = new T.MeshStandardMaterial({ color: body.color, roughness: 0.98 })
  const globe = new T.LOD()
  const shapes = [globeShape(body.id, 96), globeShape(body.id, 20)]
  globe.addLevel(new T.Mesh(shapes[0], material), 0)
  globe.addLevel(new T.Mesh(shapes[1], material), 1, 0.08)
  if (!body.parent) group.rotation.z = T.MathUtils.degToRad(body.tilt)
  group.add(globe)
  const tail = body.id === 'halley' ? makeTail() : null
  if (tail) group.add(tail)
  const haze = body.id === 'titan'
  const irregular = ['phobos', 'deimos', 'halley'].includes(body.id)
  let request: AbortController | undefined
  let lastActive = -Infinity
  let requestedWidth = 0

  async function load(width: number, signal: AbortSignal) {
    try {
      const map =
        width === 1024
          ? await assets.overview(body.id, signal)
          : await bitmapMap(`minor/${body.id}-map.png`, width, signal)
      if (!map) return
      if (signal.aborted) return release(map)
      if (material.map) release(material.map)
      map.colorSpace = T.SRGBColorSpace
      map.wrapS = T.RepeatWrapping
      material.map = map
      material.color.set(0xffffff)
      if (!haze) material.bumpMap = map
      material.needsUpdate = true
    } catch {
      if (!signal.aborted && width > 1024 && !material.map) await load(1024, signal)
    }
  }

  function clearMap() {
    request?.abort()
    request = undefined
    requestedWidth = 0
    if (!material.map) return
    release(material.map)
    material.map = material.bumpMap = null
    material.color.set(body.color)
    material.needsUpdate = true
  }

  return {
    group,
    releaseDetail: clearMap,
    update(days, seconds, effects, quality, focused) {
      globe.levels[1].distance = group.scale.x * (quality === 'Low' ? 12 : 35)
      material.bumpScale = group.scale.x * (irregular ? 0.012 : 0.003)
      if (focused) {
        lastActive = seconds
        const width = quality === 'Low' ? 1024 : 1280
        if (requestedWidth !== width) {
          request?.abort()
          request = new AbortController()
          requestedWidth = width
          void load(width, request.signal)
        }
      } else if (request && seconds - lastActive > 12) clearMap()
      globe.rotation.y = 2 * Math.PI * (((days * 24) / Math.abs(body.rotation)) % 1)
      if (tail) {
        // The catalogue's physical heliocentric distance determines outgassing.
        const au = group.userData.distanceAU as number
        const u = tail.material.uniforms
        u.activity.value = 1 - T.MathUtils.smoothstep(au, 1, 5.5)
        u.time.value = seconds * 2
        tail.visible = effects && u.activity.value > 0.01
      }
    },
    lock(phase) {
      globe.rotation.y = phase
    },
    dispose() {
      clearMap()
      group.removeFromParent()
      shapes.forEach((shape) => shape.dispose())
      material.dispose()
      tail?.geometry.dispose()
      tail?.material.dispose()
    },
  }
}
