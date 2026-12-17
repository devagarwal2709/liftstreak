import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launch } from './audit/browser.mjs'

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 4281 } })
const base = server.resolvedUrls.local[0]
let browser
try {
  browser = await launch()
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    let release
    const gate = new Promise(resolve => { release = resolve })
    await page.addInitScript(() => {
      window.transitions = 0
      if (document.startViewTransition) {
        const start = document.startViewTransition.bind(document)
        document.startViewTransition = (...args) => {
          window.transitions++
          return start(...args)
        }
      }
    })
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (!url.href.startsWith(base)) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      await gate
      return route.fulfill({ status: 401, json: { error: { message: 'Guest' } } })
    })
    async function check(selector, expected, pseudo = null) {
      const name = await page.locator(selector).first().evaluate((el, p) => getComputedStyle(el, p).animationName, pseudo)
      assert.equal(name, expected, selector)
    }
    for (const app of reducedMotion === 'reduce' ? ['system'] : ['system', 'reduced']) {
      const on = reducedMotion === 'no-preference' && app === 'system'
      if (app === 'reduced') {
        await page.evaluate(() => localStorage.setItem('ls_motion', 'reduced'))
        await page.reload()
      } else await page.goto(base + '#/')
      assert.equal(await page.locator('html').getAttribute('data-motion'), app)
      await check('.today-startup .ui-skeleton i', on ? 'shimmer' : 'none', '::after')
      await page.evaluate(() => { location.hash = '/home' })
      await check('.forge-hero', on ? 'rise-in' : 'none')
      await check('.dial-ring', on ? 'dial-spin' : 'none')
      if (on) {
        await page.mouse.move(0, 0)
        await page.evaluate(async () => {
          await document.fonts.ready
          window.shifts = 0
          new PerformanceObserver(list => {
            for (const item of list.getEntries()) if (!item.hadRecentInput) window.shifts += item.value
          }).observe({ type: 'layout-shift' })
        })
        await page.waitForSelector('.plate[data-active="true"]', { timeout: 10000 })
        await page.getByRole('button', { name: 'Previous feature' }).click()
        await page.waitForTimeout(6200) // One autoplay period while focused.
        await check('.bars[data-active="true"] i', 'bar-grow')
        console.log('Hero layout shift:', await page.evaluate(() => window.shifts))
      }
      await page.getByRole('button', { name: 'Next feature' }).click()
      await page.waitForSelector('.plate[data-active="true"]')
      await page.locator('.home-starts a').first().click()
      await page.waitForURL('**/#/onboarding')
      assert.equal(await page.evaluate(() => window.transitions), on && await page.evaluate(() => !!document.startViewTransition) ? 1 : 0)
      console.log(reducedMotion, app, 'passed')
      if (on) await page.evaluate(() => { location.hash = '/' })
    }
    release()
    if (reducedMotion === 'no-preference') {
      await page.goto(base + '#/settings')
      await page.getByLabel('Reduce motion').selectOption('system')
      assert.equal(await page.evaluate(() => localStorage.getItem('ls_motion')), 'system')
      await page.evaluate(() => {
        sessionStorage.setItem('gf-routine-draft-guest', JSON.stringify({
          name: 'Test session', sessionId: 'test', startedAt: Date.now(),
          exercises: [{ slug: 'Barbell_Squat', name: 'Squat', mode: 'weight', primary: ['quadriceps'] }],
        }))
        sessionStorage.setItem('gf-rest-timer-' + JSON.stringify(['guest', 'custom']), JSON.stringify({
          duration: 60, endsAt: Date.now() + 4000, next: 'Squat',
        }))
        location.hash = '/workout?mode=custom'
      })
      await check('.timer-value.urgent', 'confirm')
      await page.waitForSelector('.timer-bar[data-complete]')
      await check('.rest-clock .progress-ring', 'region')
      await page.locator('input[name="reps"]').first().fill('8')
      await page.locator('input[name="weightKg"]').first().fill('20')
      await page.getByRole('button', { name: 'Complete set' }).first().click()
      await check('[data-just-logged] .logged-label path', 'check')
      console.log('Settings, timer and guest set passed')
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
