import { PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import Modal from '../components/Modal.jsx'
import { displayDate, validDateKey } from '../lib/displayDate.js'
import { useAccountData } from '../lib/accountData.jsx'
import { useLocalDate } from '../lib/useLocalDate.js'
import { measures, shiftDate } from '../lib/bodyProgress.js'

import MeasurementTrend, { asShown, unitFor } from '../components/MeasurementTrend.jsx'

function Entry({ date, row, busy, save, pounds }) {
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(Object.keys(measures).map(key => [key, form.get(key) === '' ? null : Number(form.get(key))]))
    if(pounds && values.weightKg!=null) values.weightKg=values.weightKg===asShown(row?.weightKg,'weightKg',true)
      ? row.weightKg : values.weightKg/2.20462262185
    save({ date, ...values, intakeComplete: form.has('complete') })
  }
  return <form onSubmit={submit} className="meal-fields">
    {Object.entries(measures).map(([key, m]) => <label key={key}>{m.label} ({unitFor(key,pounds)})
      <input type="number" name={key} min={asShown(m.min,key,pounds)} max={asShown(m.max,key,pounds)} step="any" defaultValue={asShown(row?.[key],key,pounds) ?? ''} /></label>)}
    <label className="body-check"><input type="checkbox" name="complete" defaultChecked={row?.intakeComplete} />I logged everything I ate and drank on this date.</label>
    <button disabled={busy} className="btn-primary">{row ? 'Save entry' : 'Log bodyweight'}</button>
  </form>
}

function Tracker({ today, returnState }) {
  const { data, profile, changeTarget } = useAccountData()
  const [params, setParams] = useSearchParams()
  const requestedDate = params.get('date')
  const date = validDateKey(requestedDate) && requestedDate <= today ? requestedDate : today
  function setField(key, value) {
    setParams(current => {
      const next = new URLSearchParams(current)
      next.set(key, value)
      return next
    }, { replace: true, state: returnState })
  }
  const setDate = value => setField('date', value)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    let active = true
    data.progress(today).then(r => { if (active) setResult(r) }).catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [data, today, retry])
  async function update(fn, message) {
    setBusy(true); setError(''); setNotice('')
    try {
      await fn()
      setNotice(message)
      try { setResult(await data.progress(today)) } catch (err) { setError(err.message) }
      return true
    }
    catch (err) { setError(err.message); return false }
    finally { setBusy(false) }
  }
  const latest = result?.rows.reduce((last, r) => r.weightKg != null && (!last || r.date > last.date) ? r : last, null)
  const pounds = profile?.unit === 'lbs'
  const estimate = result?.estimate
  const row = result?.rows.find(r => r.date === date)
  const loaded = Boolean(result)
  useEffect(() => {
    if (loaded && validDateKey(requestedDate)) document.getElementById('entry-date')?.focus()
  }, [loaded, requestedDate])
  return <>
    <PageHeader className="page-header progress-heading" title="Body progress" description="Record measurements and review your changes over time." />
    {error && <ViewStatus kind="error" title={notice ? 'Couldn’t refresh measurements' : result ? 'Couldn’t update progress' : 'Couldn’t load measurements'}
      retry={() => { setError(''); setRetry(n => n + 1) }}>{error}</ViewStatus>}
    {!result ? !error && <Skeleton shape="list" label="Loading measurements…" /> : <div className="body-progress-layout">
      <div className="body-progress-controls meal-diary">
      {latest && <div className="measurement-latest"><span className="muted small">Last weight</span>
        <strong>{asShown(latest.weightKg,'weightKg',pounds)} {unitFor('weightKg',pounds)}</strong>
        <span>{displayDate(latest.date)}</span></div>}
      <section className="card meal-fields"><h2>{row?'Edit daily entry':'Daily entry'}</h2>
        <p className="muted small">{date === today ? 'Today · ' : 'Past entry · '}{displayDate(date)}</p>
        <label>Date<input id="entry-date" type="date" max={today} disabled={busy} value={date} onChange={e => { if (e.target.value && e.target.value <= today) { setDate(e.target.value); setNotice('') } }} /></label>
        <Entry pounds={profile?.unit==='lbs'} key={JSON.stringify([date,row])} row={row} busy={busy} date={date} save={r => update(() => data.saveMetric(r), 'Entry saved.')} />
        <p role="status">{notice}</p>
        {row && <button className="btn-ghost is-destructive" disabled={busy} onClick={() => { setError(''); setConfirmDelete(true) }}>Delete this entry</button>}
      </section>
      <details className="card meal-fields adaptive-target"><summary>Adaptive calorie target</summary>
        {profile?.nutrition && <p>Current target · {profile.nutrition.calories} kcal/day</p>}
        <p className="muted small">This is an optional estimate based on your logs.</p>
        <small>Review period · {displayDate(shiftDate(today, -21))} to {displayDate(shiftDate(today, -1))}</small>
        {estimate.reason ? <p>{estimate.reason}</p> : <>
          <p>Average logged intake was {estimate.intake} kcal/day across {estimate.days} complete food days. Your seven-day average weight changed by {estimate.change.toFixed(2)} kg over {estimate.span} days.</p>
          <p>The trend suggests maintenance near {estimate.observed} kcal/day. Water shifts and incomplete records can affect this estimate. LiftStreak limits the change in estimated maintenance to 150 kcal/day from your profile estimate.</p>
          <button className="btn-ghost" disabled={busy || profile?.adaptiveMaintenance === estimate.maintenance} onClick={() => update(() => changeTarget(today, false), 'Target updated.')}>Use {estimate.calories} kcal/day</button>
        </>}
        {profile?.adaptiveMaintenance != null && <button className="btn-ghost" disabled={busy} onClick={() => update(() => changeTarget(today, true), 'Profile target restored.')}>Restore profile target</button>}
      </details>
      <Modal open={confirmDelete} titleId="body-delete-title" descriptionId="body-delete-copy" onClose={busy ? undefined : () => setConfirmDelete(false)}>
        <h2 id="body-delete-title">Delete this entry?</h2>
        <p id="body-delete-copy">Clear measurements and the intake-complete mark for {displayDate(date)}.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="btn-row"><button className="btn-primary is-destructive" disabled={busy} onClick={async () => {
          if (await update(() => data.saveMetric({date,weightKg:null,bodyFatPct:null,waistCm:null,intakeComplete:false}), 'Dated entry deleted.')) {
            setConfirmDelete(false)
            requestAnimationFrame(() => document.getElementById('entry-date')?.focus())
          }
        }}>Delete entry</button><button className="btn-ghost" disabled={busy} data-initial-focus onClick={() => setConfirmDelete(false)}>Cancel</button></div>
      </Modal>
      </div>
      <MeasurementTrend savedDate={notice === 'Entry saved.' && !busy && !error ? date : null} today={today} pounds={profile?.unit==='lbs'} rows={result.rows}
        metric={params.get('measurement')} onMetric={measurement => setField('measurement', measurement)}
        edit={selected=>{setDate(selected);setNotice('');document.getElementById('entry-date')?.focus()}} />
    </div>}
  </>
}

export default function BodyProgress() {
  const { ready } = useAccountData()
  const { state } = useLocation()
  const [today] = useLocalDate()
  return <Layout back="/" backLabel="Today" pageClass="body-progress-page">{ready ? <Tracker key={today} today={today} returnState={state} /> :
    <><PageHeader title="Body progress" /><Skeleton shape="list" label="Loading profile…" /></>}</Layout>
}
