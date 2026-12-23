import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { LoggedLabel } from '../ui/Progress.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import ExercisePreview from '../components/ExercisePreview.jsx'
import Layout from '../components/Layout.jsx'
import Modal from '../components/Modal.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { useAccountData } from '../lib/accountData.jsx'
import { fetchExercises, titleCase } from '../lib/library.js'
import { deriveMode, metricOptions, trackingLabels, setText } from '../lib/exerciseTracking.js'
import { dateKey } from '../lib/storage.js'
import { appendWorkoutExercise, customDraftKey, movementMetrics, readCustomDraft } from '../lib/customWorkoutData.js'
import { customSessions } from '../lib/customSessions.js'
import { dayIndex, hasTrainingProfile, scheduledWorkout } from '../lib/workoutPlan.js'
import { mondayOf } from '../lib/behaviour.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { displayDate } from '../lib/displayDate.js'
import { downloadProgressCsv } from '../lib/progressCsv.js'
import { groups } from '../data/explorerRegions.js'
import { DAYS } from '../data.js'
import { useVisible } from '../lib/useMotionAllowed.js'
import { useRestTimer } from '../lib/useRestTimer.js'
import { ExerciseNavigation, focusLift, RecapHistoryLink, RestBar, WorkoutRecap, workoutVolume } from '../components/WorkoutTools.jsx'
import { beginnerRoutines, exerciseHistorySnapshot, previousExerciseResults, routineLastUsed } from '../lib/routinePresets.js'
import { clearSetFields, readSetFields, setDraftKey, writeSetFields } from '../lib/workoutDrafts.js'

const uuid = () => crypto.randomUUID()
const muscleOptions = Object.values(groups).flat()
const blank = () => ({ name: '', exercises: [], date: dateKey(), sessionId: uuid(), startedAt: Date.now() })
function makeRow(kind, payload) { return { id: uuid(), kind, date: dateKey(), payload } }

function sessionForExport(name, date, exercises, setRows) {
  const lifts = exercises.map(ex => ({
    name: ex.name,
    sets: setRows
      .filter(r => r.payload.exercise.slug === ex.slug)
      .sort((a, b) => a.payload.loggedAt - b.payload.loggedAt)
      .map((r, i) => ({ setNumber: i + 1, ...r.payload })),
  })).filter(l => l.sets.length)
  return [{ date, custom: true, name: name || 'Custom workout', status: 'Complete', lifts }]
}

export default function CustomWorkout() {
  const { user, loading } = useAuth()
  const { data, profile, favourites, notice } = useAccountData()
  return (
    <Layout back="/workout" backLabel="Scheduled workout" pageClass="custom-workout-page">
      <PageHeader className="page-header" eyebrow="Workout" title="Custom workout" />
      {loading
        ? <p role="status" className="loading-label">Loading your workout…</p>
        : <Builder key={user?.id || 'guest'} owner={user?.id || 'guest'} data={data} profile={profile} favourites={favourites} syncNotice={notice} />}
    </Layout>
  )
}

function Builder({ owner, data, profile, favourites, syncNotice }) {
  const key = customDraftKey(owner)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const guideAdd = location.state?.guideAdd
  const guideHeading = useRef(null)
  const routineWrite = useRef(false)
  const drag = useRef(null)
  const recapRef = useRef(null)

  const [tab, setTab] = useState('active')
  const [guideError, setGuideError] = useState('')
  const [incomingRoutine, setIncomingRoutine] = useState(null)
  const [dragging, setDragging] = useState(null)
  const [draft, setDraft] = useState(() => {
    const saved = readCustomDraft(owner)
    const paramDate = params.get('date')
    const validParam = paramDate && paramDate <= dateKey() && dateKey(new Date(paramDate + 'T12:00:00')) === paramDate
    const base = saved ? { ...blank(), ...saved, sessionId: saved.sessionId || uuid(), startedAt: saved.startedAt || Date.now() } : blank()
    return validParam ? { ...base, date: paramDate } : base
  })

  const [routines, setRoutines] = useState([])
  const [personal, setPersonal] = useState([])
  const [scheduled, setScheduled] = useState(false)
  const [recap, setRecap] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [deleteRoutineOpen, setDeleteRoutineOpen] = useState(false)
  const [pendingSets, setPendingSets] = useState(0)
  const [queuedSets, setQueuedSets] = useState(null)
  const [lastLog, setLastLog] = useState(null)
  const [logged, setLogged] = useState([])
  const [recentCustom, setRecentCustom] = useState([])
  const [previousScheduled, setPreviousScheduled] = useState([])
  const [matches, setMatches] = useState([])
  const [searchError, setSearchError] = useState('')
  const [searched, setSearched] = useState(false)
  const [customMetrics, setCustomMetrics] = useState(['reps'])
  const [customMuscles, setCustomMuscles] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const chosenDate = draft.date || dateKey()
  const rest = useRestTimer(JSON.stringify([owner, 'custom']), chosenDate === dateKey())

  useEffect(() => { if (recap) recapRef.current?.querySelector('.workout-recap')?.focus() }, [recap])
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(draft)) } catch {} }, [draft, key])

  useEffect(() => {
    let active = true
    if (hasTrainingProfile(profile)) {
      data.getPlan(profile, favourites)
        .then(plan => { if (active) setScheduled(Boolean(scheduledWorkout(plan, chosenDate))) })
        .catch(() => { if (active) setScheduled(false) })
    }
    return () => { active = false }
  }, [data, profile, favourites, chosenDate])

  useEffect(() => {
    let active = true
    data.listCustom('set', chosenDate, chosenDate)
      .then(rows => { if (active) setLogged(rows.filter(r => r.payload.sessionId === draft.sessionId)) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [data, draft.sessionId, chosenDate])

  useEffect(() => {
    let active = true
    const from = shiftDate(dateKey(), -90), to = dateKey()
    Promise.allSettled([data.sessionRange(from, to), data.listCustom('set', from, to)]).then(([sched, cust]) => {
      if (!active) return
      setPreviousScheduled(sched.value ?? [])
      setRecentCustom(cust.value ?? [])
    })
    return () => { active = false }
  }, [data, logged.length])

  useEffect(() => {
    let active = true
    Promise.all([data.listCustom('routine'), data.listCustom('movement')]).then(([saved, moves]) => {
      if (active) { setRoutines(saved); setPersonal(moves) }
    }).catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [data])

  useEffect(() => {
    if (!data.pendingCustomSets || !draft.sessionId) return
    let active = true
    data.pendingCustomSets(chosenDate, draft.sessionId).then(count => { if (active) setQueuedSets(count) }).catch(() => {})
    return () => { active = false }
  }, [data, draft.sessionId, chosenDate, logged, syncNotice])

  const query = (params.get('find') ?? '').slice(0, 100)
  function setQuery(value) {
    setParams(current => {
      const next = new URLSearchParams(current)
      if (value) next.set('find', value)
      else next.delete('find')
      return next
    }, { replace: true, state: location.state })
  }

  useEffect(() => {
    let active = true
    setMatches([]); setSearchError(''); setSearched(false)
    if (!query.trim()) return
    const timer = setTimeout(() => fetchExercises({ q: query.trim(), limit: 18 }).then(result => {
      if (active) { setMatches(result.items); setSearched(true) }
    }).catch(() => { if (active) setSearchError('Library search needs a connection. You can still use saved exercises.') }), 180)
    return () => { active = false; clearTimeout(timer) }
  }, [query])

  const consumedPrefill = useRef(null)
  useEffect(() => {
    const item = location.state?.prefill
    if (!item || consumedPrefill.current === location.key) return
    consumedPrefill.current = location.key
    try {
      setDraft(d => ({ ...d, exercises: appendWorkoutExercise(d.exercises, item) }))
    } catch (err) { setError(err.message) }
    navigate(location.pathname + location.search, { replace: true, state: { focusExercise: item.slug } })
  }, [location, navigate])

  useEffect(() => {
    const routine = location.state?.repeatWorkout
    if (!routine) return
    setIncomingRoutine(routine)
    navigate(location.pathname + location.search, { replace: true })
  }, [location, navigate])

  useEffect(() => { if (guideAdd) guideHeading.current?.focus() }, [guideAdd])

  const previous = useMemo(() => previousExerciseResults(previousScheduled, recentCustom), [previousScheduled, recentCustom])
  const lastUsedMap = useMemo(() => routineLastUsed(routines, recentCustom), [routines, recentCustom])
  const pastSessions = useMemo(() => customSessions(recentCustom).sort((a, b) => b.date.localeCompare(a.date)), [recentCustom])
  const personalMatches = personal.map(row => row.payload).filter(ex => ex.name.toLowerCase().includes(query.trim().toLowerCase()))
  const guideReturn = { from: '/workout', workoutReturn: location.pathname + location.search }

  async function persist(kind, payload) {
    setBusy(true); setError('')
    try { return await data.saveCustom(makeRow(kind, payload)) }
    catch (err) { setError(err.message); return null }
    finally { setBusy(false) }
  }

  function add(ex) {
    const exercise = {
      slug: ex.slug, name: ex.name, mode: ex.mode,
      ...(ex.metrics?.length ? { metrics: ex.metrics } : {}),
      ...(ex.primary?.length ? { primary: ex.primary } : {}),
    }
    setDraft(d => ({ ...d, exercises: appendWorkoutExercise(d.exercises, exercise) }))
    setQuery(''); setNotice(ex.name + ' added.')
  }

  function move(index, offset) {
    if (offset === 0 || index + offset < 0 || index + offset >= draft.exercises.length) return
    const exercises = [...draft.exercises]
    const [ex] = exercises.splice(index, 1)
    exercises.splice(index + offset, 0, ex)
    setDraft({ ...draft, exercises })
    setNotice(ex.name + ' moved to position ' + (index + offset + 1) + '.')
  }

  function loadRoutine(routine, row = null, date = chosenDate) {
    if (draft.exercises.length && !window.confirm('Replace the exercise list in this workout? Saved sets stay in History.')) return
    setDraft({
      name: routine.name, exercises: routine.exercises, date,
      ...(row ? { routineId: row.id, routineDate: row.date } : {}),
      sessionId: uuid(), startedAt: Date.now(),
    })
    setIncomingRoutine(null)
    setTab('active')
    setNotice(routine.name + ' loaded. Start logging or adjust exercises below.')
  }

  function handleRoutineSelect(value) {
    if (!value) return
    const saved = routines.find(r => r.id === value)
    if (saved) return loadRoutine(saved.payload, saved)
    const template = beginnerRoutines.find(r => 'tpl:' + r.name === value)
    if (template) loadRoutine(template)
  }

  function finish() {
    const movements = draft.exercises.filter(ex => logged.some(row => row.payload.exercise.slug === ex.slug))
    const first = movements[0]
    const last = first && logged.filter(row => row.payload.exercise.slug === first.slug).sort((a, b) => b.payload.loggedAt - a.payload.loggedAt)[0]
    rest.stop()
    setRecap({
      name: draft.name || 'Custom workout', date: chosenDate, id: draft.sessionId,
      completed: logged.length, exercises: movements.length,
      duration: chosenDate === dateKey() && draft.startedAt ? (Date.now() - draft.startedAt) / 1000 : undefined,
      volume: workoutVolume(logged.map(row => row.payload)),
      records: [],
      next: last && 'Start with ' + setText(last.payload) + ' on ' + first.name + ' if it felt manageable.',
    })
    for (const ex of draft.exercises) clearSetFields(setDraftKey(owner, draft.sessionId, ex.slug))
    setLastLog(null)
    setDraft(blank())
  }

  async function undoLastLog() {
    if (!lastLog || busy || pendingSets) return
    setBusy(true); setError('')
    try {
      await data.removeCustom(lastLog)
      setLogged(items => items.filter(item => item.id !== lastLog.id))
      setLastLog(null); setNotice('Last set log undone.'); rest.stop()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  if (recap) {
    return (
      <div ref={recapRef}>
        <WorkoutRecap {...recap} id="custom-workout-recap" celebrate>
          <div className="btn-row">
            <Link className="btn-primary" to="/">Done</Link>
            <RecapHistoryLink date={recap.date} id={recap.id} />
            <button className="btn-ghost" type="button" onClick={() => setRecap(null)}>Start another workout</button>
          </div>
        </WorkoutRecap>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="custom-tabs no-print" role="tablist" aria-label="Custom workout views">
        <button type="button" role="tab" aria-selected={tab === 'active'} onClick={() => setTab('active')}>Active workout</button>
        <button type="button" role="tab" aria-selected={tab === 'previous'} onClick={() => setTab('previous')}>
          Previous workouts ({pastSessions.length})
        </button>
      </div>

      {tab === 'previous' ? (
        <PreviousWorkoutsView
          sessions={pastSessions}
          rawRows={recentCustom}
          data={data}
          onReload={session => loadRoutine({
            name: session.prescription.name,
            exercises: session.prescription.exercises.map(ex => ({
              slug: ex.id, name: ex.name, mode: ex.mode,
              ...(ex.metrics ? { metrics: ex.metrics } : {}),
              ...(ex.primary ? { primary: ex.primary } : {}),
            })),
          }, null, dateKey())}
          onRefresh={() => {
            const from = shiftDate(dateKey(), -90), to = dateKey()
            data.listCustom('set', from, to).then(rows => setRecentCustom(rows ?? [])).catch(() => {})
          }}
        />
      ) : (
        <>
          {incomingRoutine && (
            <section className="card stack no-print">
              <h2>Repeat {incomingRoutine.name}</h2>
              <div className="btn-row">
                <button type="button" className="btn-primary" onClick={() => loadRoutine(incomingRoutine, null, dateKey())}>Use this workout</button>
                <button type="button" className="btn-ghost" onClick={() => setIncomingRoutine(null)}>Cancel</button>
              </div>
            </section>
          )}

          {/* Printable header */}
          <div className="print-only">
            <h1>{draft.name || 'Custom workout'}</h1>
            <p>{displayDate(chosenDate)} · {logged.length} sets logged</p>
          </div>

          {/* Unified top controls: Workout details + Routine dropdown + Export */}
          <section className="card stack no-print">
            <div className="checkin-fields">
              <label>Workout name (optional)
                <input className="search-input" maxLength={100} value={draft.name}
                  onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Push day" />
              </label>
              <label>Workout date
                <input type="date" required max={dateKey()} value={chosenDate}
                  onChange={e => { if (e.target.value && e.target.value <= dateKey()) setDraft({ ...draft, date: e.target.value }) }} />
              </label>
              <label>Load a routine
                <select value="" onChange={e => handleRoutineSelect(e.target.value)}>
                  <option value="">Choose a routine…</option>
                  {routines.length > 0 && (
                    <optgroup label="Saved routines">
                      {routines.map(row => {
                        const used = lastUsedMap.get(row.id)
                        return (
                          <option key={row.id} value={row.id}>
                            {row.payload.name}{used ? ' — Last used ' + displayDate(used, 'short') : ' — Not used yet'}
                          </option>
                        )
                      })}
                    </optgroup>
                  )}
                  <optgroup label="Beginner templates">
                    {beginnerRoutines.map(t => (
                      <option key={t.name} value={'tpl:' + t.name}>{t.name} ({t.exercises.length} exercises)</option>
                    ))}
                  </optgroup>
                </select>
              </label>
            </div>

            <div className="btn-row">
              {draft.exercises.length > 0 && (
                <button type="button" className="btn-ghost sm" disabled={busy || !draft.name.trim()} onClick={async () => {
                  if (draft.routineId) {
                    setBusy(true)
                    try {
                      const row = await data.editCustom({ id: draft.routineId, date: draft.routineDate, kind: 'routine', payload: { name: draft.name.trim(), exercises: draft.exercises } })
                      setRoutines(items => items.map(x => x.id === row.id ? row : x))
                      setNotice('Routine updated.')
                    } catch (err) { setError(err.message) } finally { setBusy(false) }
                  } else {
                    const row = await persist('routine', { name: draft.name.trim(), exercises: draft.exercises })
                    if (row) { setRoutines(items => [...items, row]); setNotice('Routine saved for next time.') }
                  }
                }}>{draft.routineId ? 'Update routine' : 'Save as routine'}</button>
              )}
              {draft.routineId && (
                <button type="button" className="btn-ghost sm is-destructive" disabled={busy} onClick={() => setDeleteRoutineOpen(true)}>
                  Delete routine
                </button>
              )}
              {logged.length > 0 && (
                <>
                  <button type="button" className="btn-ghost sm" onClick={() => window.print()}>Save as PDF</button>
                  <button type="button" className="btn-ghost sm" onClick={() =>
                    downloadProgressCsv(sessionForExport(draft.name, chosenDate, draft.exercises, logged), [], chosenDate, chosenDate)
                  }>Download CSV</button>
                </>
              )}
            </div>

            {/* Always-available Exercise Search + Personal Exercise creator */}
            <label>Add an exercise
              <input id="workout-search" className="search-input" type="search" maxLength={100}
                placeholder="Search 889 exercises or type a custom movement…" value={query}
                onChange={e => setQuery(e.target.value)} />
            </label>

            {query.trim() && (
              <div className="stack">
                {searchError && <p role="status">{searchError}</p>}
                {[...personalMatches, ...matches].map(ex => (
                  <div className="between builder-search-result" key={ex.slug}>
                    <button type="button" className="btn-ghost"
                      disabled={draft.exercises.length >= 40 || draft.exercises.some(x => x.slug === ex.slug)}
                      onClick={() => add(ex)}>
                      + {ex.name} · {trackingLabels[ex.mode]}
                    </button>
                    <BuilderGuide exercise={ex} context={guideReturn} />
                  </div>
                ))}
                {(searched || searchError) && ![...personalMatches, ...matches].some(ex => ex.name.toLowerCase() === query.trim().toLowerCase()) && (
                  <details className="card" open>
                    <summary>Add “{query.trim()}” as a personal exercise</summary>
                    <div className="stack" style={{ marginTop: 12 }}>
                      <fieldset className="custom-checkbox-group">
                        <legend>What do you track? (Select one or more)</legend>
                        <div className="profile-options">
                          {metricOptions.map(opt => (
                            <label key={opt.key}>
                              <input type="checkbox" checked={customMetrics.includes(opt.key)}
                                onChange={e => setCustomMetrics(curr =>
                                  e.target.checked ? [...curr, opt.key] : curr.length > 1 ? curr.filter(k => k !== opt.key) : curr
                                )} />
                              {opt.label}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <fieldset className="custom-checkbox-group">
                        <legend>Target muscles (for skeleton highlight)</legend>
                        <div className="profile-options">
                          {muscleOptions.map(m => (
                            <label key={m}>
                              <input type="checkbox" checked={customMuscles.includes(m)}
                                onChange={e => setCustomMuscles(curr =>
                                  e.target.checked ? [...curr, m] : curr.filter(x => x !== m)
                                )} />
                              {titleCase(m)}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <button type="button" className="btn-primary" disabled={busy || draft.exercises.length >= 40 || !customMetrics.length} onClick={async () => {
                        const ex = {
                          slug: 'personal-' + uuid(),
                          name: query.trim(),
                          mode: deriveMode(customMetrics),
                          metrics: customMetrics,
                          ...(customMuscles.length ? { primary: customMuscles } : {}),
                        }
                        const row = await persist('movement', ex)
                        if (row) {
                          setPersonal(items => [...items, row])
                          add(ex)
                          setCustomMetrics(['reps'])
                          setCustomMuscles([])
                        }
                      }}>Save &amp; add exercise</button>
                    </div>
                  </details>
                )}
              </div>
            )}
          </section>

          {notice && <p className="notice no-print" role="status">{notice}</p>}
          {error && !resetOpen && !deleteRoutineOpen && <p className="error no-print" role="alert">{error}</p>}

          {/* Simultaneous Live Exercise + Set Logger list */}
          {draft.exercises.length > 0 && (
            <div className="custom-exercise-list">
              {draft.exercises.map((ex, index) => {
                const exSaved = logged.filter(r => r.payload.exercise.slug === ex.slug)
                const snap = exerciseHistorySnapshot(ex.slug, previousScheduled, recentCustom)
                return (
                  <SetLogger
                    key={ex.slug}
                    index={index}
                    totalExercises={draft.exercises.length}
                    exercise={ex}
                    session={draft}
                    data={data}
                    saved={exSaved}
                    historySnapshot={snap}
                    lastSession={previous.get(ex.slug + ':' + ex.mode)?.set}
                    lastLogId={lastLog?.id}
                    guideReturn={guideReturn}
                    timerKey={JSON.stringify([owner, draft.sessionId, ex.slug])}
                    fieldsKey={setDraftKey(owner, draft.sessionId, ex.slug)}
                    sessionBusy={busy}
                    onMove={offset => move(index, offset)}
                    onRemoveExercise={() => {
                      if (exSaved.length && !window.confirm('Remove ' + ex.name + ' from this list? Already logged sets stay saved in History.')) return
                      setDraft(d => ({ ...d, exercises: d.exercises.filter((_, j) => j !== index) }))
                    }}
                    onPending={change => setPendingSets(c => c + change)}
                    onLog={row => {
                      setLogged(items => [...items.filter(item => item.id !== row.id), row])
                      setLastLog(row); setNotice('')
                      if (row.syncPending) setQueuedSets(c => (c ?? 0) + 1)
                      rest.start(90, ex.name)
                    }}
                    onEdit={row => {
                      setLastLog(null)
                      setLogged(items => items.map(item => item.id === row.id ? row : item))
                    }}
                    onRemove={id => {
                      setLastLog(null)
                      setLogged(items => items.filter(item => item.id !== id))
                    }}
                    navigation={
                      <>
                        {rest.timer && draft.exercises.find(item => item.name === rest.timer.next)?.slug === ex.slug && <RestBar rest={rest} />}
                        <ExerciseNavigation index={index} exercises={draft.exercises} jump={item => focusLift('custom-lift-' + item.slug)} />
                      </>
                    }
                  />
                )
              })}
            </div>
          )}

          {(logged.length > 0 || pendingSets > 0) && (
            <div className="workout-sync muted small no-print">
              <span role="status">
                {pendingSets ? 'Saving or syncing…' : owner === 'guest' ? 'Saved on this device' : queuedSets ? null : 'Synced to your account'}
              </span>
              {lastLog && <button type="button" className="amber-link" disabled={busy || pendingSets > 0} onClick={undoLastLog}>Undo last log</button>}
            </div>
          )}

          {draft.exercises.length > 0 && (
            <div className="btn-row spaced no-print">
              <button className="btn-primary" disabled={busy || pendingSets > 0 || !logged.length} onClick={finish}>Finish workout</button>
              {logged.length > 0 && (
                <button className="btn-ghost is-destructive" disabled={busy || pendingSets > 0} onClick={() => setResetOpen(true)}>Reset workout</button>
              )}
              {scheduled && logged.length > 0 && (
                <button className="btn-ghost" disabled={busy || pendingSets > 0 || draft.credited} onClick={async () => {
                  setBusy(true)
                  try {
                    await data.saveCustom({ kind: 'credit', id: draft.sessionId, date: chosenDate, payload: { sessionId: draft.sessionId } })
                    setDraft({ ...draft, credited: true })
                  } catch (err) { setError(err.message) } finally { setBusy(false) }
                }}>{draft.credited ? 'Counted toward schedule' : 'Count as scheduled workout'}</button>
              )}
            </div>
          )}
        </>
      )}

      {/* Reset modal */}
      <Modal open={resetOpen} titleId="custom-reset-title" onClose={busy ? undefined : () => setResetOpen(false)}>
        <h2 id="custom-reset-title">Reset this workout?</h2>
        <p className="muted">Clear {logged.length} saved sets for {draft.name || 'Custom workout'} on {displayDate(chosenDate)}.</p>
        <div className="btn-row">
          <button type="button" className="btn-primary is-destructive" disabled={busy} onClick={async () => {
            setBusy(true); setError('')
            try {
              await data.resetCustom(chosenDate, draft.sessionId, logged.length)
              for (const ex of draft.exercises) clearSetFields(setDraftKey(owner, draft.sessionId, ex.slug))
              setLogged([]); setLastLog(null); rest.stop()
              setResetOpen(false); setNotice('Workout reset.')
            } catch (err) { setError(err.message) } finally { setBusy(false) }
          }}>{busy ? 'Resetting…' : 'Reset workout'}</button>
          <button type="button" className="btn-ghost" onClick={() => setResetOpen(false)}>Cancel</button>
        </div>
      </Modal>

      {/* Delete routine modal */}
      <Modal open={deleteRoutineOpen} titleId="delete-routine-title" onClose={busy ? undefined : () => setDeleteRoutineOpen(false)}>
        <h2 id="delete-routine-title">Delete this saved routine?</h2>
        <p className="muted">Logged workouts stay in History.</p>
        <div className="btn-row">
          <button type="button" className="btn-primary is-destructive" disabled={busy} onClick={async () => {
            setBusy(true); setError('')
            try {
              await data.removeCustom({ id: draft.routineId, date: draft.routineDate, kind: 'routine' })
              setRoutines(items => items.filter(row => row.id !== draft.routineId))
              setDraft(d => ({ ...d, routineId: undefined, routineDate: undefined }))
              setDeleteRoutineOpen(false); setNotice('Routine deleted.')
            } catch (err) { setError(err.message) } finally { setBusy(false) }
          }}>Delete routine</button>
          <button type="button" className="btn-ghost" onClick={() => setDeleteRoutineOpen(false)}>Cancel</button>
        </div>
      </Modal>
    </div>
  )
}

function PreviousWorkoutsView({ sessions, rawRows, data, onReload, onRefresh }) {
  const [selectedDate, setSelectedDate] = useState('')
  const [busyId, setBusyId] = useState('')
  const [status, setStatus] = useState('')
  const today = dateKey()
  const start = shiftDate(mondayOf(today), -21)
  const calendarDays = Array.from({ length: 28 }, (_, i) => shiftDate(start, i))
  const byDate = useMemo(() => {
    const map = new Map()
    for (const s of sessions) {
      map.set(s.date, [...(map.get(s.date) ?? []), s])
    }
    return map
  }, [sessions])
  const visible = selectedDate ? sessions.filter(s => s.date === selectedDate) : sessions

  async function deleteSession(session) {
    if (!window.confirm(`Delete "${session.prescription.name}" from ${displayDate(session.date)}?`)) return
    setBusyId(session.id)
    try {
      await data.resetCustom(session.date, session.id, session.sets.length)
      setStatus('Workout deleted.')
      onRefresh()
    } catch (err) { setStatus(err.message) }
    finally { setBusyId('') }
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div className="between">
          <h2>Custom workout calendar (Last 4 weeks)</h2>
          {selectedDate && <button type="button" className="amber-link small" onClick={() => setSelectedDate('')}>Show all dates</button>}
        </div>
        <div className="progress-calendar-grid">
          {DAYS.map(d => <span key={d}>{d}</span>)}
          {calendarDays.map(date => {
            const list = byDate.get(date) ?? []
            const active = selectedDate === date
            return (
              <button key={date} type="button"
                className={list.length ? 'calendar-logged' : ''}
                aria-pressed={active}
                title={list.map(s => s.prescription.name).join(', ') || 'No custom workout'}
                onClick={() => setSelectedDate(active ? '' : date)}>
                <span>{Number(date.slice(8))}</span>
                {list.length > 0 && <small className="calendar-routine-tag">{list[0].prescription.name.slice(0, 8)}</small>}
              </button>
            )
          })}
        </div>
      </section>

      {status && <p className="notice" role="status">{status}</p>}

      {visible.length === 0 ? (
        <section className="card"><p className="muted">No custom workouts logged{selectedDate ? ' on ' + displayDate(selectedDate) : ' in the last 90 days'}.</p></section>
      ) : (
        visible.map(session => (
          <details className="card stack" key={session.date + ':' + session.id}>
            <summary>
              <span><strong>{session.prescription.name}</strong> · {displayDate(session.date)} · {session.sets.length} sets</span>
            </summary>
            <div className="stack" style={{ marginTop: 12 }}>
              {session.prescription.exercises.map(ex => {
                const exSets = session.sets.filter(s => s.exerciseSlug === ex.id)
                return (
                  <div key={ex.id}>
                    <strong>{ex.name}</strong>
                    <ul className="muted small">
                      {exSets.map((s, i) => <li key={s.id}>Set {i + 1}: {setText(s)}</li>)}
                    </ul>
                  </div>
                )
              })}
              <div className="btn-row">
                <button type="button" className="btn-primary sm" onClick={() => onReload(session)}>Load &amp; log again</button>
                <button type="button" className="btn-ghost sm" onClick={() => {
                  const rows = rawRows.filter(r => r.date === session.date && r.payload.sessionId === session.id)
                  const exList = session.prescription.exercises.map(ex => ({ slug: ex.id, name: ex.name }))
                  downloadProgressCsv(sessionForExport(session.prescription.name, session.date, exList, rows), [], session.date, session.date)
                }}>Download CSV</button>
                <button type="button" className="btn-ghost sm is-destructive" disabled={busyId === session.id} onClick={() => deleteSession(session)}>
                  {busyId === session.id ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </div>
          </details>
        ))
      )}
    </div>
  )
}

function BuilderGuide({ exercise, context }) {
  if (exercise.slug.startsWith('personal-')) return null
  return (
    <Link className="amber-link small no-print" data-workout-guide={exercise.slug}
      to={'/exercises/' + encodeURIComponent(exercise.slug)} state={{ ...context, focusExercise: exercise.slug }}
      aria-label={'View guide for ' + exercise.name}>View guide</Link>
  )
}

function SetLogger({
  index, totalExercises, navigation, exercise, session, data, saved, historySnapshot,
  lastSession, onLog, onEdit, onRemove, onPending, onMove, onRemoveExercise,
  timerKey, fieldsKey, sessionBusy, guideReturn, lastLogId,
}) {
  const holdKey = 'gf-exercise-timer-' + timerKey
  const [start, setStart] = useState(() => {
    try { return Number(sessionStorage.getItem(holdKey)) || null } catch { return null }
  })
  const [now, setNow] = useState(Date.now)
  const [values, setValues] = useState(() => readSetFields(fieldsKey))
  const [saving, setSaving] = useState(false)
  const [showSkeleton, setShowSkeleton] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const busy = saving || sessionBusy
  const lock = useRef(false)

  const fields = movementMetrics(exercise)
  const timed = fields.includes('seconds')
  const last = [...saved].sort((a, b) => b.payload.loggedAt - a.payload.loggedAt)[0]?.payload ?? lastSession
  const visible = useVisible()

  useEffect(() => {
    if (start === null || !visible) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [start, visible])

  function changeValues(field, value) {
    const next = { ...values, [field]: value }
    setValues(next)
    writeSetFields(fieldsKey, { ...next, request: readSetFields(fieldsKey).request })
  }

  async function save(measurements, row = null, remove = false) {
    if (lock.current || sessionBusy || (!row && start !== null)) return
    lock.current = true
    setSaving(true); setError(''); onPending(1)
    try {
      if (remove) {
        await data.removeCustom(row)
        onRemove(row.id)
      } else {
        const metrics = Object.fromEntries(fields.map(field => [field, Number(measurements[field])]))
        if (row) {
          onEdit(await data.editCustom({ ...row, payload: { ...row.payload, ...metrics } }))
        } else {
          const signature = JSON.stringify(metrics)
          const draft = readSetFields(fieldsKey)
          const request = draft.request?.signature === signature ? draft.request : { signature, id: uuid(), loggedAt: Date.now() }
          writeSetFields(fieldsKey, { ...draft, request })
          const payload = { sessionId: session.sessionId, sessionName: session.name || 'Custom workout', exercise, loggedAt: request.loggedAt, ...metrics }
          const savedRow = await data.saveCustom({ id: request.id, kind: 'set', payload, date: session.date || dateKey() })
          setValues({})
          clearSetFields(fieldsKey)
          onLog(savedRow)
        }
      }
      setEditing(null); setDeleting(false)
    } catch (err) { setError(err.message) }
    finally { lock.current = false; setSaving(false); onPending(-1) }
  }

  function toggleTimer() {
    if (start === null) {
      const time = Date.now()
      setNow(time); setStart(time)
      try { sessionStorage.setItem(holdKey, String(time)) } catch {}
    } else {
      changeValues('seconds', String(Math.min(86400, Math.max(1, Math.round((Date.now() - start) / 1000)))))
      setStart(null)
      try { sessionStorage.removeItem(holdKey) } catch {}
    }
  }

  const prParts = []
  if (historySnapshot?.pr?.weightKg != null) prParts.push(historySnapshot.pr.weightKg + ' kg')
  if (historySnapshot?.pr?.reps != null) prParts.push(historySnapshot.pr.reps + ' reps')
  if (historySnapshot?.pr?.seconds != null) prParts.push(historySnapshot.pr.seconds + ' s')
  if (historySnapshot?.pr?.distanceKm != null) prParts.push(historySnapshot.pr.distanceKm + ' km')
  const titleId = 'custom-set-title-' + exercise.slug

  return (
    <section className={'card custom-gym-lift' + (timed ? ' custom-timed-lift' : '')} id={'custom-lift-' + exercise.slug} tabIndex={-1}>
      <div className="between">
        <h3>
          {index + 1}. {exercise.slug.startsWith('personal-')
            ? exercise.name
            : <Link to={'/exercises/' + encodeURIComponent(exercise.slug)} state={{ ...guideReturn, focusExercise: exercise.slug }}>{exercise.name}</Link>}
        </h3>
        <div className="btn-row no-print">
          <button type="button" className="btn-ghost sm" aria-pressed={showSkeleton} onClick={() => setShowSkeleton(s => !s)}>
            Muscles
          </button>
          <button type="button" className="btn-ghost sm" disabled={!index} aria-label={'Move ' + exercise.name + ' up'} onClick={() => onMove(-1)}>↑</button>
          <button type="button" className="btn-ghost sm" disabled={index === totalExercises - 1} aria-label={'Move ' + exercise.name + ' down'} onClick={() => onMove(1)}>↓</button>
          <button type="button" className="btn-ghost sm is-destructive" onClick={onRemoveExercise}>Remove</button>
          <BuilderGuide exercise={exercise} context={guideReturn} />
        </div>
      </div>

      {/* Inline Last & PR summary + expandable history */}
      <details className="exercise-pr-details no-print">
        <summary>
          <span>
            {lastSession ? `Last: ${setText(lastSession)}` : 'No previous log'}
            {prParts.length > 0 && ` · PR: ${prParts.join(' / ')}`}
          </span>
        </summary>
        {historySnapshot?.recent?.length > 0 ? (
          <ul className="muted small">
            {historySnapshot.recent.map((e, i) => (
              <li key={e.date + '-' + i}>{displayDate(e.date, 'short')} · {setText(e)}</li>
            ))}
          </ul>
        ) : <p className="muted small">Log a set to start tracking history and PRs for this movement.</p>}
      </details>

      {showSkeleton && (
        <div className="custom-skeleton-panel no-print">
          <ExercisePreview slug={exercise.slug} primary={Array.isArray(exercise.primary) ? exercise.primary : []} equipment={exercise.equipment} />
        </div>
      )}

      <table className="set-table custom-set-records" aria-label={exercise.name + ' sets'}>
        <thead><tr><th scope="col">Set</th><th scope="col">Result</th><th scope="col" className="no-print">Status</th></tr></thead>
        <tbody>
          {[...saved].sort((a, b) => a.payload.loggedAt - b.payload.loggedAt).map((row, i) => (
            <tr key={row.id} className="done-set" data-just-logged={row.id === lastLogId || undefined}>
              <th scope="row">{i + 1}</th>
              <td>{setText(row.payload)}</td>
              <td className="no-print">
                <LoggedLabel />
                <button type="button" className="amber-link small" disabled={busy || start !== null}
                  onClick={() => { setError(''); setEditing({ row, index: i + 1, values: row.payload }) }}>Edit</button>
              </td>
            </tr>
          ))}
          <tr className="active-set no-print"><th scope="row">{saved.length + 1}</th><td>—</td><td>Up next</td></tr>
        </tbody>
      </table>

      <form className="custom-set-form no-print" onSubmit={e => { e.preventDefault(); save(Object.fromEntries(new FormData(e.currentTarget))) }}>
        <CustomSetFields exercise={exercise} values={values} onChange={changeValues} busy={busy} timing={start !== null} />
        {timed && (
          <button type="button" className="btn-ghost" disabled={busy} onClick={toggleTimer}>
            {start === null ? 'Start timer' : <>Stop timer <span aria-hidden="true">· {Math.max(0, Math.floor((now - start) / 1000))} s</span></>}
          </button>
        )}
        <button className="btn-primary" disabled={busy || start !== null}>
          {saving && !editing ? 'Saving…' : 'Complete set'}
        </button>
      </form>

      {last && (
        <button type="button" className="btn-ghost sm no-print" disabled={busy || start !== null} onClick={() => save(last)}>
          Log same set · {setText(last)}
        </button>
      )}
      {!editing && error && <p className="error no-print" role="alert">{error}</p>}
      <div className="no-print">{navigation}</div>

      <Modal open={Boolean(editing)} titleId={titleId} onClose={busy ? undefined : () => { setEditing(null); setDeleting(false) }}>
        <h2 id={titleId}>{deleting ? 'Remove this set?' : exercise.name + ' · Set ' + (editing?.index ?? '')}</h2>
        {editing && (deleting ? (
          <div className="btn-row">
            <button type="button" className="btn-primary is-destructive" disabled={busy} onClick={() => save(null, editing.row, true)}>Remove set</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => setDeleting(false)}>Keep set</button>
          </div>
        ) : (
          <form className="stack" onSubmit={e => { e.preventDefault(); save(editing.values, editing.row) }}>
            <CustomSetFields exercise={exercise} values={editing.values} busy={busy}
              onChange={(field, value) => setEditing(curr => ({ ...curr, values: { ...curr.values, [field]: value } }))} />
            <div className="btn-row">
              <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
              <button type="button" className="btn-ghost is-destructive" disabled={busy} onClick={() => setDeleting(true)}>Remove set</button>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>
        ))}
      </Modal>
    </section>
  )
}

function CustomSetFields({ exercise, values, onChange, busy, timing }) {
  const specs = {
    reps: ['Reps', 1, 10000, '1', 'numeric'],
    weightKg: ['Weight (kg)', 0, 2000, 'any', 'decimal'],
    seconds: ['Time (seconds)', 1, 86400, '1', 'numeric'],
    distanceKm: ['Distance (km)', 0.000001, 1000, 'any', 'decimal'],
  }
  return movementMetrics(exercise).map(field => {
    const [label, min, max, step, inputMode] = specs[field]
    return (
      <label key={field}>
        {label}
        <input name={field} type="number" inputMode={inputMode} min={min} max={max} step={step}
          required disabled={busy || (field === 'seconds' && timing)} value={values[field] ?? ''}
          onChange={e => onChange(field, e.target.value)} />
      </label>
    )
  })
}