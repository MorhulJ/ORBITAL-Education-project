// Offline conversion only. See ../MATERIALS.md for the external tool versions.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const sharp = createRequire(import.meta.url)(process.env.SHARP_PATH || 'sharp')
const root = 'public'
const output = join(root, 'economy')
const work = mkdtempSync(join(tmpdir(), 'orbital-basis-'))
const png = join(work, 'input.png')
mkdirSync(output, { recursive: true })
mkdirSync(join(root, 'textures/high'), { recursive: true })

async function planet(name, source) {
  const small = sharp(source).resize(1024)
  await small
    .clone()
    .jpeg({ quality: 90, chromaSubsampling: '4:4:4' })
    .toFile(join(output, name + '.jpg'))
  // Compressed uploads cannot use UNPACK_FLIP_Y. Match the JPEG path at encode time.
  await small.flip().removeAlpha().png().toFile(png)
  execFileSync(
    process.env.BASISU || 'basisu',
    [
      '-ktx2',
      '-mipmap',
      '-q',
      '200',
      '-comp_level',
      '2',
      '-max_threads',
      '4',
      '-file',
      png,
      '-output_file',
      join(output, name + '.ktx2'),
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  )
  console.log('Encoded', name)
}

try {
  for (const file of readdirSync(join(root, 'textures'))) {
    if (!file.endsWith('.jpg')) continue
    const name = file.slice(0, -4)
    const path = join(root, 'textures', file)
    if (['clouds', 'night'].includes(name)) {
      await sharp(path).resize(1024).jpeg({ quality: 90 }).toFile(join(output, file))
    } else await planet(name, path)
  }
  for (const file of readdirSync(join(root, 'minor'))) {
    if (file.endsWith('-map.png')) await planet(file.slice(0, -8), join(root, 'minor', file))
  }
  for (const file of ['lunar.png', 'mola.png', 'terrain.png', 'rings.png']) {
    // Keep packed normal channels and ring transparency lossless.
    await sharp(join(root, 'textures', file))
      .resize(1024)
      .png({ compressionLevel: 9 })
      .toFile(join(output, file))
  }
  await sharp(join(root, 'sky.jpg')).resize(4096).jpeg({ quality: 90 }).toFile(join(output, 'sky.jpg'))
  await sharp(join(root, 'sky.jpg'))
    .resize(2048)
    .jpeg({ quality: 90 })
    .toFile(join(output, 'sky-low.jpg'))
  await sharp(join(root, 'textures/detail/rings.png'))
    .resize(4096)
    .png({ compressionLevel: 9 })
    .toFile(join(root, 'textures/high/rings.png'))
  // Avoid transferring the 8K originals for a 4K close-up.
  for (const name of ['mercury', 'earth', 'clouds', 'night', 'moon', 'mars']) {
    await sharp(join(root, 'textures/detail', name + '.jpg'))
      .resize(4096)
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toFile(join(root, 'textures/high', name + '.jpg'))
  }
} finally {
  try {
    unlinkSync(png)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  rmdirSync(work)
}
