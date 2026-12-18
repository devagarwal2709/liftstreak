import { useEffect, useState } from 'react'
import { useMotionAllowed } from '../lib/useMotionAllowed.js'

// Keep the final pose on return navigation, including a change of preview days.
let shown = false
export default function PlateStack() {
  const allowed = useMotionAllowed()
  const [enter, setEnter] = useState(() => allowed && !shown)
  useEffect(() => { if (!allowed) setEnter(false) }, [allowed])
  useEffect(() => { shown = true }, [])
  return <svg className="plate-stack" data-enter={enter} viewBox="0 0 560 460" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="ls-steel" x2=".8" y2="1">
        {['#303738','#c4ceca','#505959','#121616','#76807d','#252b2b'].map((color,i) =>
          <stop key={color} offset={i/5} stopColor={color} />)}
      </linearGradient>
      <linearGradient id="ls-face" x2=".75" y2=".85">
        <stop stopColor="#56605d"/><stop offset=".46" stopColor="#292f2f"/><stop offset="1" stopColor="#0d1112"/>
      </linearGradient>
      <path id="ls-arc" d="M-144 0a144 144 0 0 1 288 0"/>
    </defs>
    {[5,10,20].map((kg,i) =>
      <g key={kg} transform={'translate(' + (116+i*137) + ' ' + (265-i*29) + ') rotate(16) scale(' + (.7+i*.14) + ')'}>
        <g className="plate-seat" style={{ animationDelay: i*140+'ms' }}>
          <g transform="scale(.59 1)">
            <circle cx="29" r="198" fill="#0a0d0d" stroke="#454f49" strokeWidth="2"/>
            <circle r="198" fill="url(#ls-face)" stroke={i===2?'var(--color-accent)':'url(#ls-steel)'} strokeWidth="5"/>
            <circle r="184" fill="none" stroke="#131818" strokeWidth="3"/>
            <circle r="177" fill="none" stroke="#717b75" strokeDasharray="1 5" strokeWidth="5"/>
            <circle r="120" fill="#121616" stroke="url(#ls-steel)" strokeWidth="3"/>
            <circle r="108" fill="url(#ls-face)"/>
            <circle r="78" fill="none" stroke="#111615" strokeWidth="4"/>
            <circle r="48" fill="url(#ls-steel)" stroke="#101212" strokeWidth="6"/>
            <circle r="32" fill="#070a09"/>
            <path d="M-22-23a30 30 0 0 1 0 46q20-23 0-46" fill="#555d58"/>
            <g fill={i===2?'var(--color-accent)':'#d0d7d2'} textAnchor="middle" fontWeight="800">
              <text fontSize="27" letterSpacing="4"><textPath href="#ls-arc" startOffset="50%">LIFTSTREAK</textPath></text>
              <text y="158" fontSize="32">{kg} KG</text>
              <path d="M-166-10h8l-6 20h-8zm12 0h8l-6 20h-8zm12 0h8l-6 20h-8z"/>
            </g>
          </g>
        </g>
      </g>)}
  </svg>
}
