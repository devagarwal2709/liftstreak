import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, writeFile, mkdtemp } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const output = resolve('dist')
let signedIn = true
let failSet = false
let canImport = true
const squat = 'Barbell_Squat'
const session = {id:'sync-session',prescription:{name:'Sync test',exercises:[{id:squat,name:'Squat',sets:3,reps:8,repRange:'8–12',restSeconds:90}]},
  sets:[{id:'saved-set',exerciseSlug:squat,setNumber:1,reps:8,weightKg:30,done:true}]}
let failCustomResponse = true
const customRows = new Map()
const customSends = []
const api = {
  '/api/v1/custom-workouts': async req => {
    if (req.method === 'POST') {
      let body = ''
      for await (const chunk of req) body += chunk
      const row = JSON.parse(body)
      customSends.push(row.id)
      customRows.set(row.id,row)
      if (failCustomResponse) return [503,{error:{message:'Custom response interrupted'}}]
      return [200,row]
    }
    const kind = new URL(req.url,'http://localhost').searchParams.get('kind')
    return [200,{rows:[...customRows.values()].filter(row=>row.kind === kind)}]
  },
  '/api/v1/sessions/sync-session/sets': async req => {
    let data=''
    for await (const chunk of req) data+=chunk
    if(failSet) return [503,{error:{message:'Temporarily unable to save this set.'}}]
    session.sets.push(JSON.parse(data))
    return [200,{session}]
  },
  '/api/v1/me': () => signedIn
    ? [200, {user:{id:'smoke-user',email:'ui@example.test',privacyConsentAt:'2026-11-01'}, profile:{goal:'build_muscle',experience:'never',days:'3',
       equipment:'full_gym',unit:'kg',bodyweightKg:75,injuries:'',planStartDate:'2026-10-20'}, canImport:false}]
    : [401, {error:{message:'Please log in'}}],
  '/api/v1/me/local-import': () => { canImport = false; return [200, { imported:false, skippedFavourites:0 }] },
  '/api/v1/auth/refresh': () => [401, {error:{message:'Please log in'}}],
  '/api/v1/exercises/favourites': () => [200, {slugs:[]}],
  '/api/v1/exercises/test-movement': () => [200,{name:'Test movement',category:'strength',level:'beginner',equipment:'barbell',primary:[],secondary:[],instructions:['Test instruction'],images:['test/0.jpg','test/1.jpg'],similar:[]}],
  '/api/v1/exercises/meta': () => [200, {total:876, muscles:['quadriceps'], equipment:['barbell'], levels:['beginner']}],
  '/api/v1/exercises': () => [200, {items:[], total:0}],
  '/api/v1/sessions': () => [200, {sessions:[session]}],
  '/api/v1/sessions/progress': () => [200, {progress:{}}],
}
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp' }
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  if (path.startsWith('/api/')) {
    const [status, data] = await (api[path] ?? (() => [404, {error:{message:'Not found'}}]))(req)
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
    return
  }
  try {
    const file = join(output, path === '/' || (req.headers['sec-fetch-mode'] === 'navigate' && !extname(path)) ? 'index.html' : path)
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file))
  } catch {
    res.end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port
const {browser,page,send,evaluate,measure}=await openBrowser({offline:true})
try {
  const until=(expression,label)=>page.waitForFunction(expression,undefined,{timeout:15000})
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width:1440, height:1060, deviceScaleFactor:1, mobile:false })
  await page.goto(url + '/workout', {waitUntil:'domcontentloaded'})


  await send('Emulation.setTimezoneOverride', {timezoneId:'Asia/Kolkata'})
  await send('Network.enable')
  await until('document.querySelector(".gym-actions")','Signed-in workout cached')
  await until('navigator.serviceWorker.controller','Public app shell cached')
  assert.ok(await page.evaluate(async () => {
    const nutrition = document.querySelector('link[rel="prefetch"][href*="/assets/Nutrition-"]')
    return !!nutrition && !!(await caches.match(nutrition.href))
  }), 'Nutrition module cached before first visit')
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await evaluate('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.includes("Log same set")).click()')
  await until('document.querySelector(".workout-sync")?.textContent.includes("Sync pending") && document.querySelectorAll(".done-set").length===2','Set saved locally while offline')
  assert.equal(session.sets.length,1)
  await send('Page.reload')
  await until('document.querySelector(".workout-sync")?.textContent.includes("Sync pending") && document.querySelectorAll(".done-set").length===2','Set stays queued after refresh while offline')
  await evaluate('document.querySelector(".workout-sync").scrollIntoView({block:"center"})')
  const shot=id=>process.env.AUDIT_MODE==='guide'
    ? page.screenshot({path:process.env.AUDIT_REPORT+'/'+id+'.jpg',type:'jpeg',quality:84})
    : measure(id,id,'active')
  await pause(150)
  await shot('87-sync-pending')
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.getByRole('button', {name:'Try sync again'}).click()
    await until('document.querySelector(".sync-queue")?.textContent.includes("1 set saved")', 'Retry keeps one queued set')
    assert.equal(session.sets.length,1)
  }
  await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
  await until('document.body.textContent.includes("Offline sets synced.") || document.querySelector(".workout-sync")?.textContent.includes("Synced to your account")','Queued set synced')
  await pause(150)
  await evaluate('window.scrollTo(0,0)')
  await pause(140)
  await shot('88-sync-complete')
  assert.equal(session.sets.length, 2, 'Reconnect must append exactly one queued set')

  // Real IndexedDB in a separate, disposable browser context. Simulate a committed
  // write whose acknowledgement never reaches the client.
  const sandbox = await browser.newPage({ serviceWorkers: 'block' })
  await sandbox.route(url + '/**', route => {
    const path = new URL(route.request().url()).pathname
    if (['/offlineWorkout.js', '/displayDate.js'].includes(path)) {
      return route.fulfill({ path: 'src/lib' + path, contentType: 'text/javascript' })
    }
    return route.fulfill({ contentType: 'text/html', body: '<title>Queue test</title>' })
  })
  await sandbox.goto(url)
  const results = await sandbox.evaluate(async () => {
    const { offlineData, clearOffline } = await import('/offlineWorkout.js')
    const date = '2026-12-01'
    const view = { id: 'session', entries: { Pushups: { sets: [{ id: 'one' }, { id: 'two' }] } } }
    const writes = []
    let online = true
    const server = {
      async saveSet(day, workout, slug, index, patch, owner) {
        if (!online) throw new TypeError('Offline')
        writes.push([owner, day, workout.id, slug, index, workout.entries[slug].sets[index].id, patch.reps])
        if (writes.length === 2) throw new TypeError('Lost response')
        return workout
      },
      async loadWorkout() { throw new TypeError('Offline') },
    }
    const client = owner => offlineData(server, owner, () => {})
    const log = (owner, index) => client(owner).saveSet(date, view, 'Pushups', index, { done: true, reps: 10 })
    await log('a', 0)
    await client('a').sync()
    const onlineCount = writes.length
    const lost = await log('a', 1)
    await client('b').sync()
    const afterSwitch = writes.length
    await client('a').sync()
    await client('a').sync()
    online = false
    await log('a', 0)
    await log('b', 0)
    await clearOffline('a')
    const cleared = await client('a').loadWorkout(date).then(() => false, () => true)
    const otherPending = (await client('b').loadWorkout(date)).syncPending
    online = true
    await client('a').sync()
    await client('b').sync()
    return { onlineCount, pending: lost.syncPending, afterSwitch, writes, cleared, otherPending }
  })
  assert.equal(results.onlineCount, 1)
  assert.equal(results.pending, true)
  assert.equal(results.afterSwitch, 2)
  assert.deepEqual(results.writes[1], results.writes[2], 'Retry must address the same server upsert slot')
  assert.deepEqual(results.writes.map(write => write[0]), ['a', 'a', 'a', 'b'])
  assert.equal(results.cleared, true)
  assert.equal(results.otherPending, true)
} finally { await browser.close();server.closeAllConnections();server.close() }
