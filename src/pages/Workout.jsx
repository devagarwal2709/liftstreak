import { Icon } from '../ui/Icon.jsx'
import { EmptyState, PageHeader } from '../ui/Layout.jsx'
import { LoggedLabel } from '../ui/Progress.jsx'
import { useState, useEffect, useRef } from 'react'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { useLocation, useSearchParams } from 'react-router-dom'
import { currentWeekDays } from '../lib/makeup.js'
import CustomWorkout from './CustomWorkout.jsx'
import ExercisePreview from '../components/ExercisePreview.jsx'
import Layout from '../components/Layout.jsx'
import Modal from '../components/Modal.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import { DAYS } from '../data.js'
import { planWeek } from '../lib/nutrition.js'
import { dateKey } from '../lib/storage.js'
import { displayDate } from '../lib/displayDate.js'
import { useAccountData } from '../lib/accountData.jsx'
import { alternativeReason, dayIndex, plannedExercises, workoutAlternatives, workoutComplete } from '../lib/workoutPlan.js'
import { personalRecords } from '../lib/workoutProgress.js'
import { useLocalDate } from '../lib/useLocalDate.js'
import { useAuth } from '../lib/AuthProvider.jsx'
import { useRestTimer } from '../lib/useRestTimer.js'
import { adjustWorkout } from '../lib/workoutAdjustments.js'
import { ExerciseNavigation, focusLift, RecapHistoryLink, RestBar, WorkoutRecap, workoutVolume } from '../components/WorkoutTools.jsx'
import CoachLink from '../components/CoachLink.jsx'
import { clearSetFields, readSetFields, setDraftKey, writeSetFields } from '../lib/workoutDrafts.js'

const loadFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })

function Card({ navigation, restTimer, ex, data, active, onTap, onEdit, onSwap, onRepeat, onQuickLog, draftKey, detailedOpen, saving, progress, date, lastLog }) {
  const { pathname, search } = useLocation()
  const all = data.sets.every(s => s.done)
  const records = progress ? personalRecords(data.sets, progress.previous) : []
  const target = progress?.suggestion
  const last = progress?.lastSet
  const lastHere = data.sets.findLast(set => set.done && set.reps)
  const repeatable = lastHere ?? last
  const nextIndex = data.sets.findIndex(set => !set.done)
  const fields = draftKey && nextIndex >= 0 ? readSetFields(draftKey(nextIndex)) : {}
  const weightSource = repeatable?.weight != null && (lastHere ? 'last set in this workout' : 'previous session')
  return (
    <section id={`lift-${ex.id}`} tabIndex={-1} aria-label={ex.name} className={'exercise-card' + (all ? ' done' : active ? ' active' : '')}>
      <div className="exercise-top">
        <div className="grow"><h3 className="exercise-name"><Link to={'/exercises/' + encodeURIComponent(ex.guide ?? ex.id)}
          state={{ from: '/workout', workoutReturn: pathname + search, focusExercise: ex.id }}>{ex.name}</Link></h3>
          <p className="muted small">{ex.timed ? ex.muscles : `${ex.sets} sets × ${ex.repRange} reps · ${ex.restSeconds}s rest`}</p></div>
        {active && !all && !ex.timed && <span className="badge amber">Up next</span>}
        <Link to={`/exercises/${encodeURIComponent(ex.guide ?? ex.id)}`}
          state={{ from: '/workout', workoutReturn: pathname + search, focusExercise: ex.id }} className="amber-link small">How to <Icon name="arrow" size={16} /></Link>
      </div>

      {restTimer}
      {target && !ex.timed && <div className="workout-suggestion">
        <strong>{Number.isFinite(target.weightKg)
          ? (target.kind === 'deload' ? 'Lighter session' : 'Suggested weight') + ' · ' + loadFormat.format(target.weightKg) + ' kg'
          : 'Rep guidance'}</strong>
        <p className="muted small">{target.reason}</p>
      </div>}
      {last && <p className="muted small workout-last"><strong>Last session</strong> · {last.reps} reps{last.weight != null ? ' at ' + loadFormat.format(last.weight) + ' kg' : ''}</p>}
      {onQuickLog && nextIndex >= 0 && <form className="quick-set" key={nextIndex + ':' + detailedOpen} aria-label={ex.name + ', log set ' + (nextIndex + 1)}
        onChange={event => writeSetFields(draftKey(nextIndex), { ...readSetFields(draftKey(nextIndex)), ...Object.fromEntries(new FormData(event.currentTarget)) })} onSubmit={event => {
        event.preventDefault()
        const inputs = new FormData(event.currentTarget)
        onQuickLog(ex.id, nextIndex, {
          reps: Number(inputs.get('reps')),
          weight: inputs.get('weight') === '' ? null : Number(inputs.get('weight')),
          rpe: fields.rpe ? Number(fields.rpe) : null,
        })
      }}>
        <p><strong>Log set {nextIndex + 1}</strong><span className="muted small"> · Target {ex.repRange} reps</span></p>
        <div className="quick-set-fields">
          <label>Reps<input name="reps" type="number" inputMode="numeric" min="1" max="999" required defaultValue={fields.reps ?? ex.reps} disabled={saving} /></label>
          <label>Weight (kg, optional)<input name="weight" type="number" inputMode="decimal" min="0" step="any"
            defaultValue={fields.weight ?? repeatable?.weight ?? ''} disabled={saving} /></label>
          <button className="btn-primary" disabled={saving}>Complete set</button>
        </div>
        {fields.weight === undefined && weightSource && <p className="muted small">Weight filled from your {weightSource}.</p>}
        {fields.rpe && <p className="muted small">Effort rating entered: {fields.rpe} / 10</p>}
        <button type="button" className="amber-link small" disabled={saving}
          onClick={event => onTap(ex.id, nextIndex, new FormData(event.currentTarget.form))}>Add effort rating or use detailed entry</button>
      </form>}
      <div className={'logger-entry' + (ex.timed ? ' warmup-entry' : '')}>
        {!ex.timed && <ExercisePreview slug={ex.id} equipment={plannedExercises.get(ex.id)?.equipment} />}
        <table className="set-table" aria-label={ex.name + ' sets'}>
          <thead><tr><th scope="col">Set</th><th scope="col">{ex.timed ? 'Target' : 'Reps'}</th>
            {!ex.timed && <th scope="col">kg</th>}<th scope="col">Status</th></tr></thead>
          <tbody>{data.sets.map((set, i) => <tr key={i} className={set.done ? 'done-set' : i === nextIndex ? 'active-set' : ''}
            data-just-logged={lastLog?.id === ex.id && lastLog.idx === i || undefined}>
            <th scope="row">{ex.label || i + 1}</th><td>{set.reps ?? ex.repRange}</td>
            {!ex.timed && <td>{set.weight != null ? loadFormat.format(set.weight) : '—'}</td>}
            <td>{set.done ? <><LoggedLabel />
              <button type="button" className="amber-link small" disabled={saving} aria-label={`${ex.timed ? 'Undo warm-up' : 'Edit'} ${ex.name}, set ${i + 1}`}
                onClick={() => onEdit(ex.id, i)}>{ex.timed ? 'Undo warm-up' : 'Edit'}</button></>
              : <button type="button" className="amber-link small" disabled={saving} aria-label={`${i === nextIndex ? 'Up next · Log' : 'Log'} ${ex.name}, set ${i + 1}`}
                onClick={() => onTap(ex.id, i)}>{i === nextIndex ? 'Up next' : 'Log'}</button>}
              {set.rpe != null && <small>RPE {set.rpe}</small>}{records[i] && <small className="record-badge">{records[i]}</small>}
            </td>
          </tr>)}</tbody>
        </table>
      </div>

      {onRepeat && nextIndex >= 0 && repeatable && <button type="button" className="btn-ghost sm workout-swap" disabled={saving}
        onClick={() => onRepeat(ex.id, nextIndex, repeatable)}>Log same set · {repeatable.reps} reps{repeatable.weight != null ? ' · ' + loadFormat.format(repeatable.weight) + ' kg' : ''}</button>}
      {(ex.cue || date || onSwap) && <details className="form-cue"><summary>Exercise details</summary>
        {ex.reason && <p>{ex.reason}</p>}{ex.cue && <p>{ex.cue}</p>}{ex.mistake && <p>{ex.mistake}</p>}
        {date && <div className="coach-context-links">
          <CoachLink kind="why" date={date} slug={ex.id}>Why this exercise?</CoachLink>
          <CoachLink kind="next" date={date} slug={ex.id}>What should I lift next?</CoachLink>
        </div>}
        {onSwap && <button type="button" className="btn-ghost sm workout-swap" disabled={saving} onClick={onSwap}>Equipment busy?</button>}
      </details>}
      {navigation}
      {all && <div className="done-check">✓ Done</div>}
    </section>
  )
}

export default function Workout() {
  const { data, ready, error, profile, favourites, refreshProfile, notice } = useAccountData()
  const [date, setDate] = useLocalDate()
  const [params] = useSearchParams()
  const requested = params.get('date')
  const past = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) && requested < date &&
    dateKey(new Date(requested + 'T12:00:00')) === requested ? requested : null
  const rawDay = params.get('day')
  const preview = rawDay && /^[0-6]$/.test(rawDay) && Number(rawDay) !== dayIndex(date) ? Number(rawDay) : null

  if (params.get('mode') === 'custom') return <CustomWorkout />
  if (!ready) return <Layout back="/plan" backLabel="My plan" right={<Link className="btn-ghost sm" to="/workout?mode=custom">Custom workout</Link>}>
    <PageHeader title="Workout" />{!error && <ViewStatus kind="loading" title="Loading your workout…" />}</Layout>
  return <WorkoutDay key={(past || date) + ':' + preview} historical={Boolean(past)} date={past || date} preview={preview} data={data}
    profile={profile} favourites={favourites} onDayChange={setDate} refreshProfile={refreshProfile} notice={notice} />
}

function WorkoutDay({ historical, date, preview, data, onDayChange, profile, favourites, refreshProfile, notice }) {
  const { user } = useAuth()
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const [editingPast, setEditingPast] = useState(false)
  const [savedHere, setSavedHere] = useState(false)
  const [setFeedback, setSetFeedback] = useState('')
  const [lastLog, setLastLog] = useState(null)
  const rest = useRestTimer(JSON.stringify([user?.id ?? 'guest', date, 'planned']), !historical && preview === null)
  const stopRest = rest.stop
  const [session, setSession] = useState(null)
  const [loadingError, setLoadingError] = useState('')
  const [retry, setRetry] = useState(0)
  const [pending, setPending] = useState(null)
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [rpe, setRpe] = useState('')
  const [adding, setAdding] = useState(false)
  const [adjustment, setAdjustment] = useState(null)
  const [progress, setProgress] = useState(null)
  const [progressError, setProgressError] = useState('')
  const [progressRetry, setProgressRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const savingLock = useRef(false)
  const [focusAfterLog, setFocusAfterLog] = useState(null)
  const [saveError, setSaveError] = useState('')
  const [invalidField, setInvalidField] = useState(null)
  const lifts = session?.prescription?.exercises.filter(exercise => !exercise.timed).map(exercise => exercise.id).join(',')

  useEffect(() => {
    const today = historical ? date : dateKey()
    if (today !== date) {
      onDayChange(today)
      return
    }
    let active = true
    const load = preview === null
      ? data.loadWorkout(today, profile, favourites)
      : data.getPlan(profile, favourites).then(plan => ({ plan }))
    load
      .then(saved => { if (active) setSession(saved) })
      .catch(err => { if (active) setLoadingError(err.message) })
    return () => { active = false }
  }, [data, historical, date, onDayChange, preview, profile, favourites, retry])

  useEffect(() => {
    if (!lifts) return
    let active = true
    data.getWorkoutProgress(date, lifts.split(','), profile)
      .then(result => { if (active) setProgress(result) })
      .catch(() => { if (active) setProgressError('Previous weights and records couldn’t load.') })
    return () => { active = false }
  }, [data, date, lifts, profile, progressRetry])

  useEffect(() => {
    if (notice !== 'Offline sets synced.') return
    setSession(current => current?.syncPending ? { ...current, syncPending: false } : current)
  }, [notice])

  const completed = Boolean(session?.prescription && workoutComplete(session.prescription,
    (id, number) => session.entries[id]?.sets[number - 1]?.done))
  const terminal = completed || Boolean(session?.skipped || session?.endedEarly)
  useEffect(() => {
    if (terminal) stopRest()
  }, [terminal, stopRest])
  useEffect(() => {
    if (!focusAfterLog || saving) return
    const target = focusAfterLog === 'recap' ? document.getElementById('current-workout-recap')
      : document.getElementById('lift-' + focusAfterLog)?.querySelector('.quick-set input[name="reps"]')
    target?.focus()
    setFocusAfterLog(null)
  }, [focusAfterLog, saving])

  const hasPrescription = Boolean(session?.prescription)
  useEffect(() => {
    if (hasPrescription && state?.focusExercise) jumpToLift(state.focusExercise)
  }, [hasPrescription, state?.focusExercise])

  if (!session) {
    return (
      <Layout back="/plan" backLabel="My plan" right={<Link className="btn-ghost sm" to="/workout?mode=custom">Custom workout</Link>}>
        <PageHeader title="Workout" />
        {loadingError ? <ViewStatus kind="error" title="Couldn’t load your workout" retry={() => {
          setLoadingError(''); setRetry(value => value + 1)
        }}>{loadingError}</ViewStatus> : <ViewStatus kind="loading" title="Loading your workout…" />}
      </Layout>
    )
  }

  if (preview !== null || !session.prescription) {
    const day = preview === null ? null : currentWeekDays(session.plan,date)[preview]
    const plannedDays = currentWeekDays(session.plan,date).filter(item => item.exercises.length)
    const next = plannedDays.find(item => item.index > dayIndex(date)) ?? plannedDays[0]
    return <Layout back="/plan" backLabel="My plan" right={<Link className="btn-ghost sm" to="/workout?mode=custom">Custom workout</Link>}>
      <header className="workout-heading">
        <p className="eyebrow">{preview === null ? 'Today' : DAYS[preview] + ' · Session preview'}</p>
        <PageHeader title={day?.exercises.length ? day.name : !session.plan ? 'Build your plan' : next ? 'Rest day' : 'No scheduled workout'} />
        {preview !== null && day?.exercises.length > 0 && <p className="muted">Open Workout on this day to log your sets.</p>}
      </header>
      {day?.exercises.length > 0 && <div className="stack">
        {day.exercises.map(ex => <div className="card" key={ex.id}>
          <div className="row-name">{ex.name}</div>
          <p className="muted small">{ex.sets} sets × {ex.repRange} reps · {ex.restSeconds}s rest</p>
          <p className="muted para">{ex.reason}</p>
        </div>)}
      </div>}
      {!session.plan ? <EmptyState action={<div className="btn-row"><Link className="btn-primary" to="/onboarding">Set up your plan</Link><Link className="btn-ghost" to="/workout?mode=custom">Log a workout</Link></div>}>
        Tell LiftStreak what equipment you have and how often you can train.
      </EmptyState> : <div className="btn-row spaced">
        {preview === null && next && <Link className="btn-primary" to={'/workout?day=' + next.index}>Preview {DAYS[next.index]}’s workout <Icon name="arrow" size={16} /></Link>}
        {preview !== null && <Link className="btn-primary" to="/workout">Go to today</Link>}
        <Link className="btn-ghost" to="/plan">View weekly plan</Link>
      </div>}
    </Layout>
  }

  const { entries, prescription } = session
  const exercises = prescription.exercises
  const main = exercises.filter(ex => !ex.timed)
  const draftFor = (id, index) => setDraftKey(user?.id ?? 'guest', date, id, index)
  const isDone = id => entries[id].sets.every(s => s.done)
  const doneCount = main.filter(e => isDone(e.id)).length
  const firstUndone = exercises.find(e => !isDone(e.id))?.id

  async function mutate(save) {
    const today = historical ? date : dateKey()
    if (today !== date) {
      onDayChange(today)
      return false
    }
    if (savingLock.current) return false
    savingLock.current = true
    setSaving(true)
    setSaveError('')
    try {
      const saved = await save(today)
      setSession(saved)
      setSavedHere(true)
      return saved
    } catch (err) {
      setSaveError(err.message)
      return false
    } finally {
      savingLock.current = false
      setSaving(false)
    }
  }

  const update = (id, index, patch) => mutate(today => data.saveSet(today, session, id, index, patch))

  async function changeWorkout(action) {
    if (!await mutate(today => data.adjustWorkout(today, session, action, profile))) return
    setLastLog(null)
    setAdjustment(null)
    stopRest()
    if (action.type === 'resume' && params.has('view')) {
      setParams(current => {
        const next = new URLSearchParams(current)
        next.delete('view')
        return next
      }, { replace: true })
    }
    if (action.scope === 'future' || action.scope === 'both') await refreshProfile()
  }

  if (session.skipped) return <Layout back="/plan" backLabel="My plan" right={<Link className="btn-ghost sm" to="/workout?mode=custom">Custom workout</Link>}>
    <header className="workout-heading">
      <PageHeader title="Workout skipped" />
      <p className="muted">Your logged sets are saved. Resume if you decide to train today.</p>
    </header>
    {saveError && <p className="error" role="alert">{saveError}</p>}
    <div className="btn-row">
      <button type="button" className="btn-primary" disabled={saving} onClick={() => changeWorkout({ type: 'resume' })}>Resume workout</button>
      <Link to="/plan" className="btn-ghost">Back to plan</Link>
    </div>
  </Layout>

  async function tap(id, idx, quickFields) {
    const today = historical ? date : dateKey()
    if (today !== date) {
      onDayChange(today)
      return
    }
    const s = entries[id].sets[idx]
    const ex = exercises.find(e => e.id === id)
    if (s.done) return
    if (ex.timed) {
      if (await update(id, idx, { done: true, weight: null, reps: null, rpe: null })) {
        setLastLog({ id, idx })
        setSetFeedback(ex.name + ' complete.')
      }
      return
    }
    const last = entries[id].sets.findLast(set => set.done && set.reps) ?? progress?.[id]?.lastSet
    const drafted = readSetFields(draftFor(id, idx))
    setWeight(quickFields?.get('weight') ?? drafted.weight ?? String(last?.weight ?? ''))
    setReps(quickFields?.get('reps') ?? drafted.reps ?? String(ex.reps))
    setRpe(drafted.rpe ?? '')
    setSaveError('')
    setPending({ id, idx, editing: false })
  }

  function editSet(id, idx) {
    const set = entries[id].sets[idx]
    setWeight(set.weight == null ? '' : String(set.weight))
    setReps(String(set.reps ?? ''))
    setRpe(String(set.rpe ?? ''))
    setSaveError('')
    setPending({ id, idx, editing: true })
  }

  async function removeSet() {
    if (!await mutate(today => data.deleteSet(today, session, pending.id, pending.idx))) return
    setSetFeedback(pendingName + ', set ' + (pending.idx + 1) + ' deleted.')
    setLastLog(null)
    setPending(null)
    setAdjustment(null)
  }

  async function undoLog(id, idx) {
    if (!entries[id]?.sets[idx]?.done) return
    if (!await update(id, idx, { done: false, weight: null, reps: null, rpe: null })) return
    setLastLog(null)
    setSetFeedback(exercises.find(ex => ex.id === id).name + ' · Log undone.')
    stopRest()
  }

  async function logWorkingSet(id, index, { weight, reps, rpe }, editing = false, quick = false) {
    if (rpe != null && (!Number.isInteger(rpe) || rpe < 1 || rpe > 10)) {
      setSaveError('Open detailed entry and enter an effort rating from 1 to 10, or clear it.')
      return false
    }
    const saved = await update(id, index, { done: true, weight: weight ?? null, reps, rpe: rpe ?? null })
    if (!saved) return false
    const exercise = exercises.find(ex => ex.id === id)
    setLastLog(editing ? null : { id, idx: index })
    setSetFeedback(exercise.name + ', set ' + (index + 1) + (editing ? ' updated.' : ' logged.'))
    if (!editing) {
      clearSetFields(draftFor(id, index))
      const next = saved.prescription?.exercises.find(ex => !ex.timed && saved.entries[ex.id].sets.some(set => !set.done))
      if (next) {
        const setIndex = saved.entries[next.id].sets.findIndex(set => !set.done)
        rest.start(exercise.restSeconds, next.name + ' · Set ' + (setIndex + 1))
      } else stopRest()
      if (quick) setFocusAfterLog(next?.id ?? 'recap')
    }
    return true
  }

  function invalidSet(field, message) {
    setInvalidField(field)
    setSaveError(message)
    const input = document.getElementById('set-' + field)
    const details = input?.closest('details')
    if (details) details.open = true
    input?.focus()
  }
  function setValidation(field, hint) {
    const invalid = Boolean(saveError && invalidField === field)
    return { 'aria-invalid': invalid, 'aria-describedby': [hint, invalid && 'set-error'].filter(Boolean).join(' ') || undefined }
  }

  async function finishSet(skip) {
    if (!pending || saving) return
    const { id, idx } = pending
    const completedReps = Number(reps)
    if (!Number.isInteger(completedReps) || completedReps < 1 || completedReps > 999) {
      invalidSet('reps', 'Enter the reps you completed, from 1 to 999.')
      return
    }
    const w = skip || weight === '' ? null : Number(weight)
    if (w !== null && (!Number.isFinite(w) || w < 0)) {
      invalidSet('weight', 'Enter a weight of zero or more, or skip the weight.')
      return
    }
    const effort = rpe === '' ? null : Number(rpe)
    if (effort !== null && (!Number.isInteger(effort) || effort < 1 || effort > 10)) {
      invalidSet('rpe', 'Enter an effort from 1 to 10, or leave it blank.')
      return
    }
    setInvalidField(null)
    if (!await logWorkingSet(id, idx, { weight: w, reps: completedReps, rpe: effort }, pending.editing)) return
    setPending(null)
  }

  function changeDetailed(field, value) {
    const setters = { weight: setWeight, reps: setReps, rpe: setRpe }
    if (invalidField === field) { setInvalidField(null); setSaveError('') }
    setters[field](value)
    if (pending && !pending.editing) writeSetFields(draftFor(pending.id, pending.idx), { weight, reps, rpe, [field]: value })
  }

  const pendingName = pending ? exercises.find(e => e.id === pending.id).name : ''
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date(`${date}T12:00:00`))

  const recorded = Object.values(entries).reduce((n,e)=>n+e.sets.filter(s=>s.done).length,0)
  const totalSets = main.reduce((sum, ex) => sum + ex.sets, 0)
  const loggedSets = main.reduce((sum, ex) => sum + entries[ex.id].sets.filter(set => set.done).length, 0)
  const nextLift = main.find(ex => !isDone(ex.id))
  const setRows = main.flatMap(ex => entries[ex.id].sets.map((set, i) => ({ exerciseSlug: ex.id, setNumber: i + 1, done: set.done })))
  const records = main.flatMap(ex => personalRecords(entries[ex.id].sets, progress?.[ex.id]?.previous)
    .filter(Boolean).map(record => ex.name + ' · ' + record))
  const loggedExercises = main.filter(ex => entries[ex.id].sets.some(set => set.done))
  const nextTarget = loggedExercises.find(ex => !prescription.recovery && Number.isInteger(ex.reps))
  const recapOnly = session.endedEarly || (params.get('view') === 'recap' && loggedSets > 0)
  const recap = <WorkoutRecap id="current-workout-recap" celebrate={completed && !historical && !recapOnly && Boolean(lastLog)} name={prescription.name} completed={loggedSets} total={totalSets}
    exercises={loggedExercises.length} records={records} partial={session.endedEarly} standalone={recapOnly}
    duration={(Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 1000} notes={session.notes}
    volume={workoutVolume(main.flatMap(ex => entries[ex.id].sets.filter(set => set.done).map(set => ({ reps: set.reps, weightKg: set.weight }))))}
    next={nextTarget ? 'Aim for ' + nextTarget.repRange + ' reps on ' + nextTarget.name + ' with a manageable weight.' : undefined}>
    <div className="btn-row">
      <Link className="btn-primary" to="/">Done</Link>
      <RecapHistoryLink date={date} id={session.id} />
      {session.endedEarly && <button type="button" className="btn-ghost" disabled={saving} onClick={() => changeWorkout({ type: 'resume' })}>Resume this workout</button>}
    </div>
  </WorkoutRecap>
  const canShorten = !prescription.shortened && main.some(ex => ex.sets > 1 && !entries[ex.id].sets.at(-1).done)

  function openAdjustment(action) {
    setSaveError('')
    setAdjustment(action)
  }

  function chooseSessionOption(event, type) {
    const menu = event.currentTarget.closest('details')
    menu.open = false
    menu.querySelector('summary').focus()
    openAdjustment({ type })
  }

  async function resetWorkout() {
    if (!await mutate(day => data.resetWorkout(day, session, recorded))) return
    setSetFeedback('Workout reset.')
    setLastLog(null)
    stopRest()
    for (const ex of main) entries[ex.id].sets.forEach((_, index) => clearSetFields(draftFor(ex.id, index)))
    setAdjustment(null)
  }

  function jumpToLift(id) {
    focusLift('lift-' + id)
  }

  if (historical && !editingPast && !recapOnly) {
    return <Layout back="/history" backLabel="History" pageClass="workout-page">
      <PageHeader title={'Workout on ' + displayDate(date)} />
      <h2>{prescription.name}</h2>
      <p className="muted">{loggedSets} of {totalSets} working sets logged</p>
      {exercises.map(ex => {
        const sets = entries[ex.id].sets
        if (!sets.some(set => set.done)) return null
        return <section className="card" key={ex.id}>
          <h3>{ex.name}</h3>
          {sets.map((set, i) => set.done && <p key={i}>Set {i + 1} · {ex.timed ? 'Warm-up complete' : set.reps + ' reps'}
            {set.weight != null && ' · ' + loadFormat.format(set.weight) + ' kg'}
            {set.rpe != null && ' · RPE ' + set.rpe}</p>)}
        </section>
      })}
      <button className="btn-primary" onClick={() => setEditingPast(true)}>{completed ? 'Edit session' : 'Finish logging'}</button>
    </Layout>
  }
  if (recapOnly) {
    return <Layout back="/history" backLabel="History" pageClass="workout-page">
      {saveError && <p className="error" role="alert">{saveError}</p>}
      {recap}
    </Layout>
  }

  return (
    <Layout back={historical ? "/history" : "/plan"} backLabel={historical ? "History" : "My plan"} right={historical ? <button className="btn-ghost sm" disabled={saving} onClick={() => setEditingPast(false)}>Review session</button> : <Link className="btn-ghost sm" to="/workout?mode=custom">Custom workout</Link>} pageClass="workout-page">
      <header className="workout-heading">
        <p className="eyebrow">{historical ? "Editing " + displayDate(date) : weekday} · Week {planWeek(profile?.planStartDate, date)}</p>
        <PageHeader title={prescription.name} />
        <p className="muted">{main.length} {main.length === 1 ? 'exercise' : 'exercises'} · {loggedSets} of {totalSets} working sets logged{prescription.recovery ? ' · Keep the effort easy' : prescription.shortened && ' · Shortened'}</p>
        <div className="gym-actions btn-row">
          {nextLift && <button type="button" className="btn-ghost" onClick={() => jumpToLift(nextLift.id)}>Active set<span className="active-lift-name"> · {nextLift.name}</span></button>}
        </div>
        {(saving || savedHere || session.syncPending) && <div className="muted small workout-sync">
          <span role="status">
          {!saving && setFeedback && <span className="set-feedback" key={setFeedback}>{setFeedback} </span>}
          {saving ? 'Saving or syncing…' : session.syncPending || notice === 'Offline sets synced.' ? null : user ? 'Synced to your account' : 'Saved on this device'}
          </span>
          {lastLog && <button type="button" className="amber-link" disabled={saving}
            onClick={() => undoLog(lastLog.id, lastLog.idx)}>Undo last log</button>}

        </div>}
        {(doneCount < main.length || recorded > 0) && <details className="session-options" onKeyDown={event => {
          if (event.key !== 'Escape' || !event.currentTarget.open) return
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary').focus()
        }}>
          <summary>Session options</summary>
          <p className="muted small">Log each set to save it. Unsubmitted entries stay in this tab.</p>
          <div className="btn-row workout-actions">
            {doneCount < main.length && <>
              {!historical && <button type="button" className="btn-ghost sm" onClick={() => setAdding(true)}>Add exercise</button>}
              {canShorten && <button type="button" className="btn-ghost sm" disabled={saving} onClick={e => chooseSessionOption(e, 'shorten')}>Shorten workout</button>}
              {loggedSets > 0 && <button type="button" className="btn-ghost sm" disabled={saving} onClick={e => chooseSessionOption(e, 'finish')}>Finish early</button>}
              <button type="button" className="btn-ghost sm" disabled={saving} onClick={e => chooseSessionOption(e, 'skip')}>Skip workout</button>
            </>}
            {recorded > 0 && <button type="button" className="btn-ghost sm is-destructive" disabled={saving} onClick={e => chooseSessionOption(e, 'reset')}>Reset this workout</button>}
          </div>
        </details>}
      </header>
      <div className="session-layout">
      <aside className="session-index" aria-label="Session overview">
        <progress aria-label="Main sets logged" value={loggedSets} max={totalSets} />
        <label className="session-mobile-exercise"><span className="count-accessible">Jump to exercise</span>
          <select value="" onChange={event => jumpToLift(event.target.value)}>
            <option value="" disabled>Jump to exercise</option>
            {exercises.map(ex => <option key={ex.id} value={ex.id}>{ex.name} · {entries[ex.id].sets.filter(set => set.done).length}/{entries[ex.id].sets.length}</option>)}
          </select>
        </label>

      </aside>
      <section className="session-log" aria-label="Workout log">
      {!pending && !adjustment && saveError && <p className="error" role="alert">{saveError}</p>}
      {progressError && <p className="muted small" role="status">{progressError}{' '}
        <button className="amber-link" onClick={() => { setProgressError(''); setProgressRetry(value => value + 1) }}>Try again</button>
      </p>}

      {exercises.some(ex => ex.timed) && <h2 className="mono-label">Warm up</h2>}
      {exercises.some(ex => ex.timed) ? <div className="exercise-list">
        {exercises.filter(ex => ex.timed).map(ex =>
          <Card key={ex.id} ex={ex} data={entries[ex.id]} active={firstUndone === ex.id} onTap={tap} onEdit={undoLog} saving={saving} lastLog={lastLog} />
        )}
      </div> : <details className="warmup-tip"><summary>Warm-up tips</summary><p>Start with a few minutes of easy movement and practise each exercise lightly before your working sets.</p></details>}

      <h2 className="mono-label gap-top working-label">Working sets</h2>
      <div className="exercise-list">
        {main.map((ex, index) => {
          const options = workoutAlternatives(ex.id, profile).filter(option => !entries[option.slug])
          const kept = entries[ex.id].sets.findLastIndex(set => set.done) + 1
          const canSwapToday = kept < ex.sets && (!kept || exercises.length < 8)
          const card = <Card key={ex.id} ex={ex} data={entries[ex.id]} date={date} active={firstUndone === ex.id} onTap={tap} onEdit={editSet} saving={saving}
              restTimer={!terminal && nextLift?.id === ex.id && <RestBar rest={rest} />}
              navigation={<ExerciseNavigation index={index} exercises={main} jump={exercise => jumpToLift(exercise.id)} />}
              detailedOpen={pending?.id === ex.id} lastLog={lastLog}
              draftKey={index => draftFor(ex.id, index)}
              onQuickLog={nextLift?.id === ex.id && !historical ? (id, i, patch) => logWorkingSet(id, i, patch, false, true) : null}
              progress={prescription.recovery ? null : progress?.[ex.id]} onRepeat={prescription.recovery ? null : logWorkingSet}
              onSwap={options.length && (canSwapToday || !historical) ? () => openAdjustment({ type: 'swap', from: ex.id, options,
                kept, scope: canSwapToday ? 'today' : 'future', canSwapToday }) : null} />
          if (!nextLift || nextLift.id === ex.id || kept) return card
          return <details className="card queued-lift" key={ex.id}>
            <summary>{ex.name} · {ex.sets} sets</summary>{card}
          </details>
        })}
      </div>

      {completed && recap}
      </section>
      </div>
      {!terminal && !nextLift && <RestBar rest={rest} />}

      <Modal open={Boolean(pending)} titleId="log-set-title" onClose={saving ? undefined : () => setPending(null)}>
          <h3 className="lg" id="log-set-title">{pendingName} · Set {pending ? pending.idx + 1 : ''}</h3>
          <p className="muted small">Record the reps you completed. Weight is optional.</p>
          <label className="mono-label tight" htmlFor="set-reps">Reps completed</label>
          <div className="input-row">
            <input id="set-reps" {...setValidation("reps")} className="input-field" type="number" inputMode="numeric" min="1" max="999" step="1"
              value={reps} disabled={saving} onChange={e => changeDetailed('reps', e.target.value)} onKeyDown={e => e.key === 'Enter' && finishSet(false)} />
          </div>
          <label className="mono-label tight" htmlFor="set-weight">Weight lifted</label>
          <div className="input-row">
            <input id="set-weight" {...setValidation("weight")} className="input-field" type="number" inputMode="decimal" min="0" placeholder="0" value={weight}
              disabled={saving} onChange={e => changeDetailed('weight', e.target.value)} onKeyDown={e => e.key === 'Enter' && finishSet(false)} />
            <div className="unit-badge">kg</div>
          </div>
          <details className="set-effort" key={pending?.id + ':' + pending?.idx + ':' + pending?.editing}
            open={pending?.editing && entries[pending.id].sets[pending.idx].rpe != null}>
            <summary>Effort rating (optional)</summary>
            <p className="muted small" id="set-rpe-help">Rate the set from 1 to 10. A 10 means you couldn’t do another rep.</p>
            <label className="mono-label tight" htmlFor="set-rpe">Effort (RPE)</label>
            <div className="input-row">
              <input id="set-rpe" {...setValidation("rpe", "set-rpe-help")} className="input-field" type="number" inputMode="numeric" min="1" max="10" step="1"
                value={rpe} placeholder="1–10" disabled={saving} onChange={e => changeDetailed('rpe', e.target.value)} />
            </div>
          </details>
          {pending && saveError && <p id="set-error" className="error" role="alert">{saveError}</p>}
          <div className="btn-row">
            <button className="btn-primary grow" disabled={saving} onClick={() => finishSet(false)}>{saving ? 'Saving…' : pending?.editing ? 'Save changes' : 'Done'}</button>
            {pending?.editing ? <button className="btn-ghost is-destructive" disabled={saving}
              onClick={() => openAdjustment({ type: 'delete' })}>Delete set</button> :
              <button className="btn-ghost" disabled={saving} onClick={() => finishSet(true)}>Skip weight</button>}
          </div>
      </Modal>

      <Modal open={adding} titleId="extra-exercise" onClose={() => setAdding(false)}>
        <h2 id="extra-exercise">Add exercise</h2>
        <p>Log extra exercises in a custom workout. Your scheduled sets stay saved separately.</p>
        <Link className="btn-primary" to="/exercises">Browse exercises</Link>
        <button type="button" className="btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
      </Modal>
      <Modal open={Boolean(adjustment)} titleId="workout-adjustment-title" onClose={saving ? undefined : () => setAdjustment(null)}>
        <h3 className="lg" id="workout-adjustment-title">{adjustment?.type === 'swap' ? 'Swap exercise' :
          adjustment?.type === 'skip' ? 'Skip this workout?' :
            adjustment?.type === 'delete' ? 'Delete this set?' : adjustment?.type === 'reset' ? 'Reset this workout?' :
              adjustment?.type === 'finish' ? 'Finish this workout early?' : 'Shorten this workout?'}</h3>
        {adjustment?.type==='skip' && <label>Reason<select value={adjustment.reason ?? 'other'} onChange={e=>setAdjustment({...adjustment,reason:e.target.value})}>
          <option value="other">Prefer to skip</option><option value="sick">Sick</option><option value="injured">Injured</option><option value="travelling">Travelling</option></select></label>}
        {adjustment?.type === 'swap' ? <>
          {adjustment.kept > 0 && <p className="muted small">Sets already logged stay with the original exercise. The swap applies to its remaining sets.</p>}
          {!historical && <label>Apply swap<select value={adjustment.scope} onChange={e => setAdjustment({ ...adjustment, scope: e.target.value })}>
            <option value="today" disabled={!adjustment.canSwapToday}>This workout only</option>
            <option value="future">Future workouts only</option>
            <option value="both" disabled={!adjustment.canSwapToday}>This and future workouts</option>
          </select></label>}
          <div className="workout-options">
            {adjustment.options.map(option => <button type="button" className="btn-ghost" key={option.slug} disabled={saving}
              onClick={() => changeWorkout({ type: 'swap', from: adjustment.from, to: option.slug, scope: adjustment.scope })}>
              <strong>{option.name}</strong>
              <small>{alternativeReason(plannedExercises.get(adjustment.from), option)}</small>
            </button>)}
          </div>
        </> : <p className="muted small">
          {adjustment?.type === 'skip' ? 'Keep your recorded sets and mark this workout skipped.' :
            adjustment?.type === 'delete' ? 'You can log this set again after deleting its current entry.' :
              adjustment?.type === 'finish' ? 'Save your logged sets in History. This session will be marked finished early.' :
              adjustment?.type === 'reset' ? `Clear ${recorded} logged ${recorded === 1 ? 'set' : 'sets'} for ${displayDate(date)}. Other workouts and your routine stay saved.` :
                'Remove one remaining set per lift where possible. Your recorded sets stay saved.'}
        </p>}
        {adjustment?.type === 'shorten' && <ul className="workout-change-preview">
          {adjustWorkout(session, setRows, { type: 'shorten' }, profile).prescription?.exercises.map((ex, i) =>
            ex.sets !== exercises[i].sets && <li key={ex.id}>{ex.name} · {exercises[i].sets} → {ex.sets} sets</li>)}
        </ul>}
        {adjustment && saveError && <p className="error" role="alert">{saveError}</p>}
        <div className="btn-row">
          {adjustment?.type !== 'swap' && <button type="button" className={['delete', 'reset'].includes(adjustment?.type) ? 'btn-primary is-destructive' : 'btn-primary'} disabled={saving}
            onClick={() => adjustment.type === 'delete' ? removeSet() : adjustment.type === 'reset' ? resetWorkout() : changeWorkout(adjustment)}>
            {saving ? 'Saving…' : adjustment?.type === 'finish' ? 'Save and finish' : adjustment?.type === 'skip' ? 'Skip workout' :
              adjustment?.type === 'delete' ? 'Delete set' : adjustment?.type === 'reset' ? 'Reset workout' : 'Shorten workout'}
          </button>}
          <button type="button" className="btn-ghost" data-initial-focus disabled={saving} onClick={() => setAdjustment(null)}>Cancel</button>
        </div>
      </Modal>
    </Layout>
  )
}
