import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launch } from './audit/browser.mjs'

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 4278 } })
const base = server.resolvedUrls.local[0]
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  let signedIn = false
  const user = { id: 'routes-test', email: 'test@example.invalid', privacyConsentAt: '2026-01-01' }
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (!url.href.startsWith(base)) return route.abort()
    if (!url.pathname.startsWith('/api/v1/')) return route.continue()
    const path = url.pathname.slice(7)
    const send = (json, status = 200) => route.fulfill({ json, status })
    if (path === '/auth/login' || path === '/auth/register') signedIn = true
    if (path === '/auth/logout') signedIn = false
    if (path === '/me' || path === '/auth/register' || path === '/auth/login' || path === '/auth/refresh')
      return signedIn ? send({ user, profile: null, canImport: false }) : send({ error: { message: 'Guest' } }, 401)
    if (path === '/exercises/favourites') return send({ slugs: [] })
    if (path === '/exercises/meta') return send({ muscles: ['quadriceps'], equipment: [], levels: [] })
    if (path === '/exercises') return send({ items: [{ slug: 'Barbell_Squat', name: 'Barbell squat',
      primary: ['quadriceps'], equipment: 'barbell' }], total: 1 })
    if (path === '/exercises/Barbell_Squat') return send({ slug: 'Barbell_Squat', name: 'Barbell squat',
      equipment: 'barbell', primary: ['quadriceps'], secondary: [], instructions: [], images: [] })
    if (path.startsWith('/exercises/')) return send({ error: { message: 'Missing' } }, 404)
    return send({})
  })
  const visit = async path => {
    await page.goto(new URL(path, base).href)
    await page.locator(signedIn ? '.site-account summary:text("Account")' : '.site-account a:text("Log in")').waitFor()
  }
  async function tabs(expected, logo) {
    assert.deepEqual(await page.locator('#site-links a').allTextContents(), expected.split(' '))
    assert.equal(await page.locator('nav .site-brand').getAttribute('href'), logo)
  }
  // Direct visits must work without first loading the root page.
  for (const path of ['/', '/home', '/plan', '/settings', '/privacy', '/onboarding', '/body-progress',
    '/history', '/workout', '/muscles', '/exercises', '/exercises/Barbell_Squat', '/nutrition',
    '/coach', '/login', '/register', '/forgot-password', '/reset-password']) {
    const response = await page.goto(new URL(path, base).href)
    assert.equal(response.status(), 200, path)
    await page.locator('main h1').first().waitFor({ state: 'attached' })
    assert.equal(new URL(page.url()).hash, '')
    assert.doesNotMatch(await page.title(), /Page not found|Something broke/)
  }
  const deep = '/muscles?muscle=biceps'
  await visit('/#' + deep)
  await page.getByText('Biceps brachii').waitFor()
  assert.equal(page.url(), new URL(deep, base).href)
  await page.reload()
  await page.getByText('Biceps brachii').waitFor()
  assert.equal(page.url(), new URL(deep, base).href)
  const reset = '/reset-password?token=' + 'a'.repeat(64)
  for (const link of [reset, '/#' + reset]) {
    await visit(link)
    await page.locator('#account-password').waitFor()
    assert.equal(page.url(), new URL(reset, base).href)
    assert.equal(await page.locator('link[rel=canonical]').evaluate(el => el.href.includes('token=')), false)
  }
  await visit('/home')
  await tabs('Home Plan Exercises Nutrition', '/home')
  assert.deepEqual(await page.locator('.home-starts a, .home-quick-links a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
    ['/onboarding', '/workout?mode=custom', '/onboarding?setup=nutrition', '/nutrition?view=diary', '/muscles', '/exercises'])
  await page.getByRole('link', {name:'Log a workout',exact:true}).first().click()
  await page.waitForURL('**/workout?mode=custom')
  await page.goBack()
  await page.waitForSelector('.plate-stack[data-enter="false"]')
  for (const path of ['/onboarding?setup=nutrition', '/nutrition?view=diary']) {
    await page.locator('.home-quick-links a[href="' + path + '"]').click()
    await page.waitForURL(new URL(path, base).href)
    await page.goBack()
    await page.locator('.forge-hero').waitFor()
  }
  await page.getByRole('button', { name: '6 days' }).click()
  await page.getByText('Use this week').click()
  await page.waitForURL('**/onboarding?days=6')
  await page.evaluate(() => localStorage.setItem('gf_body_2026-01-01', '{}'))
  await visit('/muscles?muscle=biceps')
  await page.getByText('Biceps brachii').waitFor()
  await tabs('Today Plan Workout History Exercises Nutrition', '/')
  assert.equal(await page.getByRole('button', { name: 'Biceps', exact: true }).getAttribute('aria-pressed'), 'true')
  await page.locator('.site-account a.account-link').click()
  await page.locator('#account-email').fill(user.email)
  await page.locator('#account-password').fill('SampleOnly123')
  await page.locator('.auth-form .btn-primary').click()
  await page.waitForURL('**/muscles?muscle=biceps')
  await page.getByText('Biceps brachii').waitFor()
  await tabs('Today Plan Workout History Exercises Nutrition Coach', '/')
  const account = page.locator('.site-account summary:text("Account")')
  await account.click()
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await page.waitForSelector('dialog[open] [data-initial-focus]:focus')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.account-menu summary:focus')
  await visit('/exercises/missing-exercise')
  await page.getByRole('heading', { name: 'Exercise not found' }).waitFor()
  assert.equal(await page.locator('main .btn-primary').getAttribute('href'), '/exercises')
  await visit('/reset-password?token=invalid')
  await page.getByText('Request a new link').waitFor()
  await visit('/missing')
  await page.getByText('Page not found', { exact: true }).waitFor()
  await account.click()
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, log out' }).click()
  await page.waitForURL('**/home')
  await visit('/exercises/squat')
  await page.getByRole('link', { name: 'Add to workout' }).click()
  await page.getByText('Exercise order').waitFor()
  await page.getByRole('button', { name: 'Start logging' }).click()
  await page.locator('#custom-lift-Barbell_Squat').waitFor()
  await page.locator('#custom-lift-Barbell_Squat h3 a').click()
  await page.getByRole('link', { name: '← Workout' }).click()
  await page.locator('#custom-lift-Barbell_Squat').waitFor()
  await visit('/exercises/bench')
  await page.getByRole('button', { name: 'Add to workout', exact: true }).click()
  await page.getByRole('link', { name: 'Open workout', exact: true }).waitFor()
  const count = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('gf-routine-draft-guest')).exercises.length)
  assert.equal(await count(), 2)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  assert.equal(await count(), 1)
  await page.getByRole('button', { name: 'Add to workout', exact: true }).click()
  await page.getByRole('link', { name: 'Open workout', exact: true }).click()
  await page.locator('#custom-lift-Barbell_Bench_Press_-_Medium_Grip').waitFor()
  await page.locator('#custom-lift-Barbell_Squat').waitFor()
  const filtered = '/exercises?muscle=quadriceps&sort=name-desc'
  await visit(filtered)
  await page.locator('.library-card-link').click()
  await page.waitForURL('**/exercises/Barbell_Squat')
  await page.getByRole('link', { name: '← Library' }).click()
  await page.waitForURL('**' + filtered)
  assert.equal(await page.locator('.library-toolbar select').first().inputValue(), 'name-desc')
  await visit('/register')
  await page.locator('#account-email').fill(user.email)
  await page.locator('#account-password').fill('SampleOnly123')
  await page.locator('.privacy-consent input').check()
  await page.locator('.auth-form .btn-primary').click()
  await page.waitForURL('**/onboarding')
  assert.deepEqual(errors, [])
  console.log('Route checks passed')
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
