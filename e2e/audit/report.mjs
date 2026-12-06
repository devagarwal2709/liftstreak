import { access, readdir, readFile, writeFile } from 'node:fs/promises'
import { expectedMeasurements } from './browser.mjs'
import { join } from 'node:path'

export async function summarize(folder, mode) {
  const allowlist=JSON.parse(await readFile('e2e/audit/audit-allowlist.json','utf8'))
  if(!allowlist.every(e=>e.reason?.trim() && e.selector?.trim() && e.rule))throw new Error('Each exception needs a selector, rule and reason.')
  const files=(await readdir(folder)).filter(f=>/^\d+-.+\.json$/.test(f)).sort()
  const screens=[]
  const summary={}
  let errors=0,warnings=0
  const details=[]
  const cases=new Set()
  for(const name of files){
    const screen=JSON.parse(await readFile(join(folder,name),'utf8'))
    await access(join(folder,name.replace(/\.json$/,'.jpg')))
    screen.findings=screen.findings.filter(f=>!allowlist.some(a=>a.selector===f.selector && a.rule===f.rule))
    cases.add(screen.id)
    for(const f of screen.findings){
      summary[f.rule]=(summary[f.rule]||0)+1
      if(f.severity==='error')errors++;else warnings++
    }
    screens.push(screen)
    if(screen.findings.length){
      details.push('### '+screen.id+' · '+screen.width+'px · '+screen.variant,'',screen.route+' · '+screen.persona,'')
      for(const f of screen.findings)details.push('- '+f.severity+' · '+f.rule+' · '+f.message+(f.selector?' · `'+f.selector+'` · '+JSON.stringify(f.rect):''))
      details.push('')
    }
  }
  const actual=new Set(screens.map(s=>[parseInt(s.id),s.width,s.variant].join('/')))
  const expected=expectedMeasurements(mode)
  const missing=expected.filter(key=>!actual.has(key))
  if(missing.length || actual.size!==screens.length || expected.length!==actual.size)throw new Error('Incomplete scenario matrix: '+missing.join(', '))
  const result={mode,scenarios:cases.size,measurements:screens.length,errors,warnings,byRule:summary}
  await writeFile(join(folder,'report.json'),JSON.stringify({summary:result,screens}))
  await writeFile(join(folder,'report.md'),['# Layout audit','',cases.size+' scenarios, '+screens.length+' viewport measurements, '+errors+' errors, '+warnings+' warnings.','','| Rule | Findings |','|---|---:|',...Object.entries(summary).map(([k,v])=>'| '+k+' | '+v+' |'),' ',...details].join('\n'))
  console.log(result)
  return result
}
