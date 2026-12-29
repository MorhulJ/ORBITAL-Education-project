// Run from client/ after npm run build. Playwright lives outside the project.
import { preview } from 'vite'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY).href)
const app = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = '/ORBITAL-Education-project/'
const url = 'http://127.0.0.1:' + app.httpServer.address().port + base
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (let run = 1; run <= Number(process.env.RUNS || 3); run++) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: 'en-US',
      serviceWorkers: 'block',
    })
    if (process.env.LOW === '1') {
      // Trigger the startup heuristic without claiming to emulate the hardware.
      await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 2 }))
    }
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 40,
      downloadThroughput: 2500000,
      uploadThroughput: 2500000,
    })
    const issues = []
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) issues.push(m.text().slice(0, 180))
    })
    page.on('response', (r) => {
      if (r.status() >= 400) issues.push([r.url(), r.status()])
    })
    await page.addInitScript((fallback) => {
      const gl = WebGL2RenderingContext.prototype
      if (fallback) {
        // Retain the original method for multiple WebGL contexts. The call below explicitly binds this.
        // oxlint-disable-next-line typescript/unbound-method
        const get = gl.getExtension
        gl.getExtension = function (name) {
          return /compressed_texture|texture_compression/i.test(name) ? null : get.call(this, name)
        }
      }
      const trace = (window.assetTrace = { uploads: [] })
      for (const method of [
        'texImage2D',
        'texSubImage2D',
        'compressedTexSubImage2D',
        'compressedTexImage2D',
      ]) {
        const upload = gl[method]
        gl[method] = function (...args) {
          const result = upload.apply(this, args)
          const width = args.at(-1)?.width || args[method.includes('Sub') ? 4 : 3]
          if (args[1] === 0 && width >= 512 && width <= 8192) {
            const row = { method, width, ms: Math.round(performance.now()) }
            trace.uploads.push(row)
            requestAnimationFrame(() => {
              row.frame = Math.round(performance.now())
            })
          }
          return result
        }
      }
      function frame() {
        const btn = document.querySelector('button.play')
        if (
          btn &&
          !document.querySelector('.loading') &&
          document.querySelector('canvas')?.width &&
          document.querySelector('nav')
        ) {
          if (!trace.ready && btn.title.startsWith('Pause')) {
            trace.ready = Math.round(performance.now())
            btn.click()
          } else if (trace.ready && btn.title.startsWith('Play')) {
            trace.interactive = Math.round(performance.now())
            return
          }
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    }, process.env.FALLBACK === '1')
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.assetTrace.interactive)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1100)
    const trace = await page.evaluate(() => ({
      ...window.assetTrace,
      resources: [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource'),
      ]
        .filter((r) => r.name.startsWith(location.origin))
        .map((r) => ({
          path: new URL(r.name).pathname,
          bytes: r.encodedBodySize,
          transfer: r.transferSize,
          end: Math.round(r.responseEnd),
        })),
    }))
    const images = trace.resources.filter((r) => /\.(png|jpg|webp|ktx2|svg)$/.test(r.path))
    const sum = (rows, key) => rows.reduce((total, r) => total + r[key], 0)
    const summary = {
      chrome: browser.version(),
      run,
      ready: trace.ready,
      interactive: trace.interactive,
      lastUploadFrame: Math.max(...trace.uploads.map((u) => u.frame || 0)),
      uploads: trace.uploads.length,
      compressed: trace.uploads.filter((u) => u.method.startsWith('compressed')).length,
      lastImage: Math.max(...images.map((r) => r.end)),
      images: images.length,
      imageBytes: sum(images, 'bytes'),
      requests: trace.resources.length,
      bodyBytes: sum(trace.resources, 'bytes'),
      transferBytes: sum(trace.resources, 'transfer'),
      issues,
    }
    // Ten surfaces, six ancillary maps and the panorama must have reached WebGL.
    if (summary.uploads < 17 || trace.uploads.some((u) => !u.frame))
      issues.push('Incomplete overview uploads')
    if (issues.length) process.exitCode = 1
    console.log(JSON.stringify(summary))
    if (process.env.TRACE_PREFIX) {
      writeFileSync(
        process.env.TRACE_PREFIX + run + '.json',
        JSON.stringify({ summary, ...trace }, null, 2),
      )
      if (run === 1) await page.screenshot({ path: process.env.TRACE_PREFIX + run + '.png' })
    }
    await page.context().close()
  }
} finally {
  await browser.close()
  app.httpServer.close()
}
