import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// Review the embedded decoder copies when upgrading Three. Other license texts come
// directly from the locked distribution, including both portions of Lucide's license.
const packages = new Map([
  ['react', 'LICENSE'],
  ['react-dom', 'LICENSE'],
  ['scheduler', 'LICENSE'],
  ['react-router', 'LICENSE.md'],
  ['@remix-run/route-pattern', 'LICENSE'],
  ['cookie-es', 'LICENSE'],
  ['lucide-react', 'LICENSE'],
  ['three', 'LICENSE'],
  ['@fontsource/space-grotesk', 'LICENSE'],
  ['@fontsource-variable/inter', 'LICENSE'],
  ['vite', 'LICENSE.md'],
])
const publicFiles = [
  'textures/credits.txt',
  'basis/LICENSE.txt',
  'basis/README.md',
  'basis/basis_transcoder.js',
  'basis/basis_transcoder.wasm',
]
const thirdParty = 'THIRD-PARTY-NOTICES.txt'
function notices(root) {
  const read = (file) => {
    const data = readFileSync(join(root, file), 'utf8')
    assert.ok(data.trim(), file + ' is empty')
    return data
  }
  const parts = [
    'ORBITAL Education | Client distribution',
    'Application license: LICENSE.txt',
    read('../LICENSE'),
    'Planetary and sky artwork',
    read('public/textures/credits.txt'),
  ]
  for (const [name, file] of packages) {
    const path = 'node_modules/' + name + '/'
    const { version } = JSON.parse(read(path + 'package.json'))
    if (name === 'three')
      assert.equal(version, '0.180.0', 'Review bundled decoders before upgrading Three.js')
    const source = read(path + file)
    const text = name === 'vite' ? source.split('# Licenses of bundled dependencies')[0] : source
    assert.match(text, /copyright/i)
    parts.push(name + ' ' + version, text)
  }
  parts.push(
    'Three.js embedded KTX2 helpers',
    'ktx-parse 1.1.0',
    read('notices/ktx110.txt'),
    'zstddec 0.0.2 including Zstandard',
    read('notices/zstd0.txt'),
    'Basis Universal 1.50 (see basis/README.md and basis/LICENSE.txt)',
    read('notices/basis150.txt'),
    'Supplementary upstream attribution',
    read('notices/basis-notice.txt'),
    'Zstandard bundled with Basis Universal',
    read('notices/basisZstd.txt'),
    read('public/basis/LICENSE.txt'),
  )
  return new Map([
    ['LICENSE.txt', read('../LICENSE')],
    [thirdParty, parts.join('\n\n')],
  ])
}

export function distributionNotices() {
  let root
  let files
  return {
    name: 'orbital-distribution-notices',
    configResolved(config) {
      root = config.root
      files = notices(root)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        const name = path.startsWith(server.config.base)
          ? path.slice(server.config.base.length)
          : path.slice(1)
        if (!files.has(name)) return next()
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(files.get(name))
      })
    },
    generateBundle(_, bundle) {
      const accounted = new Set()
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        for (const id of Object.keys(chunk.modules)) {
          const segments = id.replaceAll('\\', '/').split('/node_modules/')
          if (segments.length === 1) continue
          const name = segments.at(-1).match(/^(?:@[^/]+\/)?[^/?]+/)[0]
          accounted.add(name)
          assert.ok(packages.has(name) && segments.length === 2, 'Unreviewed runtime license: ' + name)
        }
      }
      console.log(
        'Bundle package IDs: ' + [...accounted].sort((a, b) => a.localeCompare(b, 'en')).join(', '),
      )
      for (const [fileName, source] of files) this.emitFile({ type: 'asset', fileName, source })
    },
    writeBundle({ dir }) {
      for (const [name, text] of files)
        assert.ok(readFileSync(join(dir, name), 'utf8') === text, 'Missing or modified ' + name)
      for (const name of publicFiles)
        assert.ok(
          readFileSync(join(dir, name)).equals(readFileSync(join(root, 'public', name))),
          'Missing or modified ' + name,
        )
      console.log(
        'Verified application MIT, ' +
          packages.size +
          ' package notices, decoder files and image credits.',
      )
    },
  }
}
