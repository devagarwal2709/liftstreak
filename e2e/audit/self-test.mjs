import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { openBrowser } from './browser.mjs'
import { inspectLayout } from './inspect.mjs'

// The fixture needs only the app entry. Skip watching and scanning past audit reports.
const vite=await createServer({
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
  optimizeDeps:{entries:['index.html']},
  logLevel:'error',
})
const {browser,page,measure,clearIncidents}=await openBrowser()
try {
  await vite.listen()
  const url= 'http://127.0.0.1:'+vite.httpServer.address().port
  // Windows can take over 30 seconds to serve the first dev module graph.
  page.setDefaultNavigationTimeout(150000)
  await page.route('**/api/**',route=>route.fulfill({status:401,json:{error:{message:'Guest'}}}))
  await page.route('**/audit-broken-request',route=>route.abort('failed'))
  await page.goto(url+'/dev/audit-fixtures',{waitUntil:'domcontentloaded'})
  await page.getByText('Clean example').waitFor()
  const errors=[]
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const requestFailed=page.waitForEvent('requestfailed',{predicate:r=>r.url().endsWith('/audit-broken-request')})
  await page.getByText('Exercise failure detectors').click()
  await requestFailed
  assert.ok(errors.includes('audit fixture console'))
  await page.evaluate(()=>scrollTo(0,0))
  const top=await page.evaluate(inspectLayout)
  await page.evaluate(()=>scrollTo(0,document.body.scrollHeight))
  const all=[...top,...await page.evaluate(inspectLayout)]
  const rules=all.map(f=>f.rule)
  for(const rule of ['page-overflow','text-overlap','control-obscured','bottom-bar-covers-content','clipped-text','tap-target','font-too-small','orphan-grid','detached-label','cramped-top','tight-stack'])
    assert.ok(rules.includes(rule),'Missing fixture detection: '+rule)
  assert.ok(all.every(f=>!f.selector.startsWith('#clean-control')),'False positive in clean block')
  clearIncidents()
  await page.goto(url+'/dev/ui',{waitUntil:'domcontentloaded'})
  await page.locator('.ui-gallery').waitFor()
  await measure('117-ui-gallery','Shared UI gallery','developer')
  console.log('Layout self-test passed.')
} finally {await browser.close();await vite.close()}
