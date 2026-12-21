/** Runs in the browser. Each finding identifies a visible element at this scroll position. */
export function inspectLayout() {
  const findings = []
  const modal = document.querySelector('dialog:modal')
  const root = modal || document.body
  const view = {width:document.documentElement.clientWidth, height:innerHeight}
  const elements = [...root.querySelectorAll('*')]
  // Contents of a closed <details> are not on screen, but the browser still reports stale boxes for them.
  // Measuring them produced thousands of false overlaps, so we skip everything inside a closed details except its summary.
  const closedDetails = el => {
    for (let d = el.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) {
      if (d === el) continue
      const summary = d.querySelector(':scope > summary')
      if (!(summary && summary.contains(el))) return true
    }
    return false
  }
  const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  // Which edge a fixed or sticky ancestor is stuck to: 'top' (a header) or 'bottom' (an action bar), else null.
  const layerEdge = node => {
    for (let n = node; n && n !== document.body; n = n.parentElement) {
      const style = getComputedStyle(n)
      // Sticky elements move with the page until they reach their inset.
      if (style.position === 'sticky') {
        const rect = n.getBoundingClientRect()
        if (Math.abs(rect.top - parseFloat(style.top)) < 1) return 'top'
        if (Math.abs(innerHeight - rect.bottom - parseFloat(style.bottom)) < 1) return 'bottom'
      }
      if (style.position === 'fixed') return n.getBoundingClientRect().top < innerHeight / 2 ? 'top' : 'bottom'
    }
    return null
  }
  // A header sliding over content while you scroll is normal at any scroll position past the top.
  // A bottom bar only matters when the page is scrolled to the very end.
  const sliding = edge => edge === 'top' ? scrollY >= 1 : edge === 'bottom' ? !atBottom : false
  // A control scrolled out of its own scroll area is hidden by design, not covered by a bug.
  const clippedAway = (node, x, y) => {
    for (let n = node.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (/auto|scroll|hidden|clip/.test(s.overflowX + s.overflowY)) {
        const b = n.getBoundingClientRect()
        if (x < b.left || x > b.right || y < b.top || y > b.bottom) return true
      }
    }
    return false
  }
  // An open menu or dropdown is meant to sit on top of the page, so text under it is not an overlap bug.
  // Sticky headers are not included here; a heading running into a sticky header is a real defect.
  const inPopover = node => {
    for (let n = node; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n)
      if ((s.position === 'absolute' || s.position === 'fixed') && s.zIndex !== 'auto' && Number(s.zIndex) > 0) {
        const bg = s.backgroundColor.match(/[\d.]+/g) || []
        if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && (bg.length < 4 || Number(bg[3]) > 0.8)) return true
      }
    }
    return false
  }
  const selector = el => {
    const path = []
    while (el && el !== document.body) {
      if (el.id && document.querySelectorAll('#'+CSS.escape(el.id)).length===1) {
        path.unshift('#'+CSS.escape(el.id)); break
      }
      const index = el.parentElement ? [...el.parentElement.children].indexOf(el)+1 : 1
      path.unshift(el.localName+':nth-child('+index+')')
      el=el.parentElement
    }
    return path.join(' > ') || 'body'
  }
  function record(rule, el, message, severity='error', other) {
    const {x,y,width,height}=el.getBoundingClientRect()
    findings.push({rule,severity,selector:selector(el),rect:[x+scrollX,y+scrollY,width,height].map(Math.round),message,...(other?{other:selector(other)}:{})})
  }
  const text=[]
  const controls='a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button]'
  for(const el of elements) {
    const r=el.getBoundingClientRect()
    if(!r.width || !r.height || el.closest('[hidden],[inert],[aria-hidden=true],[data-audit-ignore]'))continue
    if(closedDetails(el) || (el.checkVisibility && !el.checkVisibility({contentVisibilityAuto:true,opacityProperty:true,visibilityProperty:true})))continue
    const style=getComputedStyle(el)
    if(style.visibility==='hidden'||style.opacity==='0'||style.clipPath==='inset(50%)')continue
    if(document.documentElement.scrollWidth>view.width+1 && (r.right>view.width+1 || r.left< -1) && !el.closest('[data-scroll-x][tabindex][aria-label]'))
      record('page-overflow',el,'Extends beyond the page edge.')
    if(r.bottom<=0 || r.top>=view.height || r.right<=0 || r.left>=view.width)continue
    if(el.matches(controls) && !el.matches(':disabled') && !el.closest('p a')){
      // A checkbox or radio is tapped through its label, so measure the label.
      const owner=el.matches('input[type=checkbox],input[type=radio]') ? (el.closest('label') || el.labels?.[0]) : null
      const cr=owner ? owner.getBoundingClientRect() : r
      if(cr.width<24 || cr.height<24)record('tap-target',el,'Control is smaller than 24px.')
      else if(view.width<=768 && (cr.width<44 || cr.height<44))record('tap-target',el,'Control is smaller than 44px.','warning')
      if(style.pointerEvents!=='none'){
        // Sample actual SVG paths, including disjoint pairs such as the arms.
        const svg = el instanceof SVGElement
        const samples = svg ? Array.from({length:121},(_,i)=>[(i%11+.5)/11,(Math.floor(i/11)+.5)/11])
          : [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]
        for(const [fx,fy] of samples){
          const x=cr.x+cr.width*fx,y=cr.y+cr.height*fy
          if(x<0||x>=view.width||y<0||y>=view.height)continue
          if(svg && !document.elementsFromPoint(x,y).some(node=>el.contains(node)))continue
          const hit=document.elementFromPoint(x,y)
          if(hit && !(owner||el).contains(hit) && !hit.closest('label')?.contains(el) && !(inPopover(hit) && !inPopover(el)) && !(sliding(layerEdge(hit)) && !layerEdge(el)) && !clippedAway(owner||el,x,y)){
            record('control-obscured',el,'Another element covers this control.','error',hit);break
          }
        }
      }
    }
    const nodes=[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE && n.textContent.trim())
    if(nodes.length){
      const size=parseFloat(style.fontSize)
      if(size<12)record('font-too-small',el,'Text is smaller than 12px.')
      else if(size<14 && el.matches('p,label,li'))record('font-too-small',el,'Body text is smaller than 14px.','warning')
      if(!el.closest('[data-truncate]') && ((/hidden|clip/.test(style.overflowX)&&el.scrollWidth>el.clientWidth+1)||(/hidden|clip/.test(style.overflowY)&&el.scrollHeight>el.clientHeight+1)))
        record('clipped-text',el,'Text exceeds the clipped content box.')
      for(const n of nodes){
        const range=document.createRange();range.selectNodeContents(n)
        const lineHeight=parseFloat(style.lineHeight)
        for(const box of range.getClientRects())if(box.width && box.height && box.bottom>0 && box.top<view.height){
          // Tight display headings have glyph boxes taller than their line pitch, so compare the line boxes instead.
          let b=box
          if(lineHeight>0 && box.height>lineHeight+1){const cut=(box.height-lineHeight)/2;b={x:box.x,y:box.y+cut,left:box.left,right:box.right,top:box.top+cut,bottom:box.bottom-cut,width:box.width,height:lineHeight}}
          // Text ranges include lines outside a scrolled container's visible area.
          for (let parent=el.parentElement; parent && parent!==document.body; parent=parent.parentElement) {
            const style=getComputedStyle(parent)
            if (!/auto|scroll/.test(style.overflowY)) continue
            const bounds=parent.getBoundingClientRect()
            const top=Math.max(b.top,bounds.top), bottom=Math.min(b.bottom,bounds.bottom)
            b={left:b.left,right:b.right,width:b.width,top,bottom,height:bottom-top}
          }
          if (b.height<=0) continue
          text.push({el,box:b,edge:layerEdge(el),pop:inPopover(el)})
        }
      }
    }
    if(style.display==='grid'){
      const cols=style.gridTemplateColumns.split(' ').length
      const count=[...el.children].filter(child=>child.getClientRects().length).length
      // Named grids may have spanning items. Count occupied cells in their last row.
      const lastRow = style.gridTemplateAreas.split('"').filter(row=>row.trim() && row!=='none').at(-1)
      const orphan = lastRow ? lastRow.trim().split(/\s+/).filter(cell=>cell!=='.').length===1 : count%cols===1
      if(cols>=3 && count>cols && orphan)record('orphan-grid',el,'One item on the final grid row.','warning')
    }
    if(el instanceof HTMLLabelElement && el.control && el.control.getBoundingClientRect().top-r.bottom>24)record('detached-label',el,'Label is over 24px above its control.','warning')
    const prev=el.previousElementSibling
    if(el.matches('button,a') && prev?.matches('p') && r.top-prev.getBoundingClientRect().bottom<8)record('tight-stack',el,'Less than 8px below preceding paragraph.','warning')
    if(scrollY<1 && el===document.querySelector('main h1')){
      const header=document.querySelector('.site-nav,.ui-header')
      if(header && r.top-header.getBoundingClientRect().bottom<24)record('cramped-top',el,'Heading starts within 24px of header.','warning')
    }
    if(/fixed|sticky/.test(style.position)&&style.bottom!=='auto'&&scrollY+innerHeight>=document.documentElement.scrollHeight-2){
      const last=document.querySelector('main')?.lastElementChild
      if(last && !el.contains(last) && !last.contains(el) && last.getBoundingClientRect().bottom+8>r.top && last.getBoundingClientRect().top<r.bottom)
        record('bottom-bar-covers-content',el,'Bottom bar covers the end of main content.','error',last)
    }
  }
  text.sort((a,b)=>a.box.top-b.box.top)
  for(let i=0;i<text.length;i++){
    const a=text[i]
    for(let j=i+1;j<text.length && text[j].box.top<a.box.bottom-3;j++){
      const b=text[j],w=Math.min(a.box.right,b.box.right)-Math.max(a.box.left,b.box.left),h=Math.min(a.box.bottom,b.box.bottom)-Math.max(a.box.top,b.box.top)
      if(a.el!==b.el && !(!a.edge !== !b.edge && sliding(a.edge || b.edge)) && a.pop===b.pop && w>3 && h>3 && w*h>.15*Math.min(a.box.width*a.box.height,b.box.width*b.box.height))record('text-overlap',a.el,'Text rectangles overlap.','error',b.el)
    }
  }
  return findings
}
