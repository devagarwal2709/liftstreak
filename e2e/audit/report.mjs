import { access, readdir, readFile, writeFile } from 'node:fs/promises'
import { expectedMeasurements } from './browser.mjs'
import { join } from 'node:path'

export async function summarize(folder, mode) {
  const allowlist=JSON.parse(await readFile('e2e/audit/audit-allowlist.json','utf8'))
  if(!allowlist.every(e=>e.reason?.trim() && e.selector?.trim() && e.rule))throw new Error('Each exception needs a selector, rule and reason.')
  const files=(await readdir(folder)).filter(f=>/^\d+-.+\.json$/.test(f)).sort()
  const screens=[]
  const summary={}
  const axe={critical:0, serious:0, moderate:0, minor:0}
  let errors=0,warnings=0,info=0
  const repeated=new Map()
  const unique={errors:new Set(),warnings:new Set()}
  const details=[]
  const cases=new Set()
  for(const name of files){
    const screen=JSON.parse(await readFile(join(folder,name),'utf8'))
    await access(join(folder,name.replace(/\.json$/,'.jpg')))
    screen.findings=screen.findings.filter(f=>!allowlist.some(a=>a.selector===f.selector && a.rule===f.rule))
    cases.add(screen.id)
    for(const f of screen.findings){
      if (f.impact) axe[f.impact]++
      summary[f.rule]=(summary[f.rule]||0)+1
      const shape=(f.selector||'').replace(/:nth-child\(\d+\)/g,'')+' | '+(f.other||'').replace(/:nth-child\(\d+\)/g,'')
      const key=f.rule+' | '+shape
      const entry=repeated.get(key)||{rule:f.rule,severity:f.severity,shape,count:0,screens:new Set()}
      entry.count++;entry.screens.add(screen.id);repeated.set(key,entry)
      if(f.severity==='error'){errors++;unique.errors.add(key)}
      else if(f.severity==='info')info++
      else{warnings++;unique.warnings.add(key)}
    }
    screens.push(screen)
    if(screen.findings.length){
      details.push('### '+screen.id+' � '+screen.width+'px � '+screen.variant,'',screen.route+' � '+screen.persona,'')
      for(const f of screen.findings)details.push('- '+f.severity+' � '+f.rule+' � '+f.message+(f.selector?' � `'+f.selector+'` � '+JSON.stringify(f.rect):''))
      details.push('')
    }
  }
  const actual=new Set(screens.map(s=>[parseInt(s.id),s.width,s.variant].join('/')))
  const expected=expectedMeasurements(mode)
  const missing=expected.filter(key=>!actual.has(key))
  if(missing.length || actual.size!==screens.length || expected.length!==actual.size)throw new Error('Incomplete scenario matrix: '+missing.join(', '))
  const result={mode,axe:mode==="smoke"?axe:undefined,scenarios:cases.size,measurements:screens.length,errors,warnings,info,uniqueErrors:unique.errors.size,uniqueWarnings:unique.warnings.size,byRule:summary}
  const top=[...repeated.values()].filter(e=>e.severity!=='info').sort((a,b)=>b.count-a.count).slice(0,40)
    .map(e=>'| '+e.count+' | '+e.screens.size+' | '+e.severity+' | '+e.rule+' | `'+e.shape.slice(-150)+'` |')
  await writeFile(join(folder,'report.json'),JSON.stringify({summary:result,screens}))
  await writeFile(join(folder,'report.md'),['# Layout audit','',cases.size+' scenarios, '+screens.length+' viewport measurements, '+errors+' errors ('+unique.errors.size+' distinct), '+warnings+' warnings ('+unique.warnings.size+' distinct), '+info+' expected notices.','',...(mode==='smoke'?['Axe findings by affected node: '+Object.entries(axe).map(([key,n])=>n+' '+key).join(', ')+'.','']:[]),'| Rule | Findings |','|---|---:|',...Object.entries(summary).map(([k,v])=>'| '+k+' | '+v+' |'),'','## Most repeated issues (ignoring viewport and position)','','| Count | Screens | Severity | Rule | Element (and what it overlaps) |','|---:|---:|---|---|---|',...top,'',...details].join('\n'))
  console.log(result)
  return result
}
