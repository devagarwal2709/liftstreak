import '../styles/trends.css'
import { useState } from 'react'
import { displayDate } from '../lib/displayDate.js'
import { measures, shiftDate } from '../lib/bodyProgress.js'
import { Link } from 'react-router-dom'
import { EmptyState } from '../ui/Layout.jsx'
import DatedChart from './DatedChart.jsx'

export const asShown=(value,key,pounds)=>key==='weightKg' && pounds && value!=null ? Number((value*2.20462262185).toFixed(2)) : value
export const unitFor=(key,pounds)=>key==='weightKg' && pounds ? 'lb' : measures[key].unit

export default function MeasurementTrend({ savedDate, rows, edit, pounds, today, metric: preference, onMetric }) {
  const [range, setRange] = useState('all')
  const metric = Object.hasOwn(measures, preference) ? preference : 'weightKg'
  const { label } = measures[metric]
  const unit=unitFor(metric,pounds)
  const from = today && range !== 'all' ? shiftDate(today, 1 - Number(range)) : ''
  const points = rows.filter(row => row[metric] != null && row.date >= from).sort((a, b) => a.date.localeCompare(b.date))
    .map(row => ({ date: row.date, value: asShown(row[metric], metric, pounds) }))
  return <section className="card meal-fields measurement-trend"><h2>{metric==='weightKg'?'Weight by date':'Measurement trends'}</h2>
    <div className="history-filters measurement-filters"><label>Measurement<select value={metric} onChange={e => onMetric(e.target.value)}>
      {Object.entries(measures).map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}</select></label>
      {today && <label>Time range<select value={range} onChange={event => setRange(event.target.value)}>
        <option value="all">All entries</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
      </select></label>}
    </div>
    {points.length ? <>
      {(!today || metric !== 'weightKg' || range !== 'all') && <p className="measurement-latest"><span className="muted small">Latest in this range</span><strong>{points.at(-1).value} {unit}</strong><span>{displayDate(points.at(-1).date)}</span></p>}
      <DatedChart measurement savedDate={savedDate} key={metric + range} points={points} label={label} unit={unit} />
      <details className="progress-data" open={edit ? true : undefined}>
        <summary>{edit ? 'Measurement entries' : 'Weight entries by date'}</summary>
        <table className="progress-table">
          <caption className="count-accessible">{label} measurements by date</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">{label} ({unit})</th>{edit && <th scope="col">Action</th>}</tr></thead>
          <tbody>{points.slice().reverse().map(p => <tr key={p.date}>
            <th scope="row">{displayDate(p.date)}</th><td>{p.value}</td>
            {edit && <td><button className="btn-ghost sm" onClick={() => edit(p.date)} aria-label={'Edit entry for ' + displayDate(p.date)}>Edit</button></td>}
          </tr>)}</tbody>
        </table>
      </details>
    </> : <EmptyState action={edit && today
      ? <button type="button" className="btn-primary" onClick={() => document.getElementById("entry-date")?.focus()}>Log bodyweight</button>
      : <Link className="btn-primary" to="/body-progress">Log bodyweight</Link>}>
      No {label.toLowerCase()} entries in this range.
    </EmptyState>}
  </section>
}

