import { spawn } from 'node:child_process'
import { access, mkdir, mkdtemp } from 'node:fs/promises'
import { summarize } from './report.mjs'

const mode=process.argv[2] || 'smoke'
if(!['smoke','full','stress'].includes(mode))throw new Error('Unknown audit mode')
await access('dist/index.html')
await mkdir('e2e/audit/report',{recursive:true})
const folder=await mkdtemp('e2e/audit/report/'+mode+'-')
async function run(file,...args){
  const proc=spawn(process.execPath,['e2e/audit/'+file,...args],{stdio:'inherit',env:{...process.env,AUDIT_MODE:mode,AUDIT_REPORT:folder}})
  await new Promise((resolve,reject)=>{
    proc.once('error',reject)
    proc.once('exit',code=>code===0?resolve():reject(new Error(file+' '+args.join(' ')+' failed')))
  })
}
console.log('Writing audit results to '+folder)
await run('self-test.mjs')
for(const group of (mode==='full'?['dec4','atlas','extra','extra2','startup','flow']:['dec4','atlas']))await run('walkthrough.mjs',group)
await run('offline.mjs')
const result=await summarize(folder,mode)
if(result.errors)process.exitCode=1
