// Same optional external Playwright installation as measure-assets.mjs.
// Run from client/ after build:bundle. No network services or account required.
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
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: 'en-US',
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const find = (selector) => page.locator(selector)
  const key = (name) => page.keyboard.press(name)
  const click = (selector) => find(selector).first().click()
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
        ),
    )
  async function checkLayout(context) {
    await settle()
    const problems = await page.evaluate(() => {
      const issues = []
      const root = document.querySelector('dialog[open]') ?? document
      for (const el of root.querySelectorAll(
        'button,nav a,input,select,summary,.credit,.glass,header',
      )) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue
        const label = el.title || el.className || el.tagName
        if (!el.matches('.glass,header') && (r.width < 43.99 || r.height < 43.99))
          issues.push([label, r.width, r.height])
        if (r.x < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)
          issues.push([label, 'overflow'])
      }
      return issues
    })
    assert.deepEqual(problems, [], context + JSON.stringify(problems))
  }
  await page.goto(url)
  await find('.loading').waitFor({ state: 'detached' })
  const canvas = await find('canvas').elementHandle()
  await find('canvas').focus()
  await key('Space')
  await find('.play[title^="Play"]').waitFor()
  await checkLayout('Phone')
  await find('.settings-btn').focus()
  await key('Enter')
  await key('Tab')
  assert.ok(await find('.settings :focus').count())
  assert.equal(await find('.settings .switch').nth(1).getAttribute('aria-checked'), 'true')
  await key('Escape')
  await find('.settings-btn:focus').waitFor()
  await key('/')
  await find('#search:focus').waitFor()
  await page.keyboard.type('Ear')
  await key('Escape')
  assert.equal(await find('#search').inputValue(), '')
  await page.keyboard.type('Earth')
  await key('Enter')
  await settle()
  assert.equal(await find('.details h1').innerText(), 'Earth')
  await click('.expand')
  await checkLayout('Expanded')
  await click('.rate')
  await key('Escape')
  assert.equal(await find('.details').count(), 1)
  await key('Escape')
  await click('.settings-btn')
  await click('.settings .choice button:first-child')
  await click('.settings .switch')
  await checkLayout('Settings')
  await key('Escape')
  await find('main[data-projector=true]').waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'uk')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await checkLayout(width + 'x' + height)
    if (width === 320) {
      await click('.tools > button')
      await click('#camera-tools button:nth-child(3)')
      await find('.photo-hud').waitFor()
      await checkLayout('Photo')
      await key('Escape')
    }
  }
  await click('nav a:last-child')
  await click('.lab-tools button:first-child')
  await checkLayout('Measurements')
  await key('Escape')
  await find('.lab-tools button:first-child:focus').waitFor()
  await click('.lab-list-title button')
  await checkLayout('Editor')
  await key('Escape')
  await page.goBack()
  await page.goForward()
  await settle()
  assert.equal(await find('canvas').count(), 1)
  assert.equal(await canvas.evaluate((el) => el === document.querySelector('canvas')), true)
  assert.deepEqual(errors, [])
  console.log('Accessibility smoke passed in headless Chrome across seven viewport sizes.')
} finally {
  await browser.close()
  app.httpServer.close()
}
