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
      await page.waitForFunction(({ selector, expected, pseudo }) => {
        const el = document.querySelector(selector)
        return el && getComputedStyle(el, pseudo).animationName === expected
      }, { selector, expected, pseudo })
    }
    for (const app of reducedMotion === 'reduce' ? ['system'] : ['system', 'reduced']) {
      const on = reducedMotion === 'no-preference' && app === 'system'
      if (app === 'reduced') {
        await page.evaluate(() => localStorage.setItem('ls_motion', 'reduced'))
        await page.reload()
      } else await page.goto(base)
      assert.equal(await page.locator('html').getAttribute('data-motion'), app)
      await check('.today-startup .loading-label', on ? 'label-sweep' : 'none')
      assert.equal(await page.locator('.today-startup [role=status]').textContent(), 'Loading Today…')
      assert.equal(await page.locator('.today-startup .ui-skeleton i').count(), 2)
      await check('.today-startup .ui-skeleton i', on ? 'shimmer' : 'none', '::after')
      if (on) {
        const paused = await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable:true, value:true })
          document.dispatchEvent(new Event('visibilitychange'))
          const state = getComputedStyle(document.querySelector('.today-startup .loading-label')).animationPlayState
          delete document.hidden
          document.dispatchEvent(new Event('visibilitychange'))
          return state
        })
        assert.equal(paused, 'paused')
      }
      await page.goto(base + 'home')
      await check('.forge-hero', 'none')
      await check('.schedule-preview .sample-week', 'none')
      await check('.home-starts a', 'none')
      await check('.forge-hero .page-title em', on ? 'ink' : 'none')
      await check('.plate-seat', on ? 'seat-plate' : 'none')
      assert.equal(await page.locator('.plate-seat').count(), 3)
      assert.equal(await page.locator('.iron').first().evaluate(el => getComputedStyle(el,'::after').animationName), on ? 'steel-flash' : 'none')
      for (const selector of ['.forge-hero','.scene-light']) {
        assert.doesNotMatch(await page.locator(selector).evaluate(el => getComputedStyle(el).backgroundImage), /radial-gradient/)
      }
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => ['seat-plate','steel-flash'].includes(a.animationName)).map(a => a.finished)))
      assert.equal(await page.locator('.plate-stack').evaluate(el => el.getAnimations({subtree:true}).length), 0)
      await page.getByRole('button', { name: '5 days' }).click()
      assert.equal(await page.locator('.plate-stack').evaluate(el => el.getAnimations({subtree:true}).length), 0)
      const primary = page.locator('.home-starts .btn-primary')
      await primary.hover({ position:{ x:16, y:14 } })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      for (const selector of ['.scene-light', '.iron', '.home-starts .btn-primary']) {
        assert.equal(await page.locator(selector).first().evaluate(el => Boolean(el.style.transform || el.style.translate)), on, selector)
      }
      await check('.schedule-preview .sample-week', on ? 'daily-fade' : 'none')
      await page.locator('.home-starts a').first().click()
      await page.waitForURL('**/onboarding')
      assert.equal(await page.evaluate(() => window.transitions), on && await page.evaluate(() => !!document.startViewTransition) ? 1 : 0)
      console.log(reducedMotion, app, 'passed')
      if (on) await page.evaluate(() => history.replaceState(null, '', '/'))
    }
    release()
    if (reducedMotion === 'no-preference') {
      await page.goto(base + 'settings')
      await page.getByLabel('Reduce motion').selectOption('system')
      await check('.settings-grid > section', 'none')
      await page.locator('.settings-resets summary').press('Enter')
      const reset = page.getByRole('button', { name: 'Reset this week’s meal plan' })
      await reset.press('Enter')
      await page.waitForSelector('dialog[open] [data-initial-focus]:focus')
      await page.keyboard.press('Escape')
      await page.waitForSelector('.settings-resets button:focus')
      await page.getByLabel('Reduce motion').selectOption('reduced')
      await check('.settings-resets .stack', 'none')
      await page.getByLabel('Reduce motion').selectOption('system')
      assert.equal(await page.evaluate(() => localStorage.getItem('ls_motion')), 'system')
      await page.evaluate(() => {
        sessionStorage.setItem('gf-routine-draft-guest', JSON.stringify({
          name: 'Test session', sessionId: 'test', startedAt: Date.now(),
          exercises: [{ slug: 'Barbell_Squat', name: 'Squat', mode: 'weight', primary: ['quadriceps'] },
            { slug: 'Plank', name: 'Plank', mode: 'time', primary: ['abdominals'] }],
        }))
        sessionStorage.setItem('gf-rest-timer-' + JSON.stringify(['guest', 'custom']), JSON.stringify({
          duration: 60, endsAt: Date.now() + 4000, next: 'Squat',
        }))
        location.assign('/workout?mode=custom')
      })
      await check('.timer-value.urgent', 'confirm')
      await page.waitForSelector('.timer-bar[data-complete]')
      await check('.rest-clock .progress-ring', 'region')
      await page.locator('.logger-nav').first().getByRole('button',{name:'Next exercise'}).click()
      await page.waitForSelector('#custom-lift-Plank:focus')
      await check('#custom-lift-Plank h3', 'panel-in')
      await page.locator('.logger-nav').last().getByRole('button',{name:'Previous exercise'}).click()
      await page.waitForSelector('#custom-lift-Barbell_Squat:focus')
      await page.locator('input[name="reps"]').first().fill('8')
      await page.locator('input[name="weightKg"]').first().fill('20')
      await page.getByRole('button', { name: 'Complete set' }).first().click()
      await check('[data-just-logged]', 'log-pop')
      await check('[data-just-logged] .logged-label path', 'tick')
      assert.equal(await page.locator('.timer-value').getAttribute('aria-live'), 'off')
      await page.getByRole('button', { name:'Finish workout', exact:true }).click()
      await check('.finish-burst i', 'burst')
      await check('.recap-metrics div', 'rise-in')
      await page.emulateMedia({ reducedMotion:'reduce' })
      await check('.finish-burst i', 'none')
      assert.equal(await page.locator('.recap-metrics dd').first().innerText(), '1')
      console.log('Settings, timer, guest set and completion passed')
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
  const touch = await browser.newPage({ hasTouch:true, isMobile:true, viewport:{width:375,height:812},
    serviceWorkers:'block', reducedMotion:'no-preference' })
  await touch.route('**/*', route => {
    const url = route.request().url()
    if (!url.startsWith(base)) return route.abort()
    return url.includes('/api/') ? route.fulfill({ status:401, json:{error:{message:'Guest'}} }) : route.continue()
  })
  await touch.goto(base + 'home')
  await touch.locator('.plate-seat').first().waitFor()
  await touch.emulateMedia({ reducedMotion:'reduce' })
  await touch.waitForSelector('.plate-stack[data-enter=false]')
  await touch.emulateMedia({ reducedMotion:'no-preference' })
  assert.equal(await touch.locator('.plate-stack').evaluate(el => el.getAnimations({subtree:true}).length), 0)
  const cdp = await touch.context().newCDPSession(touch)
  for (const y of [650,550,450,350,250]) {
    await cdp.send('Input.dispatchTouchEvent', { type:y===650?'touchStart':'touchMove', touchPoints:[{x:182,y}] })
  }
  await cdp.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] })
  await touch.waitForFunction(() => scrollY > 0)
  for (const days of [6,3,5]) await touch.getByRole('button',{name:days+' days'}).tap()
  await touch.waitForSelector('.preview-switch button[aria-pressed=true]:text("5 days")')
  await touch.locator('.home-starts a').first().press('Enter')
  await touch.waitForURL('**/onboarding')
  await touch.goBack()
  await touch.waitForSelector('.plate-stack[data-enter=false]')
  await touch.close()
  console.log('Touch scrolling, interrupted preview, keyboard navigation and Back passed')
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
