import * as THREE from 'three'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { publicAssetUrl } from '@/shared/config/assetUrl'

const packed = new Set(['terrain', 'lunar', 'mola', 'rings'])
const fourK = new Set(['earth', 'clouds', 'night', 'mercury', 'mars', 'moon', 'rings'])

export function mapPath(name: string, width: number) {
  const file = name + (packed.has(name) ? '.png' : '.jpg')
  if (width <= 1024) return 'economy/' + file
  if (width <= 2048) return 'textures/' + file
  if (width === 4096 && fourK.has(name)) return 'textures/high/' + file
  return 'textures/detail/' + file
}

export function release(texture: THREE.Texture) {
  texture.dispose()
  if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
}

async function get(path: string, signal: AbortSignal) {
  const response = await fetch(publicAssetUrl(path), { signal })
  if (!response.ok) throw new Error('Missing map ' + path)
  return response
}

export async function bitmapMap(path: string, width: number, signal: AbortSignal) {
  if (typeof createImageBitmap === 'undefined') {
    const texture = await new THREE.TextureLoader().loadAsync(publicAssetUrl(path))
    if (!signal.aborted) return texture
    release(texture)
    return
  }
  const response = await get(path, signal)
  const bitmap = await createImageBitmap(await response.blob(), {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
    resizeWidth: width,
    resizeQuality: 'high',
  })
  if (signal.aborted) {
    bitmap.close()
    return
  }
  const texture = new THREE.Texture(bitmap)
  texture.needsUpdate = true
  return texture
}

// One bounded transcoder pool per scene. The fallback needs neither WASM nor GPU compression.
export class PlanetTextures {
  private loader?: KTX2Loader
  private disabled = false

  constructor(renderer?: THREE.WebGLRenderer) {
    if (!renderer || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return
    const loader = new KTX2Loader(new THREE.LoadingManager()).detectSupport(renderer)
    const formats = loader.workerConfig
    // These ETC1S albedos require an sRGB-capable target. ETC1 alone lacks sRGB.
    formats.etc1Supported = false
    formats.dxtSupported &&= renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb')
    if (formats.etc2Supported || formats.bptcSupported || formats.dxtSupported) {
      this.loader = loader.setWorkerLimit(2).setTranscoderPath(publicAssetUrl('basis/'))
    }
  }

  private decode(loader: KTX2Loader, data: ArrayBuffer, signal: AbortSignal) {
    return new Promise<THREE.Texture>((resolve, reject) => {
      // A worker can fail before posting a response, e.g. when blocked by the browser.
      const timer = setTimeout(() => {
        this.disabled = true
        finish()
      }, 4000)
      let pending = true
      const cancel = () => finish()
      const finish = (texture?: THREE.Texture) => {
        if (!pending) {
          if (texture) release(texture)
          return
        }
        pending = false
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        if (texture) resolve(texture)
        else reject(new Error('Texture decoding cancelled or unavailable'))
      }
      signal.addEventListener('abort', cancel, { once: true })
      loader.parse(data, finish, cancel)
    })
  }

  async overview(name: string, signal: AbortSignal) {
    const loader = this.loader
    if (loader && !this.disabled && !packed.has(name) && name !== 'night' && name !== 'clouds') {
      try {
        const data = await (await get('economy/' + name + '.ktx2', signal)).arrayBuffer()
        if (signal.aborted) return
        return await this.decode(loader, data, signal)
      } catch {
        if (signal.aborted) return
        // Invalid container, missing worker assets or unsupported decoder.
      }
    }
    return bitmapMap(mapPath(name, 1024), 1024, signal)
  }

  dispose() {
    const loader = this.loader
    this.loader = undefined
    // Only init() increments Three's loader count. Let any pending WASM fetch settle.
    if (loader?.transcoderPending)
      void loader.transcoderPending.finally(() => loader.dispose()).catch(() => {})
  }
}
