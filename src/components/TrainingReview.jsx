import { useEffect, useRef, useState } from 'react'
import { displayDate } from '../lib/displayDate.js'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAccountData } from '../lib/accountData.jsx'
import MakeupChoices from './MakeupChoices.jsx'
import ReminderEditor from './ReminderEditor.jsx'
import { reminderClock, reminderDue } from '../lib/trainingCheckin.js'
import { useBrowserReminders } from '../lib/useBrowserReminders.js'
import { UpcomingWorkoutMove, UsualTrainingDays } from './TrainingScheduleEditor.jsx'
import { scheduledWorkout } from '../lib/workoutPlan.js'

export default function TrainingReview({ today, plan, onPlanChange }) {
  const { data, profile } = useAccountData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const reviewingMissed = params.get('review') === 'missed'
  const reviewingReminders = params.get('reminders') === '1'
  const reviewHeading = useRef(null)
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const [review, setReview] = useState(null)
  const [error, setError] = useState('')
  const [notice,setNotice]=useState('')
  const [busy, setBusy] = useState(false)
  const actionInFlight = useRef(false)
  const [retry, setRetry] = useState(0)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let active = true
    data.coaching(today, zone, plan).then(r => { if (active) setReview(r) }).catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [data, today, plan, zone, retry])
  useEffect(() => {
    if (!review?.enabled) return
    const tick = () => setNow(new Date())
    tick()
    const timer = setInterval(tick, 30000)
    return () => clearInterval(timer)
  }, [review?.enabled])
  useEffect(()=>{
    const refresh=()=>setRetry(n=>n+1)
    window.addEventListener('focus',refresh)
    return ()=>window.removeEventListener('focus',refresh)
  },[])
  const reminderDate=review?.settings && reminderClock(review.settings.zone,now).date
  useEffect(()=>{ if(reminderDate)setRetry(n=>n+1) },[reminderDate])
  async function act(action, date, details) {
    if (actionInFlight.current) return
    actionInFlight.current = true
    setBusy(true); setError('')
    try {
      setReview(await data.coachAction(today, zone, plan, action, date, details))
      setNotice({
        apply: 'Workout change applied.',
        undo: 'Workout change undone.',
        moveUpcoming: 'Workout moved.',
        disable: 'Reminders turned off.',
      }[action] ?? 'Changes saved.')
      if(['apply','undo','moveUpcoming'].includes(action))onPlanChange()
      if (action === 'recovery') navigate('/workout')
    } catch (err) { setError(err.message) }
    finally { actionInFlight.current = false; setBusy(false) }
  }
  const loaded=Boolean(review)
  useEffect(()=>{
    if(loaded && reviewingReminders)
      document.querySelector('.reminder-editor')?.scrollIntoView({block:'center'})
    if (loaded && reviewingMissed) reviewHeading.current?.focus()
  },[loaded, reviewingMissed, reviewingReminders])
  const notification = review?.notification
  const due = reminderDue(review, now)
  const reminderPath = scheduledWorkout(plan, today) ? '/workout' : '/workout?mode=custom'
  useBrowserReminders(notification, due, reminderPath)
  return <section className="card training-review" aria-labelledby="training-review-title"><h2 id="training-review-title" ref={reviewHeading} tabIndex={-1}>Training check-in and adjustments</h2>
    {error && <p role="alert" className="error">{error} <button onClick={() => { setError(''); setRetry(n => n + 1) }}>Retry</button></p>}
    {!review ? !error && <p role="status" className="loading-label">Loading training history…</p> : <>
      <div className="hairline-grid two"><div><strong>{review.planned ? Math.round(100 * review.completed / review.planned) + '%' : '—'}</strong>
        <p>Last 14 days · {review.completed}/{review.planned} planned sessions complete</p></div>
        <div><strong>{review.streak} sessions</strong><p>Current training streak · rest days are free</p></div></div>
      {review.freezeDate && <button className="btn-ghost" disabled={busy} onClick={() => act('freeze', review.freezeDate)}>Use this week’s streak freeze for {displayDate(review.freezeDate)}</button>}
      <MakeupChoices review={review} busy={busy} act={act}/>
      {notice && <p className="notice" role="status">{notice}</p>}
      {reviewingMissed && !review.offer && <p className="muted">There’s no missed workout to review right now.</p>}
      <UsualTrainingDays key={profile.days} profile={profile}/>
      <UpcomingWorkoutMove options={review.upcoming ?? []} busy={busy} act={act}/>
      {review.recovery && !review.offer && <div><h3>Ease back in</h3><p>Your last two scheduled sessions were missed. Today you can do one easy set of each of up to two lifts.</p>
        <button className="btn-ghost" disabled={busy} onClick={() => act('recovery')}>Start easy return</button></div>}
      <details><summary>Weekly review · week of {displayDate(review.weekly.start)}</summary>
        <p>{review.weekly.wins} completed · {review.weekly.misses} missed.</p>
        {review.offer ? <button className="btn-ghost sm" type="button" onClick={() => document.querySelector('.makeup-offer button')?.focus()}>
          Review options for {review.offer.name}
        </button> : review.weekly.misses ? <Link className="btn-ghost sm" to="/settings?reminders=1">Set a time for your next workout</Link> :
          review.weekly.wins ? <Link className="btn-ghost sm" to="/history">See what worked last week</Link> :
          <Link className="btn-ghost sm" to="/workout">Open your next session</Link>}
      </details>
      {review.plateau && <p><strong>Lift check-in</strong> · {review.plateau.slug.replaceAll('_',' ')} had the same best set in three logged sessions ({review.plateau.kg} kg × {review.plateau.reps}). Review the logs before changing the load.</p>}
      <ReminderEditor review={review} busy={busy} act={act}/>
      {due && <div className="btn-row reminder-actions">
        <Link className="btn-ghost sm" to={reminderPath}>Open workout</Link>
        <button className="btn-ghost sm" disabled={busy} onClick={() => act('snooze')}>Snooze 30 min</button>
        <button className="amber-link" disabled={busy} onClick={() => act('dismiss')}>Dismiss reminder</button>
      </div>}
    </>}
  </section>
}
