import { publicAssetUrl } from '../../assetUrl'
import * as THREE from 'three'

// A small, deterministic backup makes each body useful offline even if its
// high-resolution image is missing. Mask textures default to no contribution.
function backup(name: string, hex: string) {
  const width = 128
  const height = 64
  const pixels = new Uint8Array(width * height * 4)
  const color = new THREE.Color(hex).convertLinearToSRGB()
  const bands = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(name)
  const mask = name === 'clouds' || name === 'night'
  const terrain = ['terrain', 'lunar', 'mola'].includes(name)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      const u = (x / width) * Math.PI * 2
      const noise = Math.cos(11 * u + 3 * y) * 0.06 + 0.1 * Math.sin(y * 3 + Math.sin(u * 4))
      const pattern = bands
        ? Math.sin(0.99 * y + 0.11 * Math.sin(6 * u))
        : Math.sin(4 * u + 0.32 * y + Math.cos(y * 0.55)) * Math.cos(5 * u - 0.57 * y)
      const gain = mask ? 0 : 0.87 + noise + 0.23 * pattern
      pixels[i] = Math.min(255, 255 * color.r * gain)
      pixels[i + 1] = Math.min(255, 255 * color.g * gain)
      pixels[i + 2] = Math.min(255, 255 * color.b * gain)
      if (terrain) {
        pixels[i] = pixels[i + 1] = 128
        pixels[i + 2] = 0
      }
      pixels[i + 3] = name !== 'rings' ? 255 : x > 87 && x < 97 ? 16 : 150 + 55 * Math.cos(1.63 * x)
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

function configure(texture: THREE.Texture, name: string) {
  texture.name = name
  texture.colorSpace = ['clouds', 'terrain', 'lunar', 'mola'].includes(name)
    ? THREE.NoColorSpace
    : THREE.SRGBColorSpace
  if (name !== 'rings') texture.wrapS = THREE.RepeatWrapping
  if (name === 'sun') texture.wrapT = THREE.RepeatWrapping
}

// Maximum decoded width for each source. Keep ancillary maps smaller than
// the surface itself, even on Ultra. An 8K RGBA texture with mips is 171 MiB.
const limits: Record<string, number> = {
  mercury: 8192,
  venus: 4096,
  earth: 8192,
  mars: 8192,
  moon: 8192,
  jupiter: 4096,
  saturn: 4096,
  sun: 4096,
  rings: 8192,
  terrain: 4096,
  lunar: 4096,
  mola: 4096,
  clouds: 4096,
  night: 4096,
}

interface Slot {
  name: string
  base: THREE.Texture
  uniform: THREE.IUniform<THREE.Texture>
}

function release(texture: THREE.Texture) {
  texture.dispose()
  if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
}

async function load(name: string, width: number, signal: AbortSignal) {
  const ext = ['rings', 'terrain', 'lunar', 'mola'].includes(name) ? 'png' : 'jpg'
  const url = publicAssetUrl(`textures/${width > 2048 ? 'detail/' : ''}${name}.${ext}`)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Missing map ${url}`)
  // Resize while decoding so overview planets do not all occupy full-size
  // GPU textures. ImageBitmap orientation must be set at decode time.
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
  configure(texture, name)
  texture.anisotropy = width >= 4096 ? 4 : width >= 2048 ? 2 : 1
  texture.needsUpdate = true
  return texture
}

/** Persistent small overview maps and one cancellable close-up set. */
export class SurfaceMaps {
  private slots: Slot[] = []
  private base = new AbortController()
  private detail?: AbortController
  private size = 1024

  uniform(name: string, hex = '#9b8973') {
    const placeholder = backup(name, hex)
    configure(placeholder, name)
    const slot: Slot = { name, base: placeholder, uniform: { value: placeholder } }
    this.slots.push(slot)
    THREE.DefaultLoadingManager.itemStart(name)
    load(name, 1024, this.base.signal)
      .then((texture) => {
        if (!texture) return
        if (this.base.signal.aborted) return release(texture)
        slot.base = texture
        if (slot.uniform.value === placeholder) slot.uniform.value = texture
        release(placeholder)
      })
      .catch(() => {
        /* Keep the procedural substitute. */
      })
      .finally(() => THREE.DefaultLoadingManager.itemEnd(name))
    return slot.uniform
  }

  update(quality: string, focused: boolean) {
    const size =
      !focused || quality === 'Low'
        ? 1024
        : quality === 'Medium'
          ? 2048
          : quality === 'High'
            ? 4096
            : 8192
    if (size === this.size) return
    this.size = size
    this.detail?.abort()
    for (const slot of this.slots) {
      if (slot.uniform.value !== slot.base) release(slot.uniform.value)
      slot.uniform.value = slot.base
    }
    if (size > 1024) {
      this.detail = new AbortController()
      void this.refine(size, this.detail.signal)
    }
  }

  private async refine(size: number, signal: AbortSignal) {
    // Load in priority order, bounding transient memory even for Earth.
    for (const slot of this.slots) {
      if (signal.aborted) return
      let width = Math.min(size, limits[slot.name] ?? 2048)
      if (size === 4096 && ['night', 'terrain'].includes(slot.name)) width = 2048
      try {
        const texture = await load(slot.name, width, signal)
        if (!texture) return
        if (signal.aborted) return release(texture)
        slot.uniform.value = texture
      } catch {
        /* The overview image remains usable. */
      }
    }
  }

  dispose() {
    this.base.abort()
    this.detail?.abort()
    for (const slot of this.slots) {
      if (slot.uniform.value !== slot.base) release(slot.uniform.value)
      release(slot.base)
    }
    this.slots.length = 0
  }
}
