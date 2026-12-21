import { PageHeader } from '../ui/Layout.jsx'
import { useEffect, useState } from 'react'
import { displayDate } from '../lib/displayDate.js'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AccountControls } from './Privacy.jsx'
import { setMotion, useMotionPreference } from '../lib/useMotionAllowed.js'
import Layout from '../components/Layout.jsx'
import { useAccountData } from '../lib/accountData.jsx'
import { weekStart } from '../lib/dietPlan.js'
import { hasTrainingProfile } from '../lib/workoutPlan.js'
import { useLocalDate } from '../lib/useLocalDate.js'
import Modal from '../components/Modal.jsx'
import ReminderEditor from '../components/ReminderEditor.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import FormField from '../components/FormField.jsx'
import { restAlertsEnabled, saveRestAlerts } from '../lib/useRestTimer.js'

function ReminderPreferences({ today }) {
  const { ready, profile, favourites, data } = useAccountData()
  const [params] = useSearchParams()
  const jumpToReminders = params.has('reminders')
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!ready) return
    let active = true
    const load = async () => {
      try {
        const plan = hasTrainingProfile(profile) ? await data.getPlan(profile, favourites) : null
        const review = await data.coaching(today, zone, plan)
        if (active) setState({ review, plan })
      } catch (err) { if (active) setError(err.message) }
    }
    load()
    return () => { active = false }
  }, [data, ready, profile, favourites, today, zone, retry])
  const loaded = Boolean(state)
  useEffect(() => {
    if (loaded && jumpToReminders) document.getElementById('settings-reminders-title')?.focus()
  }, [loaded, jumpToReminders])
  async function act(action, date, details) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const review = await data.coachAction(today, zone, state.plan, action, date, details)
      setState(current => ({ ...current, review }))
      setNotice('Reminder preferences saved.')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <section className="card settings-reminders" id="settings-reminders" aria-labelledby="settings-reminders-title">
    <h2 id="settings-reminders-title" tabIndex={-1}>Reminder schedule</h2>
    {state && <ReminderEditor review={state.review} act={act} busy={busy} />}
    {!state && !error && <ViewStatus kind="loading" title="Loading reminder preferences…" />}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="error" role="alert">{error}{!state && <button className="amber-link" onClick={() => { setError(''); setRetry(n => n + 1) }}>Try again</button>}</p>}
  </section>
}

export default function Settings() {
  const {ready,profile,data,resetNutrition,saveProfile}=useAccountData()
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [confirm, setConfirm] = useState(null)
  const motion = useMotionPreference()
  const [restAlerts, setRestAlerts] = useState(restAlertsEnabled)
  async function reset(){
    if (!confirm) return
    setBusy(true);setError('');setMessage('')
    try {await confirm.action();setMessage(confirm.success);setConfirm(null)}
    catch(err){setError(err.message)}finally{setBusy(false)}
  }
  const navigate=useNavigate()
  const [today] = useLocalDate()
  async function changeUnits(unit) {
    if (!profile || profile.unit === unit) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const kg = profile.bodyweightKg
      await saveProfile({ unit, ...(Number.isFinite(kg) && kg > 0 ? {
        bodyweightKg: kg, bodyweight: unit === 'lbs' ? Number((kg * 2.205).toFixed(2)) : kg,
      } : {}) })
      setMessage('Units saved.')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <Layout back="/" backLabel="Today" pageClass="settings-page"><div className="page-header progress-heading"><PageHeader title="Settings" />
    <p className="muted">Manage your training, nutrition, reminders and data.</p></div>
    <div className="settings-feedback">
      <p className={message ? "notice" : "count-accessible"} role="status">{message}</p>
      {error && !confirm && <p className="error" role="alert">{error}</p>}
    </div>
    <div className="settings-grid">
    <section className="card"><h2>Training and units</h2>
      <Link className="btn-ghost" to="/onboarding">Edit training answers</Link>
      {hasTrainingProfile(profile) && <button className="amber-link" disabled={busy} onClick={() => setConfirm({
        title: 'Redo training answers?',
        text: 'You’ll open a fresh training form. Your existing plan stays active until you save the new answers. Your workout history stays saved.',
        label: 'Redo training answers', action: () => navigate('/onboarding?restart=training'), destructive: false,
      })}>Redo training answers</button>}
      {profile && <FormField id="settings-unit" label="Bodyweight unit"><select id="settings-unit" className="field-control" value={profile.unit} disabled={busy} onChange={event => changeUnits(event.target.value)}>
        <option value="kg">Kilograms (kg)</option><option value="lbs">Pounds (lb)</option>
      </select></FormField>}
    </section>
    <section className="card stack"><h2>Nutrition</h2>
      <p>Change food preferences, allergies and daily targets.</p>
      <Link className="btn-ghost" to="/onboarding?setup=nutrition">Edit nutrition answers</Link>
    </section>
    <ReminderPreferences today={today} />
    <section className="card"><h2>Accessibility</h2>
      <p className="muted small">These preferences apply only in this browser.</p>
      <label>Reduce motion<select className="field-control" value={motion} onChange={event => setMotion(event.target.value)}>
        <option value="system">System</option><option value="reduced">Reduced</option>
      </select></label>
      <label className="meal-check"><input type="checkbox" checked={restAlerts} aria-describedby="rest-alerts-help" onChange={event => {
        const enabled = event.target.checked
        saveRestAlerts(enabled)
        setRestAlerts(enabled)
      }} />Rest timer sound and vibration</label>
      <p id="rest-alerts-help" className="muted small">Applies to this browser when its device supports alerts.</p>
    </section>
    <section className="card stack"><h2>Workouts and measurements</h2>
      <Link className="btn-ghost" to="/history">Edit or reset a dated workout</Link>
      <Link className="btn-ghost" to="/body-progress">Edit or delete a dated body entry</Link></section>
    <section className="card"><h2>Privacy and account</h2>
      <p>Review how LiftStreak stores your data and manage your account records.</p>
      <Link className="btn-ghost" to="/privacy">Open privacy and account</Link></section>
    <details className="card settings-resets">
      <summary>Reset preferences</summary>
      <div className="stack">
        <p>Clear this week’s suggestions or start nutrition setup again. Neither option removes your workouts or food diary.</p>
      <button className="btn-ghost is-destructive" disabled={!ready || busy} onClick={() => setConfirm({
        title: 'Reset this week’s meal plan?',
        text: 'Clear meal suggestions and swaps for the week of ' + displayDate(weekStart(today)) + '. Your food diary entries stay saved.',
        label: 'Clear weekly meal plan', action: () => data.resetMealPlan(today), success: 'This week’s meal plan was cleared.',
      })}>Reset this week’s meal plan</button>
      <button className="btn-ghost is-destructive" disabled={!profile || busy} onClick={() => setConfirm({
        title: 'Reset nutrition setup?',
        text: 'Clear nutrition targets, goal, activity level, body fat estimate, diet, cuisine and meals per day. Your food diary, measurements, allergies and health restrictions stay saved.',
        label: 'Clear nutrition setup', action: resetNutrition, success: 'Nutrition setup reset. Choose Edit nutrition answers to start again.',
      })}>Reset nutrition setup</button>
      </div>
    </details>
    <AccountControls />
  </div>
  <Modal open={Boolean(confirm)} titleId="settings-confirm-title" descriptionId="settings-confirm-copy" onClose={busy ? undefined : () => { setConfirm(null); setError('') }}>
    <h2 id="settings-confirm-title">{confirm?.title}</h2>
    <p id="settings-confirm-copy" className="modal-copy">{confirm?.text}</p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="btn-row modal-actions">
      <button type="button" className="btn-ghost" data-initial-focus disabled={busy} onClick={() => { setConfirm(null); setError('') }}>Cancel</button>
      <button type="button" className={'btn-primary' + (confirm?.destructive === false ? '' : ' is-destructive')}
        aria-busy={busy} disabled={busy} onClick={reset}>{busy ? 'Saving…' : confirm?.label}</button>
    </div>
  </Modal>
  </Layout>
}
