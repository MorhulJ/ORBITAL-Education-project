// Same optional external Playwright installation as measure-assets.mjs.
// Run from client/ after build:bundle. No network services or account required.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY).href)
const app = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const url = 'http://127.0.0.1:' + app.httpServer.address().port + app.config.base
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({
  locale: 'uk-UA',
  viewport: { width: 1024, height: 768 },
  reducedMotion: 'reduce',
  acceptDownloads: true,
})
const key = 'orbital.systems.v1'
const issues = []
page.on('pageerror', (e) => issues.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error') issues.push(e.text())
})
page.setDefaultTimeout(12000)
const find = (selector) => page.locator(selector).first()
const click = (selector) => find(selector).click()
const close = () => page.keyboard.press('Escape')
const settle = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
  )
const ready = async () => {
  await find('.loading').waitFor({ state: 'detached' })
  await find('canvas').waitFor()
  await settle()
}
const files = () => click('.lab-tools button:last-child')
const read = () => page.evaluate((k) => localStorage.getItem(k), key)
const seed = (value) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, value])
const save = async (name) => {
  await find('.lab-panel form input').fill(name)
  await click('.lab-panel .primary')
  await find('.lab-panel [role=status]').waitFor()
}
async function original(selector, expected) {
  const [download] = await Promise.all([page.waitForEvent('download'), click(selector)])
  assert.equal(readFileSync(await download.path(), 'utf8'), expected)
}
async function checkLabels(width, height) {
  await page.setViewportSize({ width, height })
  await settle()
  const { hits, count } = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.object-label:not([hidden])')].filter(
      (el) => el.offsetWidth,
    )
    const panels = [...document.querySelectorAll('.glass,header,#camera-tools')].filter(
      (el) => el.offsetWidth,
    )
    const hits = labels.flatMap((el) =>
      panels
        .filter((panel) => {
          const a = el.getBoundingClientRect(),
            b = panel.getBoundingClientRect()
          return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
        })
        .map((panel) => [el.textContent, panel.className]),
    )
    return { hits, count: labels.length }
  })
  assert.deepEqual(hits, [])
  return count
}
try {
  await page.addInitScript(() => {
    // Count distinct recurring callback identities without adding an animation loop.
    const visits = new Map()
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => {
      visits.set(fn, (visits.get(fn) ?? 0) + 1)
      return request(fn)
    }
    window.loops = () => [...visits.values()].filter((n) => n > 10).length
  })
  await page.goto(url + 'explore')
  await ready()
  const canvas = await find('canvas').elementHandle()
  assert.ok(await checkLabels(1024, 768))
  assert.ok(await checkLabels(568, 320))
  await checkLabels(390, 844)
  await click('.tools > button')
  await find('#camera-tools:popover-open').waitFor()
  await checkLabels(390, 844)
  await close()
  await checkLabels(1024, 768)
  const beforeZoom = await find('.object-label:visible').evaluate((el) => el.style.transform)
  await click('.viewtools button')
  await settle()
  assert.notEqual(await find('.object-label:visible').evaluate((el) => el.style.transform), beforeZoom)
  await click('.viewtools button:nth-of-type(3)')
  await find('#search').fill('Земля')
  await find('#search').press('Enter')
  await find('.details h1').waitFor()
  await checkLabels(1024, 768)
  await checkLabels(390, 844)
  await click('.expand')
  await find('.details.expanded').waitFor()
  await checkLabels(390, 844)
  await checkLabels(1024, 768)
  await close()
  await click('.settings-btn')
  await click('.settings .switch')
  await close()
  await find('main[data-projector=true]').waitFor()
  await checkLabels(568, 320)
  await checkLabels(1920, 1080)
  await click('.settings-btn')
  await click('.settings .switch')
  await close()
  await click('nav a:last-child')
  await files()
  await save('V1')
  const legacy = JSON.stringify(JSON.parse(await read())[0], (k, v) => (k === 'kind' ? undefined : v))
  const bad = '{"bad": 9007199254740993}'
  await close()
  await seed('[' + legacy + ',' + bad + ']')
  await files()
  assert.ok(await find('.lab-panel .primary').isEnabled())
  await original('.lab-saved:last-child .lab-restore', bad)
  await save('Another')
  assert.ok((await read()).includes(bad))
  await click('.lab-saved:last-child button:last-child')
  assert.ok((await read()).includes(bad))
  await click('.lab-saved:last-child .remove')
  assert.equal(JSON.parse(await read()).length, 2)
  await page.getByTitle(/V1/).first().click()
  await find('.lab-panel').waitFor({ state: 'detached' })
  await files()
  assert.equal(await find('.lab-panel form input').inputValue(), 'V1')
  await close()
  await seed('[unfinished')
  await files()
  assert.ok(await find('.lab-panel .primary').isDisabled())
  await original('.recovery button', '[unfinished')
  await click('.recovery button:last-child')
  assert.equal(await read(), '[unfinished')
  await click('.recovery button:last-child')
  assert.equal(await read(), '[]')
  await save('Recovered')
  await close()
  await click('.lab-tools button:first-child')
  assert.match(await find('.lab-metrics dd').innerText(), /\d,\d{3} × 10.*Дж/)
  await close()
  await click('.lab-list-title button')
  const name = find('.lab-editor input[name=name]')
  assert.match(await name.inputValue(), /^Планета /)
  const zoom = find('.placement-camera input')
  const previous = await zoom.inputValue()
  await click('.placement-camera button')
  assert.notEqual(await zoom.inputValue(), previous)
  await name.fill('My experiment')
  await find('.lab-editor select').selectOption('asteroid')
  assert.equal(await name.inputValue(), 'My experiment')
  await page.setViewportSize({ width: 568, height: 320 })
  await settle()
  const action = find('.lab-editor .actions .primary')
  const box = await action.boundingBox()
  assert.ok(box.y >= 0 && box.height >= 44 && box.y + box.height <= 320)
  const fields = find('.lab-editor .lab-fields')
  assert.ok(await fields.evaluate((el) => el.scrollHeight > el.clientHeight && el.clientHeight >= 44))
  await fields.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await settle()
  assert.deepEqual(await action.boundingBox(), box)
  await action.focus()
  await page.keyboard.press('Enter')
  await find('.lab-editor').waitFor({ state: 'detached' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('.settings-btn')
  await click('.settings .choice button:last-child')
  await close()
  await page.locator('.body-row').filter({ hasText: 'My experiment' }).click()
  await click('.edit-tools button')
  assert.equal(await name.inputValue(), 'My experiment')
  await name.fill('Edited')
  await click('.lab-editor .actions .primary')
  await page.locator('.body-row').filter({ hasText: 'Edited' }).waitFor()
  await click('.lab-list-title button')
  assert.match(await name.inputValue(), /^Planet /)
  await close()
  for (let n = 0; n < 3; n++) {
    await page.goBack()
    await find('#search').waitFor()
    await page.goForward()
    await find('.lab-tools').waitFor()
  }
  assert.equal(await page.locator('canvas').count(), 1)
  assert.ok(await canvas.evaluate((el) => el === document.querySelector('canvas')))
  assert.equal(await page.evaluate(() => window.loops()), 1)
  await page.reload()
  await ready()
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en')
  await files()
  assert.match(await find('.lab-restore').innerText(), /Recovered/)
  assert.deepEqual(issues, [])
  console.log(
    'Recovery, raw downloads, bilingual drafts, labels, placement, history and single loop passed.',
  )
} finally {
  await browser.close()
  app.httpServer.close()
}
