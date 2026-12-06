import { useState } from 'react'

// Deliberately broken geometry used only by the development audit self-test.
export default function AuditFixtures(){
  const [failed,fail]=useState(false)
  return <><header className="ui-header" style={{height:64}}>Audit fixture</header><main>
    <h1 style={{margin:0}}>Heading against header</h1>
    <div style={{position:'relative',height:42}}>{['First text','Second text'].map(text=><span key={text} style={{position:'absolute',top:0,left:0}}>{text}</span>)}</div>
    <div style={{position:'relative',width:160}}><button style={{width:150,height:44}}>Covered control</button><span style={{position:'absolute',inset:0,background:'gray'}}/></div>
    <div style={{width:30,whiteSpace:'nowrap',overflow:'hidden'}}>Text clipped by its own box</div>
    <button aria-label="Tiny target" style={{width:10,height:10,padding:0,minHeight:0}}>·</button>
    <div style={{fontSize:9}}>Tiny text</div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)'}}>{[1,2,3,4].map(n=><span key={n}>{n}</span>)}</div>
    <label htmlFor="distant">Detached label</label><input id="distant" style={{display:'block',marginTop:50}}/>
    <p style={{margin:0}}>Tight stack</p><button>Next</button>
    <div style={{width:'110vw'}}>Overflow</div>
    <button onClick={()=>{console.error('audit fixture console');fetch('/audit-broken-request').catch(()=>fail(true))}}>Exercise failure detectors</button>
    {failed && <span>Failure recorded</span>}
    <div id="clean-control" style={{padding:24}}><button style={{height:48,minWidth:120,fontSize:16}}>Clean example</button></div>
    <div style={{height:'110vh'}}/><p>Final content</p>
  </main><aside style={{position:'fixed',bottom:0,right:0,left:0,height:64,background:'gray'}}>Covering bar</aside></>
}
