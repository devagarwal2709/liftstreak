import { useState } from 'react'
import { dayNumber } from '../lib/bodyProgress.js'
import { displayDate } from '../lib/displayDate.js'

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export default function DatedChart({ points, label, unit, measurement = false, savedDate }) {
  const [active, setActive] = useState(null)
  if (!points.length) return null
  const first = points[0], last = points.at(-1)
  const start = dayNumber(first.date), span = dayNumber(last.date) - start
  const gaps = span + 1 - new Set(points.map(p => p.date)).size
  const low = Math.min(...points.map(point => point.value))
  const high = Math.max(...points.map(point => point.value))
  const coords = points.map(point => ({
    x: span ? 77 + 324 * (dayNumber(point.date) - start) / span : 239,
    y: high === low ? 65 : 112 - 94 * (point.value - low) / (high - low),
  }))
  function inspect(event) {
    const matrix = event.currentTarget.getScreenCTM()
    if (!matrix) return
    const x = (event.clientX - matrix.e) / matrix.a
    const y = (event.clientY - matrix.f) / matrix.d
    let nearest = 0
    coords.forEach((point, i) => {
      const dx = Math.abs(point.x - x)
      const best = Math.abs(coords[nearest].x - x)
      if (dx < best || (dx === best && Math.abs(point.y - y) < Math.abs(coords[nearest].y - y))) nearest = i
    })
    setActive(nearest)
  }
  const index = active != null ? Math.min(active, points.length - 1) : null
  const selected = index == null ? null : points[index]
  return <figure className="dated-chart">
    <figcaption>{label} ({unit}) by date <span className="muted small">· {displayDate(first.date)}{span > 0 && ' – ' + displayDate(last.date)}
      {' · '}{points.length} {points.length === 1 ? 'entry' : 'entries'}</span>
      {!measurement && <div className="measurement-latest"><span className="muted small">Latest</span><strong>{number.format(last.value)} {unit}</strong><span>{displayDate(last.date)}</span></div>}
      {gaps > 0 && <div className="small muted">{gaps} {gaps === 1 ? 'day' : 'days'} without a log. Only consecutive days are connected.</div>}
    </figcaption>
    <div tabIndex={0} className="dated-plot" role="group" aria-label={label + ' chart. Use the left and right arrow keys to review logged points.'}
      onFocus={() => setActive(current => current ?? 0)} onBlur={() => setActive(null)} onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        setActive(current => event.key === 'Home' ? 0 : event.key === 'End' ? points.length - 1
          : Math.min(points.length - 1, Math.max(0, (current ?? 0) + (event.key === 'ArrowLeft' ? -1 : 1))))
      }}>
      <svg className="measurement-chart" viewBox="0 0 420 150" aria-hidden="true"
        onPointerDown={inspect} onPointerMove={inspect}
        onPointerLeave={event => {
          if (event.pointerType === 'mouse' && document.activeElement !== event.currentTarget.parentElement) setActive(null)
        }}>
        {selected && <line x1={coords[index].x} x2={coords[index].x} y1="9" y2="121" strokeDasharray="3 3" />}
        {(low === high ? [[65, low]] : [[18, high], [112, low]]).map(([y, value]) => <g key={y}>
          <line x1="77" y1={y} x2="401" y2={y} />
          <text x="70" y={y + 4} textAnchor="end">{number.format(value)}</text>
        </g>)}
        <text x={span ? 77 : 239} y="139" textAnchor={span ? 'start' : 'middle'}>{displayDate(first.date, 'short')}</text>
        {span > 0 && <text x="401" y="139" textAnchor="end">{displayDate(last.date, 'short')}</text>}
        {points.length > 1 && <path d={coords.map((point, i) => {
          const gap = i && dayNumber(points[i].date) - dayNumber(points[i-1].date) > 1
          return (i && !gap ? 'L' : 'M') + point.x + ',' + point.y
        }).join(' ')}
          fill="none" stroke="var(--amber)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        {coords.map((point, i) => <g key={points[i].date + ':' + i}>
          <circle className={points[i].date === savedDate ? "saved-point" : undefined} cx={point.x} cy={point.y} r={i === index ? 6 : 4} fill="var(--amber)" />
        </g>)}
      </svg>
    </div>
    <p className="dated-point muted small" role="status">{selected
      ? displayDate(selected.date) + ' · ' + number.format(selected.value) + ' ' + unit
      : points.length === 1 ? 'One entry in this range.' : 'Tap or hover over the chart, or use the arrow keys.'}</p>
  </figure>
}
