import { useEffect } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { calendarMarks } from '../lib/workoutHistory.js'
import { DAYS } from '../data.js'
import { mondayOf } from '../lib/behaviour.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { scheduledSessionStatus } from '../lib/workoutPlan.js'

export default function TrainingWeek({ streak, days, today, history, start }) {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const focus = pathname === '/plan' ? params.get('day') : null
  useEffect(() => {
    if (/^[0-6]$/.test(focus)) document.getElementById('week-day-' + focus)?.focus()
  }, [focus])
  const monday = mondayOf(today)
  const logged = new Map(history?.map(row => [row.date, row]))
  const week = days.map(day => {
    const date = shiftDate(monday, day.index)
    const row = logged.get(date)
    const scheduled = day.exercises.length > 0 && (!start || date >= start)
    const record = scheduledSessionStatus(row)
    const status = record === 'Completed' || record === 'Skipped' ? record
      : day.change || record || (scheduled ? date < today && history ? 'No workout logged' : 'Planned'
        : start && date < start ? 'Before plan' : 'Rest')
    const mark = status === 'No workout logged' ? 'Missed' : status === 'Before plan' ? 'No record'
      : Object.hasOwn(calendarMarks, status) ? status : 'Adjusted'
    return { ...day, date, scheduled, status, mark }
  })
  const planned = week.filter(day => day.scheduled || day.status === 'Skipped')
  const completed = planned.filter(day => day.status === 'Completed').length
  const selected = week.find(day => String(day.index) === focus) ?? week.find(day => day.date === today)
  return <>
    <ol className="training-week">
      {week.map(day => <li key={day.date} aria-current={day.date === today ? 'date' : undefined}
        className={day.status === 'Completed' ? 'week-day-complete' : undefined}>
        <Link id={'week-day-' + day.index} to={'/plan?day=' + day.index}
          title={day.scheduled ? day.name + ' · ' + day.status : day.status} replace={pathname === '/plan'} preventScrollReset
          aria-current={pathname === '/plan' && selected === day ? 'true' : undefined}>
        <span className="week-mark" aria-hidden="true">
          <span>{DAYS[day.index][0]}</span>
          <strong>{day.date.slice(-2)}</strong>
          <span>{calendarMarks[day.mark]}</span>
        </span>
        <span className="count-accessible">{DAYS[day.index]} {day.date} · {day.scheduled && day.name + ' · '}{day.status}</span>
        </Link>
      </li>)}
    </ol>
    <p className="week-key muted small">{[...new Set(week.map(day => day.mark))].map(mark =>
      <span key={mark}>{calendarMarks[mark]} {mark}</span>)}</p>
    {history && planned.length > 0 && <p className="training-week-summary">
      {pathname === '/' && <span className="week-orbit" aria-hidden="true" style={{'--sweep':360*completed/planned.length+'deg'}}/>}
      <span><strong>{completed} of {planned.length}</strong> planned workouts complete
        {streak != null && <span className="week-streak">Training streak · {streak} sessions</span>}
      </span>
    </p>}
    {pathname === '/plan' && selected && <div key={selected.date} className="selected-session">
      <h3>{DAYS[selected.index]} · {selected.scheduled ? selected.name : selected.status}</h3>
      {selected.scheduled && <p className="muted">{selected.exercises.map(ex => ex.name).join(' · ')}</p>}
      <Link className="btn-ghost sm" to={selected.date === today ? '/workout' : selected.date < today && selected.scheduled
        ? '/workout?date=' + selected.date : '/workout?day=' + selected.index}>
        {selected.date === today ? 'Open today’s schedule' : 'View ' + DAYS[selected.index] + ' schedule'}
      </Link>
    </div>}
  </>
}
