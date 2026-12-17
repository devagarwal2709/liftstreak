import { useCountUp } from '../lib/useCountUp.js'

/** @param {{target:number, format?:(n:number)=>string|number}} props */
export function Count({ target, format = Math.round }) {
  const { ref, value } = useCountUp(target)
  return <span className="count-up" ref={ref}>
    <span className="count-accessible">{format(target)}</span>
    <span aria-hidden="true" className="count-space">{format(target)}</span>
    <span aria-hidden="true">{format(value)}</span>
  </span>
}

/** @param {{value:number,size?:number,stroke?:number,label?:string,tone?:string}} props */
export function ProgressRing({ value, size = 56, stroke = 8, label, tone = 'accent' }) {
  const style = /** @type {import('react').CSSProperties} */ ({ '--progress': Math.max(0, Math.min(1, value)) })
  return <svg className="progress-ring" data-tone={tone} width={size} height={size} viewBox="0 0 100 100"
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} style={style} strokeWidth={stroke}>
    <circle cx="50" cy="50" r="44" />
    <circle className="remaining" cx="50" cy="50" r="44" />
  </svg>
}

export function LoggedLabel() {
  return <span className="logged-label"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2 8l4 4 8-9" pathLength="1" fill="none" stroke="currentColor" strokeWidth="2" />
  </svg> Logged</span>
}
