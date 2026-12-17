import { Count, ProgressRing } from '../ui/Progress.jsx'
import { useEffect } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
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
    return { ...day, date, scheduled, status }
  })
  const planned = week.filter(day => day.scheduled || day.status === 'Skipped')
  const completed = planned.filter(day => day.status === 'Completed').length
  return <>
    {history && planned.length > 0 && <p className="training-week-summary">
      {pathname === '/' && <ProgressRing value={completed / planned.length} />}
      <span><strong><Count target={completed} /> of {planned.length}</strong> planned workouts complete
        {streak != null && <span className="week-streak">Training streak · <Count target={streak} /> sessions</span>}
      </span>
    </p>}
    <ol className="training-week">
      {week.map(day => <li key={day.date} aria-current={day.date === today ? 'date' : undefined}
        className={day.status === 'Completed' ? 'week-day-complete' : undefined}>
        <Link id={'week-day-' + day.index} to={pathname === '/plan'
          ? day.date === today ? '/workout' : day.date < today && day.scheduled ? '/workout?date=' + day.date : '/workout?day=' + day.index
          : '/plan?day=' + day.index}>
        <span className="week-day-label">{DAYS[day.index]}{day.date === today && <span className="week-today">Today</span>}</span>
        <span className="week-day-name">{day.scheduled ? day.name : day.status === 'Completed' ? 'Workout' : day.status}</span>
        {(day.scheduled || day.status === 'Completed') && <small>{day.status}</small>}
        </Link>
      </li>)}
    </ol>
  </>
}
