import { useEffect, useState } from 'react'
import { useAccountData } from '../lib/accountData.jsx'

export default function WeeklyGoal({ today, revision }) {
  const { data, ready } = useAccountData()
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!ready) return
    let active = true
    data.weeklyGoal(today).then(result => { if (active) setSummary(result) })
      .catch(() => { if (active) setError('Weekly goal is unavailable right now.') })
    return () => { active = false }
  }, [today, data, ready, revision])
  async function save(days) {
    setBusy(true)
    setError('')
    try {
      const { goal } = await data.saveWeeklyGoal(days)
      setSummary(current => ({ ...current, goal }))
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  if (!summary) return error ? <p className="muted small" role="status">{error}</p> : null
  const count = summary.dates.length
  return <section className="card weekly-goal">
    <div>
      <h2>Weekly training goal</h2>
      <p className="muted small">Scheduled and custom sets count toward one training day per date.</p>
      <p>{count} {count === 1 ? 'day' : 'days'} logged this week{summary.goal > 0 && ' · Goal ' + summary.goal}</p>
      {summary.goal > 0 && <progress aria-label="Training days toward weekly goal" value={Math.min(summary.goal, count)} max={summary.goal} />}
      {summary.goal > 0 && count >= summary.goal && <p className="progress-milestone">Weekly goal reached</p>}
      {summary.firstWorkout && <p className="muted small">First workout logged · {summary.firstWorkout}</p>}
    </div>
    <label>Days per week<select value={summary.goal} disabled={busy} onChange={event => save(Number(event.target.value))}>
      <option value="0">Goal off</option>
      {[1, 2, 3, 4, 5, 6, 7].map(days => <option key={days} value={days}>{days} {days === 1 ? 'day' : 'days'}</option>)}
    </select></label>
    {error && <p className="error" role="alert">{error}</p>}
  </section>
}
