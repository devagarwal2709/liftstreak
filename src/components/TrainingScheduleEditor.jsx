import { useState } from 'react'
import { displayDate } from '../lib/displayDate.js'
import { DAYS } from '../data.js'
import { usualTrainingDays } from '../lib/workoutPlan.js'
import { useAccountData } from '../lib/accountData.jsx'

const dateLabel = date => displayDate(date, 'weekday')

export function UsualTrainingDays({ profile }) {
  const { saveProfile } = useAccountData()
  const [selected, setSelected] = useState(() => usualTrainingDays(profile))
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const required = Number(profile.days)
  async function save(change, message) {
    setBusy(true)
    setStatus('')
    setError('')
    try {
      await saveProfile(change)
      setStatus(message)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <details className="training-schedule-editor">
    <summary>Usual training days</summary>
    <p className="muted small">Choose {required} days. Sessions already logged stay on their recorded dates.</p>
    <div className="weekday-buttons" role="group" aria-label="Usual training weekdays">
      {DAYS.map((day, index) => <button type="button" className="btn-ghost" key={day} disabled={busy}
        aria-pressed={selected.includes(index)}
        onClick={() => setSelected(current => current.includes(index) ? current.filter(i => i !== index) : [...current, index])}>{day}</button>)}
    </div>
    <div className="btn-row">
      <button type="button" className="btn-primary" disabled={busy || selected.length !== required}
        onClick={() => save({ trainingWeekdays: [...selected].sort((a, b) => a - b) }, 'Usual training days saved.')}>Save training days</button>
      {!!profile.trainingWeekdays?.length && <button type="button" className="btn-ghost" disabled={busy}
        onClick={() => {
          setSelected(usualTrainingDays({ days: profile.days }))
          save({ trainingWeekdays: [] }, 'Default days restored.')
        }}>Use default days</button>}
    </div>
    {!!Object.keys(profile.exerciseSwaps ?? {}).length && <button type="button" className="amber-link" disabled={busy} onClick={() => {
      if (window.confirm('Clear saved exercise swaps for upcoming workouts? Workouts you already started stay saved.')) {
        save({ exerciseSwaps: {} }, 'Saved exercise swaps cleared.')
      }
    }}>Clear saved exercise swaps</button>}
    {status && <p role="status">{status}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </details>
}

export function UpcomingWorkoutMove({ options, busy, act }) {
  const [source, setSource] = useState('')
  const [target, setTarget] = useState('')
  const option = options.find(choice => choice.source === source)
  return <details className="training-schedule-editor">
    <summary>Move an upcoming workout</summary>
    {options.length ? <>
      <p className="muted small">Choose a rest day this week with enough space between similar workouts.</p>
      <div className="checkin-fields">
        <label>Workout<select value={option ? source : ''} onChange={e => { setSource(e.target.value); setTarget('') }}>
          <option value="">Choose a workout</option>
          {options.map(item => <option key={item.source} value={item.source}>{dateLabel(item.source)} · {item.workout.name}</option>)}
        </select></label>
        <label>Move to<select disabled={!option} value={option?.targets.includes(target) ? target : ''} onChange={e => setTarget(e.target.value)}>
          <option value="">Choose a rest day</option>
          {option?.targets.map(date => <option value={date} key={date}>{dateLabel(date)}</option>)}
        </select></label>
      </div>
      {option?.targets.includes(target) && <div className="card stack">
        <p><strong>{option.workout.name}</strong> moves from {dateLabel(source)} to {dateLabel(target)}.</p>
        <ul className="workout-change-preview">
          {option.workout.exercises.filter(ex => !ex.timed).map(ex => <li key={ex.id}>{ex.name} · {ex.sets} sets</li>)}
        </ul>
        <button type="button" className="btn-primary" disabled={busy}
          onClick={() => act('moveUpcoming', source, { target })}>Confirm move</button>
      </div>}
    </> : <p className="muted">No available rest day fits this week’s recovery limits. Keep your current schedule or edit your usual training days for future weeks.</p>}
  </details>
}
