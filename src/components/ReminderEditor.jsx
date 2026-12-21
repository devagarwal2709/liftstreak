import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DAYS } from '../data.js'
import { useAuth } from '../lib/AuthProvider.jsx'
import { read, write } from '../lib/storage.js'
import { browserReminderKey } from '../lib/useBrowserReminders.js'
import { reminderClock } from '../lib/trainingCheckin.js'
import { displayDate } from '../lib/displayDate.js'

const clock = minute => String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
const minutes = value => {
  const [h,m] = value.split(':').map(Number)
  return h * 60 + m
}

export default function ReminderEditor({review,act,busy}){
  const [params]=useSearchParams()
  const { user } = useAuth()
  const key = browserReminderKey(user?.id ?? 'guest')
  const [browser, setBrowser] = useState(() => Boolean(read(key)))
  const [browserStatus, setBrowserStatus] = useState('')
  const [time,setTime]=useState(clock(review.settings.minute))
  const [zone,setZone]=useState(review.settings.zone)
  const [days,setDays]=useState(review.settings.weekdays)
  const [overrides, setOverrides] = useState(() => Object.fromEntries(
    Object.entries(review.settings.minutesByDay ?? {}).map(([day, value]) => [day, clock(value)])))
  const paused = review.enabled && review.settings.pausedUntil > reminderClock(review.settings.zone).date
  const dirty = time !== clock(review.settings.minute) || zone !== review.settings.zone ||
    days.length !== review.settings.weekdays.length || days.some(day => !review.settings.weekdays.includes(day)) ||
    days.some(day => (overrides[day] || '') !== (review.settings.minutesByDay?.[day] == null ? '' : clock(review.settings.minutesByDay[day])))
  const zones=[...new Set([review.settings.zone,Intl.DateTimeFormat().resolvedOptions().timeZone,'UTC',...(Intl.supportedValuesOf?.('timeZone') ?? [])])]
  return <details className="reminder-editor" open={params.has('reminders') || undefined}>
    <summary><span>In-app reminders <span className="reminder-status" data-enabled={review.enabled && !paused}>{paused ? 'Paused' : review.enabled ? 'On' : 'Off'}</span></span></summary>
    <p>Reminders appear while LiftStreak is open. You can also enable browser alerts on this device.</p>
    <p className="muted small">Saved time zone · {review.settings.zone}</p>
    <form onSubmit={e=>{
      e.preventDefault()
      if (busy || (review.enabled && !dirty)) return
      const minutesByDay = Object.fromEntries(days.filter(day => overrides[day]).map(day => [day, minutes(overrides[day])]))
      if(days.length && time)act('enable',undefined,{settings:{minute:minutes(time),zone,weekdays:[...days].sort(),minutesByDay}})
    }}><div className="checkin-fields"><label>Default reminder time<input type="time" required disabled={busy} value={time} onChange={e=>setTime(e.target.value)}/></label>
    <label>Time zone<select disabled={busy} value={zone} onChange={e=>setZone(e.target.value)}>{zones.map(z=><option key={z}>{z}</option>)}</select></label></div>
    <fieldset disabled={busy}><legend>Reminder days</legend><div className="weekday-buttons">{DAYS.map((d,i)=><button type="button" className="btn-ghost" key={d} aria-pressed={days.includes(i)} onClick={()=>setDays(current=>current.includes(i)?current.filter(n=>n!==i):[...current,i])}>{d}</button>)}</div></fieldset>
    {!!days.length && <details><summary>Set different times by day</summary>
      <p className="muted small">A day’s own time takes priority. Blank days use the default time.</p>
      <div className="checkin-fields">{[...days].sort().map(day => <div key={day}>
        <label>{DAYS[day]}<input type="time" disabled={busy} value={overrides[day] ?? ''}
          onChange={e => setOverrides(current => ({ ...current, [day]: e.target.value }))}/></label>
        {overrides[day] && <button className="amber-link small" type="button" disabled={busy}
          aria-label={'Use default time for ' + DAYS[day]} onClick={() => setOverrides(current => ({ ...current, [day]: '' }))}>Use default time</button>}
      </div>)}</div>
    </details>}
    <p className="muted small" role="status">{busy ? 'Saving reminder preferences…' : dirty ? 'You have unsaved reminder changes.' :
      review.enabled ? 'Reminder preferences saved.' : 'Reminders are off.'}</p>
    <div className="btn-row"><button className="btn-primary" disabled={busy || !days.length || !time || (review.enabled && !dirty)}>{review.enabled?'Save reminder':'Turn reminders on'}</button>
    {review.enabled && <button className="btn-ghost" type="button" disabled={busy}
      onClick={() => act(paused ? 'resumeReminders' : 'pauseReminders')}>{paused ? 'Resume reminders' : 'Pause for a week'}</button>}
    {review.enabled && <button className="btn-ghost" type="button" disabled={busy} onClick={()=>act('disable')}>Turn off</button>}</div></form>
    {paused && <p className="muted small">Paused until {displayDate(review.settings.pausedUntil)} in your reminder time zone.</p>}
    {globalThis.Notification && <button className="btn-ghost sm" type="button" onClick={async () => {
      setBrowserStatus('')
      if (browser) { write(key, false); setBrowser(false); return }
      try {
        const permission = await Notification.requestPermission()
        if (permission === 'granted') { write(key, true); setBrowser(true); setBrowserStatus('Browser alerts enabled for this device.') }
        else setBrowserStatus('Allow notifications in your browser settings to turn on alerts.')
      } catch { setBrowserStatus('Browser alerts are unavailable. In-app reminders still work.') }
    }}>{browser ? 'Turn off browser alerts on this device' : 'Enable browser alerts on this device'}</button>}
    {browserStatus && <p className="muted small" role="status">{browserStatus}</p>}
  </details>
}
