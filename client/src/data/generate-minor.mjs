// Offline art generator. Run "node src/data/generate-minor.mjs" at the repo root.
// These are original, illustrative surfaces. No geographic data is implied.
import { deflateSync, crc32 } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
const out = 'public/minor/'
mkdirSync(out, { recursive: true })
const W = 1280,
  H = W / 2,
  R = H / Math.PI
const mix = (a, b, t) => a + (b - a) * t
const clamp = (v) => Math.max(0, Math.min(v, 1))
const smooth = (t) => t * t * (3 - 2 * t)
const TAU = 2 * Math.PI
let seed = 19386
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const basis = Float32Array.from({ length: 65536 }, () => random() - 0.5)
function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    h = i + j * 73 + k * 971
  const u = smooth(x - i),
    v = smooth(y - j),
    w = smooth(z - k)
  return mix(
    mix(
      mix(basis[h & 65535], basis[(h + 1) & 65535], u),
      mix(basis[(h + 73) & 65535], basis[(h + 74) & 65535], u),
      v,
    ),
    mix(
      mix(basis[(h + 971) & 65535], basis[(h + 972) & 65535], u),
      mix(basis[(h + 1044) & 65535], basis[(h + 1045) & 65535], u),
      v,
    ),
    w,
  )
}
function terrain(x, y, z) {
  let sum = 0,
    s = 1
  for (let i = 0; i < 7; i++) {
    sum += noise(x, y, z) * s
    x = x * 2.08 + 15
    y = y * 2.08 + 7
    z = z * 2.08 + 23
    s *= 0.6
  }
  return sum
}

// Impact basins and fissures. Warp the markings with higher frequency noise
// after rasterizing, so the rims break up as they cross older terrain.
function mark(field, id, count) {
  const lava = id === 'io'
  for (let i = 0; i < count; i++) {
    const lat = Math.asin(2 * random() - 1)
    const cx = random() * W,
      cy = H / 2 - lat * R,
      k = Math.max(0.08, Math.cos(lat))
    const r = (0.65 + 38 / (1 + Math.pow(i * 0.21, 0.65))) * (lava ? 0.9 : 1)
    const brightness = random()
    const extent = r * 1.6
    for (let y = Math.max(0, Math.ceil(cy - extent)); y < Math.min(H, cy + extent); y++)
      for (let x = Math.ceil(cx - extent / k); x < cx + extent / k; x++) {
        const d = Math.hypot((x - cx) * k, y - cy) / r
        if (d > 1.6) continue
        const h = y * W + ((x + W) % W)
        const rim = Math.exp(-((d - 1) ** 2) * 27)
        const core = clamp((1 - d) * 4)
        if (lava) field[h] -= 0.8 * clamp((0.55 - d) * 5) + 0.19 * rim
        else
          field[h] +=
            (0.14 + brightness * 0.17) * rim + (id === 'callisto' ? 0.26 * brightness : -0.09) * core
      }
  }
}

const profiles = {
  phobos: ['211915 604637 9e8671 c1afa4 ebd6ba', 4600],
  deimos: ['28211a 6d5f55 a8998a cbbfb1 e8e2d7', 1250],
  io: ['221916 9c4725 e5a736 fce078 fff1c7', 900],
  europa: ['482117 ad6541 d6b393 ebdfbf f8f4ec', 22],
  ganymede: ['251f1d 685749 ab9781 c8baae e6e6e5', 3000],
  callisto: ['221e1c 483b35 706658 b5aa9a f8f1e4', 12400],
  titan: ['8c5720 b96f29 e19f47 f3bd6a f6dbb2', 0],
  enceladus: ['375565 7992a8 bdcedb e3eff6 ffffff', 1350],
  triton: ['624840 9f7560 d3ad98 e5d4cb f9fcff', 350],
  pluto: ['3b2720 7c4931 ca9470 e5c09d f7e2c7', 460],
  ceres: ['292526 534e48 827e78 b1ada4 faf3ee', 10500],
  eris: ['6f7677 969fa1 b5c1c6 d6dcde f6fcff', 310],
  halley: ['161413 423d35 756858 a1917a d3c3b4', 980],
}

function generate(id, count) {
  const base = new Float32Array(W * H),
    result = Buffer.alloc(W * H)
  mark(base, id, count)
  const offset = random() * 70
  for (let row = 0; row < H; row++) {
    const a = (row + 0.5) / R,
      y = Math.cos(a),
      r = Math.sin(a)
    for (let col = 0; col < W; col++) {
      const b = (col + 0.5) / R,
        x = -Math.cos(b) * r,
        z = Math.sin(b) * r
      const detail = terrain(47 * x, 47 * y + offset, 47 * z)
      const large = terrain(3 * x + offset, 3 * y, 3 * z)
      const structure = terrain(9 * x + large, 9 * y + offset, 9 * z + large)
      const scar = base[row * W + ((W + col + Math.round(detail * 2)) % W)]
      let c = 0.5 + 0.4 * large + 0.24 * structure + 0.22 * detail + scar
      if (id === 'io') c = 0.615 + 0.32 * large + 0.35 * structure + 0.23 * detail + scar - 0.17 * y * y
      if (id === 'ganymede') c += 0.07 * Math.tanh(14 * structure)
      if (id === 'callisto') c -= 0.12
      if (id === 'titan')
        c = 0.57 - 0.15 * y + 0.062 * Math.cos(8 * y + large * 0.54) + 0.064 * structure + 0.021 * detail
      if (id === 'eris') c = 0.72 + 0.17 * large + 0.18 * structure + 0.09 * detail + 0.35 * scar
      if (id === 'triton') c += 0.2 * Math.abs(y) - 0.06
      if (id === 'pluto') c += 0.23 * Math.abs(y) - 0.09 + 0.18 * Math.tanh(7 * large)
      if (id === 'europa' || id === 'enceladus') {
        const icy = id === 'enceladus'
        let cuts = 0
        for (let n = 0; n < 10; n++) {
          const q = 29 * n + offset
          const d = Math.abs(noise(1.7 * x + q, 1.7 * y, 1.7 * z) + structure * 0.012 + detail * 0.01)
          cuts += clamp(1 - d * (n < 4 ? 140 : 260)) * 0.45 + clamp(1 - d * 42) * 0.12
        }
        c =
          (icy ? 0.8 : 0.66) +
          0.22 * large +
          0.17 * structure +
          0.12 * detail +
          scar * 0.4 -
          (icy ? 0.48 : 1) * cuts
      }
      result[row * W + col] = Math.round(
        255 * clamp(c + (random() - 0.5) * (id === 'titan' ? 0.008 : 0.047)),
      )
    }
  }
  return result
}
function icon(field, palette, id) {
  const width = 144,
    icon = Buffer.alloc(width * width * 4)
  const irregular = ['phobos', 'deimos', 'halley'].includes(id)
  for (let j = 0; j < width; j++)
    for (let i = 0; i < width; i++) {
      const x = (i + 0.5 - width / 2) / 68,
        y = (width / 2 - j - 0.5) / (irregular ? 52 : 68)
      const edge = irregular ? 0.92 + 0.09 * Math.sin(x * 5 + y * 3) + 0.04 * Math.cos(y * 7 - x * 4) : 1
      if (x * x + y * y >= edge) continue
      const z = Math.sqrt(edge - x * x - y * y)
      const k = Math.floor((Math.atan2(z, -x) * R + W * 0.32) % W) + Math.floor(Math.acos(y) * R) * W
      const l = field[k]
      const light = 0.12 + 1.01 * Math.pow(Math.max(0, 0.61 * z - 0.72 * x + 0.38 * y), 0.61)
      for (let t = 0; t < 3; t++)
        icon[(j * width + i) * 4 + t] = Math.min(255, palette[l * 3 + t] * light)
      icon[(j * width + i) * 4 + 3] = 255
    }
  png(id, width, width, icon)
}
function int(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}
function chunk(name, value) {
  const data = Buffer.concat([Buffer.from(name), value])
  return Buffer.concat([int(value.length), data, int(crc32(data))])
}
function png(name, w, h, pixels, palette) {
  const stride = palette ? w : w * 4
  const raw = Buffer.alloc(h * (stride + 1))
  for (let i = 0; i < h; i++) pixels.copy(raw, i * (stride + 1) + 1, i * stride, (i + 1) * stride)
  writeFileSync(
    out + name + '.png',
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([int(w), int(h), Buffer.from([8, palette ? 3 : 6, 0, 0, 0])])),
      ...(palette ? [chunk('PLTE', palette)] : []),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}
for (const [id, [colors, count]] of Object.entries(profiles)) {
  const pal = Buffer.from(colors.replaceAll(' ', ''), 'hex')
  const table = Buffer.alloc(256 * 3)
  for (let i = 0; i < 256; i++) {
    const k = (i / 256) * 4,
      l = Math.floor(k)
    for (let t = 0; t < 3; t++)
      table[i * 3 + t] = Math.round(mix(pal[l * 3 + t], pal[(l + 1) * 3 + t], k - l))
  }
  const pixels = generate(id, count)
  png(id + '-map', W, H, pixels, table)
  icon(pixels, table, id)
}
