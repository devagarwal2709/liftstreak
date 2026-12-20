import { Icon } from '../ui/Icon.jsx'
import { EmptyState, PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useEffect, useState } from 'react'
import { displayDate, validDateKey } from '../lib/displayDate.js'
import { customSessions } from '../lib/customSessions.js'
import { setText } from '../lib/exerciseTracking.js'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Modal from '../components/Modal.jsx'
import Layout from '../components/Layout.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import { useAccountData } from '../lib/accountData.jsx'
import { useLocalDate } from '../lib/useLocalDate.js'
import { historyRange, summarizeHistory } from '../lib/workoutHistory.js'
import { dayNumber, shiftDate } from '../lib/bodyProgress.js'
import { WorkoutRecap } from '../components/WorkoutTools.jsx'
import ProgressCalendar from '../components/ProgressCalendar.jsx'
import MeasurementTrend from '../components/MeasurementTrend.jsx'
import { routineFromHistory } from '../lib/routinePresets.js'
import { downloadProgressCsv } from '../lib/progressCsv.js'
import { dayIndex, hasTrainingProfile, scheduledWorkout } from '../lib/workoutPlan.js'
import WeeklyGoal from '../components/WeeklyGoal.jsx'
import CoachLink from '../components/CoachLink.jsx'
import DatedChart from '../components/DatedChart.jsx'

const label = displayDate
const views = [['log', 'Workout log'], ['calendar', 'Calendar'], ['exercise', 'Exercise progress'], ['body', 'Body measurements']]

function Bars({ rows, unit }) {
  const max = Math.max(1, ...rows.map(row => row.value))
  return <ul className="history-bars">{rows.map(({ name, value }) => <li key={name}>
    <span>{name}</span><span className="history-track" aria-hidden="true"><i style={{ width: (100 * value / max) + '%' }} /></span><strong>{value}{unit && ' ' + unit}</strong>
  </li>)}</ul>
}

function historyParams(params, changes) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}

function Results({ days, trends, weeks, refresh, selectedDate, selectedSession, focusDate, today, revision, view, params, updateParams }) {
  const {data, profile}=useAccountData()
  const [error,setError]=useState('')
  const [resetting,setResetting]=useState(false)
  async function reset(day) {
    const count=day.lifts.reduce((total,lift)=>total+lift.sets.length,0)
    setResetting(true)
    try { await data.resetCustom(day.date,day.id,count);refresh() }
    catch(err){setError(err.message)}finally{setResetting(false)}
  }
  const choice = params.get('exercise')
  const metric = params.get('metric') ?? 'weight'
  const [records, setRecords] = useState(null)
  const slug = trends.has(choice) ? choice : trends.keys().next().value
  useEffect(() => {
    if (view !== 'exercise' || !slug) return
    let active = true
    data.getWorkoutProgress(shiftDate(today, 1), [slug], profile).then(progress => {
      if (active) setRecords({ slug, bests: progress[slug]?.bests })
    }).catch(() => { if (active) setRecords(null) })
    return () => { active = false }
  }, [data, today, slug, profile, revision, view])
  const shownDays = focusDate ? days.filter(day => day.date === focusDate) : days
  const highlighted = (selectedDate && shownDays.find(day => day.date === selectedDate && (selectedSession ? day.id === selectedSession : !day.custom))) ||
    (focusDate ? shownDays[0] : null)
  const highlightedId = highlighted?.id
  useEffect(() => {
    if (highlightedId) document.getElementById('history-recap-' + highlightedId)?.focus()
  }, [highlightedId])
  if (!days.length) return <EmptyState action={<Link className="btn-primary" to="/workout?mode=custom">Log your first workout</Link>}>No workouts saved in this period.</EmptyState>
  const points = trends.get(slug)?.points ?? []
  const metrics = Object.entries({weight:'Heaviest set (kg)',reps:'Most reps in one set',seconds:'Longest set (seconds)',distance:'Longest distance (km)'})
    .filter(([key])=>points.some(p=>Number.isFinite(p[key])))
  const selected = metrics.some(([key])=>key===metric) ? metric : metrics[0]?.[0]
  const rows = points.filter(p => Number.isFinite(p[selected])).map(p => ({ date: p.date, name: label(p.date), value: p[selected] }))
  rows.sort((a,b) => a.date.localeCompare(b.date))
  const best = rows.reduce((result, row) => !result || row.value >= result.value ? row : result, null)
  const unit = { weight: 'kg', reps: 'reps', seconds: 's', distance: 'km' }[selected]
  const workingSets = days.flatMap(day=>day.lifts).reduce((count,lift)=>count+lift.sets.length,0)
  const workouts = days.filter(day=>day.lifts.length).length
  return <>
    {view !== 'calendar' && <p>{workouts} {workouts===1?'workout':'workouts'} · {workingSets} working {workingSets===1?'set':'sets'} in this period</p>}
    {view === 'exercise' && !trends.size && <ViewStatus title="No exercise results in this period">Log a working set to see progress here.</ViewStatus>}
    {view === 'exercise' && !!trends.size && <section className="card"><h2>Exercise progress</h2>
      <div className="history-filters"><label>Exercise<select value={slug} onChange={e => updateParams({ exercise: e.target.value })}>
        {Array.from(trends, ([id, lift]) => <option key={id} value={id}>{lift.name}</option>)}</select></label>
        <label>Show<select value={selected ?? ''} onChange={e => updateParams({ metric: e.target.value })}>
          {metrics.map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label></div>
      {rows.length ? <>
        {rows.length > 1 && <p>Last two dates · {rows.at(-2).value} {unit} → <strong>{rows.at(-1).value} {unit}</strong></p>}
        <p className="progress-best"><strong>Best this period · {best.value} {unit}</strong><span className="muted small">{best.name}</span></p>
        {records?.slug === slug && Number.isFinite(records.bests?.[selected]) &&
          <p className="muted small">All-time best across workouts · {records.bests[selected]} {unit}</p>}
        <div className="history-chart-grid">
        <DatedChart key={slug + selected} points={rows} unit={unit} label={trends.get(slug).name} />
        <details className="history-exact-results" open><summary>Exact results by date</summary><table className="progress-table">
          <caption className="count-accessible">Exercise results by date</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Result ({unit})</th></tr></thead>
          <tbody>{[...rows].reverse().map(row => <tr key={row.date}><th scope="row">{row.name}</th><td>{row.value}</td></tr>)}</tbody>
        </table></details></div>
      </> : <p>No recorded values for this measure.</p>}
    </section>}
    {view === 'exercise' && !!weeks.size && <section className="card"><h2>Weekly muscle volume</h2><p className="muted small">Completed working sets per primary muscle. Weeks start on Monday.</p>
      {Array.from(weeks).reverse().map(([week, totals]) => <div key={week}><h3>Week of {label(week)}</h3>
        <Bars rows={Array.from(totals, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)} /></div>)}
    </section>}
    {view !== 'exercise' && shownDays.length > 0 && <section className="card"><h2>{focusDate ? 'Workouts on ' + label(focusDate) : 'Workout log'}</h2>{shownDays.map(day => <details key={day.date+day.id} open={day === highlighted || undefined}>
      <summary tabIndex={0} id={'history-recap-' + day.id}>
      {label(day.date)} · {day.name} · {day.status}</summary>
      {day.lifts.length > 0 && <WorkoutRecap name={day.name} partial={day.partial} total={day.total}
        completed={day.lifts.reduce((count, lift) => count + lift.sets.length, 0)} exercises={day.lifts.length}>
        {!day.custom && <Link className="amber-link" to={'/workout?date=' + day.date + '&view=recap'}>View personal bests and next target <Icon name="arrow" size={16} /></Link>}
      </WorkoutRecap>}
      {day.lifts.length ? day.lifts.map(lift => <div key={lift.name}><strong>{lift.name}</strong><ul>{lift.sets.map(set =>
        <li key={set.setNumber}>{day.custom ? <CustomSet date={day.date} set={set} refresh={refresh}/> : <>Set {set.setNumber} · {set.reps ?? '—'} reps · {set.weightKg == null ? 'Weight unrecorded' : set.weightKg + ' kg'}{set.rpe != null && ' · RPE ' + set.rpe}</>}</li>)}</ul></div>) : <p>No working sets logged.</p>}
      <div className="btn-row">
        {day.lifts.length > 0 && <Link className="btn-ghost sm" to="/workout?mode=custom" state={{ repeatWorkout: routineFromHistory(day) }}>Repeat workout</Link>}
        {day.custom ? <ConfirmRemoval busy={resetting} confirm={() => reset(day)} label="Reset this workout"
          message={'Reset ' + day.name + ' on ' + day.date + '? This clears its logged sets and its schedule credit.'} />
          : <Link className="btn-ghost sm" to={'/workout?date='+day.date}>Edit this workout</Link>}
      </div>
    </details>)}{error && <p role="alert">{error}</p>}</section>}
  </>
}

function ConfirmRemoval({ message, label, busy, confirm }) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className="btn-ghost sm" disabled={busy} onClick={() => setOpen(true)}>{label}</button>
    {open && <Modal open titleId="confirm-history" onClose={() => setOpen(false)}>
      <h2 id="confirm-history">{message}</h2>
      <button type="button" className="btn-ghost" data-initial-focus onClick={() => setOpen(false)}>Cancel</button>
      <button type="button" className="btn-primary is-destructive" onClick={() => { setOpen(false); confirm() }}>{label}</button>
    </Modal>}
  </>
}

function CustomSet({date,set,refresh}) {
  const {data}=useAccountData()
  const [editing,setEditing]=useState(false)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const fields=[['reps','Reps',10000],['weightKg','Weight (kg)',2000],['seconds','Seconds',86400],['distanceKm','Distance (km)',1000]].filter(([key])=>set[key]!=null)
  const row={id:set.id,date,kind:'set'}
  async function change(payload){
    setBusy(true)
    try {
      if(payload)await data.editCustom({...row,payload})
      else await data.removeCustom(row)
      setEditing(false);refresh()
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  return <>Set {set.setNumber} · {setText(set)} <button onClick={()=>setEditing(!editing)}>Edit</button>
    {editing && <form className="stack" onSubmit={e=>{
      e.preventDefault()
      const payload={loggedAt:set.loggedAt,sessionId:set.sessionId,sessionName:set.sessionName,exercise:set.exercise}
      const values=new FormData(e.currentTarget)
      for(const [key] of fields)payload[key]=Number(values.get(key))
      change(payload)
    }}>{fields.map(([key,label,max])=><label key={key}>{label}<input type="number" name={key} required defaultValue={set[key]} max={max}
        min={key==='weightKg'?0:key==='distanceKm'?0.000001:1} step={['seconds','reps'].includes(key)?1:'any'}/></label>)}
      <button disabled={busy}>Save set</button><ConfirmRemoval busy={busy} label="Delete set" message={'Delete this ' + set.exercise.name + ' set from ' + date + '?'} confirm={() => change(null)} /></form>}{error && <span role="alert">{error}</span>}</>
}

export default function History() {
  const { data, ready, profile, favourites } = useAccountData()
  const [today] = useLocalDate()
  const [entryDate,setEntryDate]=useState(today)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const updateParams = changes => setParams(current => historyParams(current, changes), { replace: true })
  const view = views.some(([id]) => id === params.get('view')) ? params.get('view') : 'log'
  const requestedDate = params.get('date')
  const selectedDate = validDateKey(requestedDate) ? requestedDate : null
  const selectedSession = params.get('session')
  const explicitPage = params.get('page') ?? ''
  const offset = dayNumber(historyRange(today, 0).from) - dayNumber(selectedDate ?? today)
  const page = /^\d{1,4}$/.test(explicitPage) ? Number(explicitPage) : Math.min(9999, Math.max(0, Math.ceil(offset / 28)))
  const [retry, setRetry] = useState(0)
  const requestedType = params.get('type')
  const type = (view === 'log' || view === 'exercise') && ['scheduled', 'custom'].includes(requestedType) ? requestedType : 'all'
  const [exportNotice, setExportNotice] = useState(null)
  const { from, to } = historyRange(today, page)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!ready) return
    let active = true
    Promise.all([data.sessionRange(from,to),data.listCustom('set',from,to),data.listCustom('credit',from,to),data.calendarHistory(from,to)]).then(([scheduled,sets,credits,calendar])=>{
      if (active) setResult({ from, to, sessions: [...scheduled,...customSessions([...sets,...credits])], ...calendar })
    }).catch(err => { if (active) setResult({ from, to, error: err.message }) })
    return () => { active = false }
  }, [data, ready, from, to, retry])
  const [measurements, setMeasurements] = useState(null)
  const [plan, setPlan] = useState(null)
  useEffect(() => {
    if (!ready || !hasTrainingProfile(profile)) return
    let active = true
    data.getPlan(profile, favourites).then(value => { if (active) setPlan(value) }).catch(() => { if (active) setPlan(null) })
    return () => { active = false }
  }, [data, ready, profile, favourites, today])
  useEffect(() => {
    if (!ready) return
    let active = true
    data.measurements(from, to).then(rows => { if (active) setMeasurements({ from, to, rows }) })
      .catch(() => { if (active) setMeasurements({ from, to, rows: [], error: true }) })
    return () => { active = false }
  }, [data, ready, from, to, retry])
  const current = result?.from === from && result.to === to ? result : null
  const history = current?.sessions ? summarizeHistory(current.sessions.filter(session =>
    type === 'all' || Boolean(session.custom) === (type === 'custom'))) : null
  const calendarDays = view === 'calendar' && current?.sessions
    ? type === 'all' ? history.days : summarizeHistory(current.sessions).days
    : []
  const bodyResult = measurements?.from === from && measurements.to === to ? measurements : null
  const body = bodyResult?.rows ?? []
  const upcoming = new Map()
  const calendarEnd = !page && plan && hasTrainingProfile(profile) ? shiftDate(today, 6 - dayIndex(today)) : to
  for (let date = today; date <= calendarEnd; date = shiftDate(date, 1)) {
    if (!plan || page || calendarDays.some(day => day.date === date && !day.custom)) continue
    const workout = scheduledWorkout(plan, date)
    if (workout) upcoming.set(date, workout)
  }
  const openDay = view === 'calendar' && selectedDate >= from && selectedDate <= calendarEnd ? selectedDate : ''
  const nextSession = upcoming.get(openDay)
  const visibleChanges = current?.changes?.filter(change => view !== 'calendar' || !openDay ||
    change.source === openDay || change.changes.some(item => item.date === openDay))
  return <Layout back="/" backLabel="Today" pageClass="history-page"><PageHeader className="page-header progress-heading" title="Training progress" />
    <nav className="nutrition-views" aria-label="Progress views">{views.map(([id, text]) =>
      <Link replace key={id} to={'/history?' + historyParams(params, { view: id })} aria-current={view === id ? 'page' : undefined}>{text}</Link>)}</nav>
    <div className="history-pager"><button className="btn-ghost" disabled={page >= 9999} onClick={() => updateParams({ page: page + 1, date: null, session: null })}>Earlier</button>
      <strong>{label(from)} – {label(to)}</strong><button disabled={!page} className="btn-ghost" onClick={() => updateParams({ page: page - 1, date: null, session: null })}>Later</button></div>
    <div className="history-filters progress-filters" role="group" aria-label="Workout filters">{(view === 'log' || view === 'exercise') && <label>Workouts shown<select value={type} onChange={e => updateParams({ type: e.target.value })}>
      <option value="all">All workouts</option><option value="scheduled">Scheduled only</option><option value="custom">Custom only</option>
    </select></label>}
    </div>
    {view === 'calendar' && history && <ProgressCalendar from={from} to={calendarEnd} days={calendarDays} upcoming={upcoming} selected={openDay}
      onSelect={date => updateParams({ date, session: null, page })}
      today={today} start={profile?.planStartDate} schedules={current.schedules} changes={current.changes} currentPlan={Boolean(plan)} />}
    {view === 'calendar' && nextSession && <section className="card stack">
      <h2>{label(openDay)} · {nextSession.name}</h2>
      <p className="muted">{nextSession.exercises.length} scheduled exercises</p>
      <Link className="btn-ghost sm" to={openDay === today ? '/workout' : '/workout?day=' + dayIndex(openDay)}>
        {openDay === today ? 'Open today’s workout' : 'Preview workout'}
      </Link>
    </section>}
    {view !== 'exercise' && view !== 'body' && !!visibleChanges?.length && <section className="card"><h2>Schedule changes</h2>
      {visibleChanges.map(d=><details key={d.source}><summary>{label(d.source)} · {d.name} · {d.kind==='skip'?'Skipped':d.kind==='move'?'Moved':d.kind==='easy'?'Easy return':'Redistributed'}</summary>
        {d.changes.map(c=><p key={c.date}>{label(c.date)} · {c.details.join(' · ')}</p>)}
        <CoachLink kind="change" date={d.source}>Why did my plan change?</CoachLink>
      </details>)}</section>}
    {view !== 'body' && (!current ? <Skeleton shape="list" label="Loading history…" /> : current.error ?
      <ViewStatus kind="error" title="Couldn’t load workout history" retry={() => { setResult(null); setRetry(n => n + 1) }}>{current.error}</ViewStatus>
      : (view !== 'calendar' || (openDay && calendarDays.some(day => day.date === openDay))) &&
        <Results {...history} days={view === 'calendar' ? calendarDays : history.days} view={view} today={today} revision={retry} focusDate={openDay}
          selectedDate={openDay ? null : selectedDate} selectedSession={selectedSession} refresh={()=>setRetry(n=>n+1)}
          params={params} updateParams={updateParams} />)}
    {view === 'body' && <>{bodyResult?.error ? <ViewStatus kind="error" title="Couldn’t load bodyweight history" retry={() => setRetry(n => n + 1)}>Workout progress is still available.</ViewStatus> :
      bodyResult ? <MeasurementTrend rows={body} pounds={profile?.unit === 'lbs'} metric={params.get('measurement')}
        onMetric={measurement => updateParams({ measurement })}
        edit={date => navigate('/body-progress?' + historyParams(new URLSearchParams(), { date, measurement: params.get('measurement') }),
          { state: { historyReturn: '/history?' + params } })} />
        : <Skeleton shape="list" label="Loading measurements…" />}
    <Link className="btn-ghost sm" to="/body-progress">Log a body measurement</Link></>}
    {view === 'log' && <><WeeklyGoal today={today} revision={retry} />
    <details className="card"><summary>Log a forgotten workout</summary>
      <label>Workout date<input type="date" max={today} value={entryDate} onChange={e=>setEntryDate(e.target.value)}/></label>
      {entryDate && entryDate<=today && <div className="btn-row"><Link className="btn-ghost" to={'/workout?date='+entryDate}>Open scheduled workout</Link>
        <Link className="btn-ghost" to={'/workout?mode=custom&date='+entryDate}>Open custom workout</Link></div>}
    </details></>}
    <div className="history-filters progress-filters" role="group" aria-label="Export progress">
      <button type="button" className="btn-ghost" disabled={!history || !bodyResult || bodyResult.error || (!history.days.length && !body.length)}
        onClick={() => {
          try {
            downloadProgressCsv(history.days, body, from, to)
            setExportNotice({ from, to, type, text: 'CSV download started.' })
          } catch { setExportNotice({ from, to, type, text: 'Couldn’t start the CSV download. Try again.' }) }
        }}>Export this period (CSV)</button>
      <small className="muted">{bodyResult?.error ? 'Reload body measurements before exporting.' :
        'Includes ' + (type === 'all' ? 'all workouts' : type + ' workouts') + ' and body measurements for this period.'}</small>
      {bodyResult?.error && <button type="button" className="amber-link" onClick={() => setRetry(n => n + 1)}>Retry measurements</button>}
      {exportNotice?.from === from && exportNotice.to === to && exportNotice.type === type && <p role="status">{exportNotice.text}</p>}
    </div>
  </Layout>
}
