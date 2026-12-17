import axe from 'axe-core'
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { inspectLayout } from './inspect.mjs'

const chromePath=process.env.AUDIT_CHROME || (process.platform==='win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined)
export const launch=()=>chromium.launch({executablePath:chromePath,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
// Some browser errors are expected in the audit: scenarios switch the network off on purpose,
// guests get 401 from the account API, and Google Fonts cannot load in the audit browser.
// Those are listed as 'info'. Anything else stays an error, so real problems are still caught.
export function incidentSeverity(e) {
  const m = e.message || ''
  if (/ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_ABORTED|status of 401/.test(m)) return 'info'
  if (/status of (404|503)/.test(m)) return 'warning'
  return 'error'
}
export const fixedDate='2026-12-05T08:00:00Z'
export const directory=process.env.AUDIT_REPORT || 'e2e/audit/report/'+(process.env.AUDIT_MODE || 'smoke')
const sizes=[[320,640],[375,812],[768,1024],[1024,768],[1440,900]]
const smoke=new Set([1,2,5,6,9,15,18,24,25,28,30,34,36,43,48,55,59,65,70,74,87,89,117])
export function expectedMeasurements(mode) {
  // 114 walkthrough captures and the shared component gallery.
  const allIds=Array.from({length:117},(_,i)=>i+1).filter(id=>id!==38 && id!==94)
  const ids=mode==='full'?allIds:[...smoke]
  const widths=mode==='full'?sizes.map(([width])=>width):mode==='stress'?[375,1440]:[375,768,1440]
  return ids.flatMap(id=>widths.flatMap(width=>(mode==='stress'?['spacing','long-text']:['normal']).map(variant=>[id,width,variant].join('/'))))
}
export async function openBrowser({offline=false}={}){
  const browser=await launch()
  const context=await browser.newContext({serviceWorkers:offline?'allow':'block',timezoneId:'Asia/Kolkata',reducedMotion:'reduce',viewport:{width:1440,height:970}})
  const page=await context.newPage()
  if ((process.env.AUDIT_MODE || 'smoke') === 'smoke') await page.addInitScript({ content: axe.source })
  await page.clock.setFixedTime(new Date(fixedDate))
  const session=await context.newCDPSession(page)
  const incidents=[]
  page.on('pageerror',error=>incidents.push({rule:'console-error',message:error.message}))
  page.on('console',msg=>{if(msg.type()==='error')incidents.push({rule:'console-error',message:msg.text()})})
  page.on('requestfailed',req=>incidents.push({rule:'network-error',message:req.method()+' '+new URL(req.url()).pathname+' '+req.failure()?.errorText}))
  const viewport=(width,height)=>page.setViewportSize({width,height})
  const send=(method,args)=>session.send(method,args)
  const evaluate=expression=>page.evaluate(expression)
  let prior=0
  async function measure(id,title,persona){
    const mode=process.env.AUDIT_MODE || 'smoke'
    const events=incidents.slice(prior);prior=incidents.length
    if(id.startsWith('94-') || (mode!=='full' && !smoke.has(parseInt(id))))return
    const orig=page.viewportSize()
    const scroll=await page.evaluate(()=>scrollY)
    const stress=mode==='stress'
    const widths=mode==='full'?sizes:sizes.filter(([w])=>stress?[375,1440].includes(w):[375,768,1440].includes(w))
    await mkdir(directory,{recursive:true})
    for(const [width,height] of widths){
      for(const variant of stress?['spacing','long-text']:['normal']){
        if(process.env.AUDIT_RESUME==='1' && existsSync(directory+'/'+id+'-'+width+'-'+variant+'.jpg')) continue
        await viewport(width,height)
        // Let React handle responsive layout changes before measuring.
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
        const css=await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'+(variant==='spacing'?'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}':'')})
        if(variant==='long-text')await page.evaluate(()=>{
          window.auditText=[]
          const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
          while(walker.nextNode()){
            const n=walker.currentNode,v=n.textContent
            if(v.trim() && !n.parentElement.closest('style,script,textarea,option')){window.auditText.push([n,v]);n.textContent=v+' '+v.trim().slice(0,Math.ceil(v.trim().length*.4))}
          }
        })
        await page.evaluate(()=>document.fonts.ready)
        const unique=new Map()
        for(const fraction of [0,.5,1]){
          await page.evaluate(f=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),fraction)
          await page.evaluate(()=>new Promise(requestAnimationFrame))
          for(const finding of await page.evaluate(inspectLayout))unique.set([finding.rule,finding.selector,finding.other].join('|'),finding)
        }
        const accessibility = mode === 'smoke' ? await page.evaluate(async () => {
          const result = await window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','best-practice'] },
            resultTypes: ['violations'],
          })
          return result.violations.flatMap(rule => rule.nodes.map(node => ({
            rule: 'axe-' + rule.id, impact: node.impact,
            severity: ['serious','critical'].includes(node.impact) ? 'error' : 'warning',
            selector: node.target.join(' '), message: node.failureSummary || rule.help,
          })))
        }) : []
        const findings=[...unique.values(),...accessibility,...events.map(e=>({...e,severity:incidentSeverity(e)}))]
        const key=id+'-'+width+'-'+variant
        const result={id,title,persona,route:await page.evaluate(() => location.pathname + (location.pathname === '/reset-password' ? '' : location.search)),width,height,variant,findings}
        await writeFile(directory+'/'+key+'.json',JSON.stringify(result))
        const marks=await page.addStyleTag({content:[...new Set(findings.filter(f=>!f.impact).map(f=>f.selector).filter(Boolean))].map(s=>s+'{outline:2px solid red!important}').join('\n') || '/* no findings */'})
        await page.evaluate(()=>scrollTo(0,0))
        await page.screenshot({path:directory+'/'+key+'.jpg',fullPage:true,type:'jpeg',quality:65,timeout:15000})
        await marks.evaluate(el=>el.remove())
        await css.evaluate(el=>el.remove())
        if(variant==='long-text')await page.evaluate(()=>{for(const [n,v] of window.auditText)n.textContent=v;delete window.auditText})
      }
    }
    await viewport(orig.width,orig.height)
    await page.evaluate(y=>scrollTo(0,y),scroll)
  }
  return {browser,page,send,evaluate,viewport,measure,clearIncidents:()=>{prior=incidents.length}}
}
