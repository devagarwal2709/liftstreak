import { DAYS } from '../data.js'
import { displayDate } from '../lib/displayDate.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { calendarStatus, monday, calendarMarks as symbols } from '../lib/workoutHistory.js'

const shortDate = date => displayDate(date, 'short')

export default function ProgressCalendar({ from, to, days, upcoming, selected, onSelect, today, start, schedules = [], changes = [], currentPlan }) {
  const byDate = new Map()
  for (const day of days) {
    const entries = byDate.get(day.date) ?? []
    entries.push(day)
    byDate.set(day.date, entries)
  }
  const weeks = []
  const ordered = [...schedules].sort((a, b) => a.date.localeCompare(b.date))
  const adjusted = new Map(changes.map(change => [change.source, change]))
  const shifted = new Set(changes.flatMap(change => change.changes.map(item => item.date)))
  function statusFor(date) {
    return calendarStatus(date, { today, start, currentPlan, entries: byDate.get(date) ?? [],
      schedule: ordered.findLast(row => row.date <= date), change: adjusted.get(date),
      planned: upcoming.has(date) || shifted.has(date) })
  }
  for (let start = monday(from); start <= to; start = shiftDate(start, 7)) {
    const dates = DAYS.map((_, index) => shiftDate(start, index))
    const active = dates.filter(date => byDate.get(date)?.some(entry => entry.lifts.length)).length
    const counts = dates.flatMap(date => byDate.get(date) ?? []).filter(entry => entry.lifts.length)
    weeks.push({ start, dates, active, counts })
  }
  return <section className="card progress-calendar" aria-labelledby="progress-calendar-title">
    <div className="between">
      <div><h2 id="progress-calendar-title">Training calendar</h2><p className="muted small">Select a date to see its status and workouts.</p></div>
      {selected && <button type="button" className="btn-ghost sm" onClick={() => onSelect('')}>Show all dates</button>}
    </div>
    <ul className="calendar-legend">{Object.entries(symbols).map(([status, symbol]) =>
      <li key={status}><strong aria-hidden="true">{symbol}</strong> {status}</li>)}</ul>
    <div className="progress-calendar-grid" aria-hidden="true">{DAYS.map(day => <span key={day}>{day}</span>)}</div>
    {weeks.map(({ start, dates, active, counts }) => <div className="progress-week" key={start}>
      <div className="progress-calendar-grid">{dates.map(date => {
        const day = Number(date.slice(8))
        if (date < from || date > to) return <span key={date} aria-hidden="true" />
        const status = statusFor(date)
        return <button key={date} type="button" data-status={status}
          aria-pressed={selected === date} aria-current={date === today ? 'date' : undefined}
          onClick={() => onSelect(selected === date ? '' : date)}>{day}<span className="calendar-mark" aria-hidden="true">{symbols[status]}</span>
          <span className="count-accessible"> {displayDate(date).replace(/^\d+\s+/, '')} · {status}</span>
        </button>
      })}</div>
      <p className="muted small">Week of {shortDate(start)} · {active} {active === 1 ? 'training day' : 'training days'} · {counts.length} {counts.length === 1 ? 'workout' : 'workouts'}</p>
    </div>)}
    {selected && <p className="calendar-selection" role="status"><strong>{displayDate(selected)}</strong> · {statusFor(selected)}
      {!byDate.get(selected)?.length && !upcoming.has(selected) && ' · No logged workouts for this date.'}</p>}
  </section>
}
