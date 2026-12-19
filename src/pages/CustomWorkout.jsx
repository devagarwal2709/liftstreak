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
import { fetchExercises } from '../lib/library.js'
import { trackingLabels, setText } from '../lib/exerciseTracking.js'
import { dateKey } from '../lib/storage.js'
import { appendWorkoutExercise, customDraftKey, readCustomDraft } from '../lib/customWorkoutData.js'
import { hasTrainingProfile, scheduledWorkout } from '../lib/workoutPlan.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { useVisible } from '../lib/useMotionAllowed.js'
import { useRestTimer } from '../lib/useRestTimer.js'
import { ExerciseNavigation, RecapHistoryLink, RestBar, WorkoutRecap, workoutVolume } from '../components/WorkoutTools.jsx'
import { beginnerRoutines, previousExerciseResults } from '../lib/routinePresets.js'
import { clearSetFields, readSetFields, setDraftKey, writeSetFields } from '../lib/workoutDrafts.js'

const uuid = () => crypto.randomUUID()
const blank = () => ({ name:'', exercises:[], sessionId:null })
function makeRow(kind,payload) { return { id:uuid(), kind, date:dateKey(), payload } }

export default function CustomWorkout() {
  const { user, loading } = useAuth()
  const { data,profile,favourites,notice } = useAccountData()
  return <Layout back="/workout" backLabel="Scheduled workout" pageClass="custom-workout-page">
    <PageHeader className="page-header" eyebrow="Workout" title="Custom workout" />
    {loading ? <p role="status" className="loading-label">Loading your workout…</p> : <Builder key={user?.id || 'guest'} owner={user?.id || 'guest'} data={data} profile={profile} favourites={favourites} syncNotice={notice}/>}
  </Layout>
}

function Builder({ owner, data, profile, favourites, syncNotice }) {
  const key = customDraftKey(owner)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const guideAdd = location.state?.guideAdd
  const guideHeading = useRef(null)
  const restoredGuide = useRef(null)
  const routineWrite = useRef(false)
  const [guideError, setGuideError] = useState('')
  const [incomingRoutine, setIncomingRoutine] = useState(null)
  const drag = useRef(null)
  const [showRoutines, setShowRoutines] = useState(false)
  const [dragging, setDragging] = useState(null)
  const [draft,setDraft] = useState(() => {
    const saved=readCustomDraft(owner) ?? blank(), date=params.get('date')
    return !saved.sessionId && date && date<=dateKey() && dateKey(new Date(date+'T12:00:00'))===date ? {...saved,date} : saved
  })
  const [routines,setRoutines] = useState([])
  const [personal,setPersonal] = useState([])
  const [scheduled,setScheduled]=useState(false)
  const [recap, setRecap] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [deleteRoutineOpen, setDeleteRoutineOpen] = useState(false)
  const recapRef = useRef(null)
  const [pendingSets, setPendingSets] = useState(0)
  const [queuedSets, setQueuedSets] = useState(null)
  const [retryingSync, setRetryingSync] = useState(false)
  const [lastLog, setLastLog] = useState(null)
  const [loadedSession, setLoadedSession] = useState(null)
  const [retrySets, setRetrySets] = useState(0)
  const chosenDate=draft.date || dateKey()
  const rest = useRestTimer(JSON.stringify([owner, 'custom']), Boolean(draft.sessionId) && chosenDate === dateKey())
  useEffect(() => { if (recap) recapRef.current?.querySelector('.workout-recap')?.focus() }, [recap])
  useEffect(()=>{
    let active=true
    if(hasTrainingProfile(profile)) data.getPlan(profile,favourites).then(plan=>{
      if(active)setScheduled(Boolean(scheduledWorkout(plan, chosenDate)))
    }).catch(()=>{if(active)setScheduled(false)})
    return ()=>{active=false}
  },[data,profile,favourites,chosenDate])
  const [logged,setLogged] = useState([])
  const [recent, setRecent] = useState([])
  const [previousSets, setPreviousSets] = useState([])
  const hasExercises = draft.exercises.length > 0
  const previous = useMemo(() => previousExerciseResults(previousSets, recent), [previousSets, recent])
  useEffect(() => {
    let active=true
    if (draft.sessionId) {
      const today=chosenDate
      data.listCustom('set',today,today).then(rows=>{
        if(active) {
          setLogged(rows.filter(row => row.payload.sessionId === draft.sessionId))
          setLoadedSession(draft.sessionId)
        }
      }).catch(err=>{if(active)setError(err.message)})
    } else setLogged([])
    return ()=>{active=false}
  },[data,draft.sessionId,chosenDate,retrySets])
  useEffect(() => {
    if (!hasExercises) return
    let active = true
    const from = shiftDate(chosenDate, -84), to = shiftDate(chosenDate, -1)
    Promise.allSettled([data.sessionRange(from, to), data.listCustom('set', from, to)]).then(([scheduled, custom]) => {
      if (!active) return
      setPreviousSets(scheduled.value ?? [])
      setRecent(custom.value ?? [])
    })
    return () => { active = false }
  }, [data, chosenDate, hasExercises])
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
  const consumedPrefill = useRef(null)
  useEffect(() => {
    const item = location.state?.prefill
    if (!item || consumedPrefill.current === location.key) return
    consumedPrefill.current = location.key
    try {
      const exercises = appendWorkoutExercise(draft.exercises, item)
      setDraft({ ...draft, exercises })
    } catch (err) { setError(err.message) }
    navigate(location.pathname + location.search, { replace: true, state: { focusExercise: item.slug } })
  }, [location, navigate, draft])
  const [matches,setMatches] = useState([])
  const [searchError,setSearchError] = useState('')
  const [mode,setMode] = useState('reps')
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  const [searched,setSearched] = useState(false)
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(draft)) } catch {}
  }, [draft, key])
  useEffect(() => {
    const routine = location.state?.repeatWorkout
    if (!routine) return
    setIncomingRoutine(routine)
    navigate(location.pathname + location.search, { replace: true })
  }, [location, navigate])
  useEffect(() => {
    if (guideAdd) guideHeading.current?.focus()
  }, [guideAdd])
  useEffect(() => {
    if (!guideAdd && location.state?.focusExercise && restoredGuide.current !== location.key) {
      const slug = location.state.focusExercise
      const guide = document.querySelector('[data-workout-guide="' + CSS.escape(slug) + '"]')
      const row = document.getElementById('custom-lift-' + slug)
      const target = guide ?? row
      if (target) {
        restoredGuide.current = location.key
        target.focus()
      }
    }
  }, [guideAdd, location.key, location.state, matches, loadedSession])
  useEffect(() => {
    let active = true
    Promise.all([data.listCustom('routine'),data.listCustom('movement')]).then(([saved, moves]) => {
      if (active) { setRoutines(saved); setPersonal(moves) }
    }).catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  },[data])
  useEffect(() => {
    let active = true
    setMatches([]); setSearchError(''); setSearched(false)
    if (!query.trim()) return
    const timer = setTimeout(() => fetchExercises({q:query.trim(),limit:18}).then(result => {
      if (active) { setMatches(result.items); setSearched(true) }
    }).catch(() => { if (active) setSearchError('Library search needs a connection. You can still use saved exercises.') }),180)
    return () => { active = false; clearTimeout(timer) }
  },[query])
  async function persist(kind,payload) {
    setBusy(true); setError('')
    try { return await data.saveCustom(makeRow(kind,payload)) }
    catch (err) { setError(err.message); return null }
    finally { setBusy(false) }
  }
  function closeGuideChoice(focusExercise) {
    setGuideError('')
    navigate(location.pathname + location.search, { replace: true, state: focusExercise ? { focusExercise } : null })
  }

  async function applyGuideChoice(destination, routine) {
    if (routineWrite.current || busy || pendingSets > 0) return
    const exercise = guideAdd.exercise
    if (destination === 'draft' && draft.sessionId ||
        destination === 'current' && (!draft.sessionId || loadedSession !== draft.sessionId) ||
        destination === 'one-off' && draft.sessionId) return
    setGuideError('')
    routineWrite.current = true
    try {
      if (destination === 'saved') {
        setBusy(true)
        const saved = await data.addRoutineExercise(routine, exercise)
        setRoutines(items => items.map(item => item.id === saved.id ? saved : item))
        setNotice(exercise.name + ' is in ' + saved.payload.name + '.')
      } else if (destination === 'one-off') {
        const previousDraft = draft.exercises.length || draft.name ? draft : undefined
        setDraft({ name: 'Custom workout', date: dateKey(), exercises: [exercise], sessionId: uuid(),
          startedAt: Date.now(), previousDraft })
        setNotice(exercise.name + ' added to this one-off workout.')
      } else {
        const exercises = appendWorkoutExercise(draft.exercises, exercise)
        setDraft({ ...draft, exercises })
        setNotice(exercise.name + (exercises === draft.exercises ? ' is already in this workout.'
          : destination === 'draft' ? ' added to your routine draft.' : ' added to this workout.'))
      }
      closeGuideChoice(destination === 'saved' ? undefined : exercise.slug)
    } catch (err) { setGuideError(err.message) }
    finally {
      routineWrite.current = false
      setBusy(false)
    }
  }

  const exerciseChoice = guideAdd && <GuideExerciseChoice key={guideAdd.kind + guideAdd.exercise.slug}
    choice={guideAdd} active={Boolean(draft.sessionId)} editingRoutine={draft.routineId}
    routines={routines.filter(row => row.id !== draft.previousDraft?.routineId && (draft.sessionId || row.id !== draft.routineId))}
    busy={busy || pendingSets > 0 || Boolean(draft.sessionId && loadedSession !== draft.sessionId)}
    error={guideError} headingRef={guideHeading} apply={applyGuideChoice} cancel={closeGuideChoice} />
  const guideReturn = { from: '/workout', workoutReturn: location.pathname + location.search }
  function add(ex) {
    const exercise = {slug:ex.slug,name:ex.name,mode:ex.mode,...(ex.primary?.length ? {primary:ex.primary} : {})}
    setDraft(d => ({...d,exercises:[...d.exercises,exercise]}))
    setQuery(''); setNotice(ex.name + ' added.')
  }
  function cancelMove() {
    if (drag.current) drag.current.row.style.translate = ''
    drag.current = null
    setDragging(null)
  }
  function move(index,offset) {
    if (offset === 0 || index + offset < 0 || index + offset >= draft.exercises.length) return
    const exercises=[...draft.exercises]
    const [ex]=exercises.splice(index,1)
    exercises.splice(index+offset,0,ex)
    setDraft({...draft,exercises})
    requestAnimationFrame(() => document.querySelectorAll('[data-routine-index]')[index+offset]?.focus())
    setNotice(ex.name + ' moved to position ' + (index + offset + 1) + '.')
  }
  function loadRoutine(routine, row, date = chosenDate) {
    if (draft.exercises.length && !window.confirm('Replace the exercise list in this draft? Saved workouts stay in History.')) return
    setDraft({ name: routine.name, exercises: routine.exercises, date,
      ...(row ? { routineId: row.id, routineDate: row.date } : {}), sessionId: null })
    setIncomingRoutine(null)
    setShowRoutines(false)
    setNotice(routine.name + ' loaded. Review the exercises before you start.')
    document.getElementById('routine-builder-title')?.focus()
  }
  const personalMatches = personal.map(row=>row.payload).filter(ex=>ex.name.toLowerCase().includes(query.trim().toLowerCase()))
  if (recap) return <div ref={recapRef}><WorkoutRecap {...recap} id="custom-workout-recap" celebrate>
    <div className="btn-row">
      <Link className="btn-primary" to="/">Done</Link>
      <RecapHistoryLink date={recap.date} id={recap.id} />
      <button className="btn-ghost" type="button" onClick={() => setRecap(null)}>{draft.exercises.length || draft.name ? 'Continue previous draft' : 'Start another workout'}</button>
    </div>
  </WorkoutRecap></div>

  function finish() {
    const movements = draft.exercises.filter(ex => logged.some(row => row.payload.exercise.slug === ex.slug))
    const records = movements.flatMap(ex => {
      const earlier = recent.filter(row => row.payload.exercise.slug === ex.slug).map(row => row.payload)
      const current = logged.filter(row => row.payload.exercise.slug === ex.slug).map(row => row.payload)
      const metric = { weight: 'weightKg', reps: 'reps', time: 'seconds', distance: 'distanceKm' }[ex.mode]
      const previous = earlier.map(set => set[metric]).filter(Number.isFinite)
      return previous.length && Math.max(...current.map(set => set[metric])) > Math.max(...previous) ? [ex.name + ' · Best in the last 12 weeks'] : []
    })
    const first = movements[0]
    const last = first && logged.filter(row => row.payload.exercise.slug === first.slug).sort((a, b) => b.payload.loggedAt - a.payload.loggedAt)[0]
    rest.stop()
    setRecap({ name: draft.name, date: chosenDate, id: draft.sessionId, completed: logged.length, exercises: movements.length,
      duration: chosenDate === dateKey() && draft.startedAt ? (Date.now() - draft.startedAt) / 1000 : undefined,
      volume: workoutVolume(logged.map(row => row.payload)),
      records, next: last && 'Start with ' + setText(last.payload) + ' on ' + first.name + ' if it felt manageable.' })
    for (const ex of draft.exercises) clearSetFields(setDraftKey(owner, draft.sessionId, ex.slug))
    setLastLog(null)
    setDraft(draft.previousDraft ?? blank())
  }

  function jumpToExercise(slug) {
    document.getElementById('custom-lift-' + slug)?.focus()
  }

  async function undoLastLog() {
    if (!lastLog || busy || pendingSets) return
    setBusy(true)
    setError('')
    try {
      await data.removeCustom(lastLog)
      setLogged(items => items.filter(item => item.id !== lastLog.id))
      setLastLog(null)
      setNotice('Last set log undone.')
      rest.stop()
    } catch (err) {
      setError(lastLog.syncPending && err instanceof TypeError ? 'Connect to sync the queued set before undoing it.' : err.message)
    } finally { setBusy(false) }
  }

  if (draft.sessionId) return <>
    <header className="custom-session-heading">
      <h2>{draft.name || 'Custom workout'}</h2>
      <p className="muted">{draft.exercises.length} {draft.exercises.length === 1 ? 'exercise' : 'exercises'}{loadedSession === draft.sessionId && ' · ' + logged.length + (logged.length === 1 ? ' set' : ' sets') + ' logged'}</p>
      <p className="muted small">Log each set to save it. Unsubmitted entries and the open session stay in this tab, including after a refresh.</p>
    </header>
    {exerciseChoice}
    {loadedSession !== draft.sessionId ? <p className={error ? 'error' : 'notice'} role={error ? 'alert' : 'status'}>
      {error || 'Checking saved sets…'} {error && <button type="button" className="amber-link" onClick={() => {
        setError(''); setRetrySets(value => value + 1)
      }}>Try again</button>}
    </p> : <>
    {incomingRoutine && <p className="notice">Finish this workout or return to its exercise list before loading {incomingRoutine.name}.</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    <div className="gym-actions btn-row">
      <button className="btn-ghost" type="button" onClick={() => {
        const last = logged.at(-1)?.payload.exercise.slug
        const index = draft.exercises.findIndex(ex => ex.slug === last)
        jumpToExercise(draft.exercises[(index + 1) % draft.exercises.length]?.slug)
      }}>Next exercise</button>
    </div>
    <div className="session-layout custom-session-layout">
    <aside className="session-index" aria-label="Custom exercise queue">
      <h2>Your session</h2>
      <label className="session-mobile-exercise">Jump to exercise
        <select value="" onChange={event => jumpToExercise(event.target.value)}>
          <option value="" disabled>Choose an exercise</option>
          {draft.exercises.map(ex => <option key={ex.slug} value={ex.slug}>{ex.name} · {logged.filter(row => row.payload.exercise.slug === ex.slug).length} logged</option>)}
        </select>
      </label>

    </aside>
    <div className="custom-exercise-list">
    {draft.exercises.map((ex, index) => <SetLogger key={ex.slug} exercise={ex} session={draft} data={data}
      navigation={<>{rest.timer && draft.exercises.find(item => item.name === rest.timer.next)?.slug === ex.slug && <RestBar rest={rest} />}<ExerciseNavigation index={index} exercises={draft.exercises} jump={exercise => jumpToExercise(exercise.slug)} /></>}
      guideReturn={guideReturn}
      timerKey={JSON.stringify([owner, draft.sessionId, ex.slug])}
      fieldsKey={setDraftKey(owner, draft.sessionId, ex.slug)}
      saved={logged.filter(row => row.payload.exercise.slug === ex.slug)}
      lastSession={previous.get(ex.slug + ':' + ex.mode)?.set} lastLogId={lastLog?.id}
      sessionBusy={busy}
      onPending={change => setPendingSets(count => count + change)}
      onLog={row => {
        setLogged(items => [...items.filter(item => item.id !== row.id), row])
        setLastLog(row)
        setNotice('')
        if (row.syncPending) setQueuedSets(count => (count ?? 0) + 1)
        rest.start(90, ex.name)
      }}
      onEdit={row => {
        setLastLog(null)
        setLogged(items => items.map(item => item.id === row.id ? row : item))
      }}
      onRemove={id => {
        setLastLog(null)
        setLogged(items => items.filter(item => item.id !== id))
      }} />)}
    </div>
    </div>
    {(logged.length > 0 || pendingSets > 0) && <div className="workout-sync muted small">
      <span role="status">
      {pendingSets || retryingSync ? 'Saving or syncing…' : owner === 'guest' ? 'Saved on this device' :
        queuedSets ? 'Saved on this device · Sync pending' : data.pendingCustomSets && queuedSets === null ? 'Checking sync status…' : 'Synced to your account'}
      </span>
      {lastLog && <button type="button" className="amber-link" disabled={busy || pendingSets > 0 || retryingSync}
        onClick={undoLastLog}>Undo last log</button>}
      {queuedSets > 0 && data.sync && <button className="amber-link" disabled={retryingSync} onClick={async () => {
        setRetryingSync(true)
        setError('')
        try {
          await data.sync()
          setQueuedSets(await data.pendingCustomSets(chosenDate, draft.sessionId))
        } catch (err) { setError(err.message) }
        finally { setRetryingSync(false) }
      }}>Try sync again</button>}
    </div>}
    {logged.length > 0 && <details className="session-options"><summary>Session options</summary>
    <div className="btn-row">
    <button className="btn-ghost is-destructive" disabled={busy || pendingSets > 0} onClick={() => { setError(''); setResetOpen(true) }}>Reset this workout</button>
    {scheduled && <button className="btn-ghost" disabled={busy || pendingSets > 0 || draft.credited} onClick={async()=>{
      setBusy(true)
      try {
        await data.saveCustom({kind:'credit',id:draft.sessionId,date:chosenDate,payload:{sessionId:draft.sessionId}})
        setDraft({...draft,credited:true})
      } catch(err){setError(err.message)} finally{setBusy(false)}
    }}>{draft.credited?'Counted toward your schedule':'Count as scheduled workout for '+chosenDate}</button>}
    </div></details>}
    {!resetOpen && error && <p className="error" role="alert">{error}</p>}
    <p className="muted">Finish keeps {logged.length} logged {logged.length === 1 ? 'set' : 'sets'} in History. Unlogged exercises are left out.</p>
    <div className="btn-row spaced"><button className="btn-primary" disabled={busy || pendingSets > 0 || !logged.length} onClick={finish}>Finish workout</button>
    <Link className="btn-ghost" to="/history">View History</Link></div>
    {!logged.length && <button className="btn-ghost" disabled={pendingSets > 0} onClick={() => {
      rest.stop()
      setLastLog(null)
      setDraft(draft.previousDraft ?? { ...draft, sessionId: null })
    }}>{draft.previousDraft ? 'Return to previous draft' : 'Back to exercise list'}</button>}
    <Modal open={resetOpen} titleId="custom-reset-title" descriptionId="custom-reset-copy" onClose={busy ? undefined : () => setResetOpen(false)}>
      <h2 id="custom-reset-title">Reset this workout?</h2>
      <p id="custom-reset-copy" className="muted">Clear {logged.length} saved {logged.length === 1 ? 'set' : 'sets'} for {draft.name} on {chosenDate}. You can use the same exercise list again.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="btn-row">
        <button type="button" className="btn-primary is-destructive" disabled={busy} onClick={async () => {
          setBusy(true); setError('')
          try {
            await data.resetCustom(chosenDate, draft.sessionId, logged.length)
            for (const ex of draft.exercises) clearSetFields(setDraftKey(owner, draft.sessionId, ex.slug))
            setLogged([])
            setLastLog(null)
            rest.stop()
            setDraft(draft.previousDraft ?? { ...draft, sessionId: null, credited: false })
            setResetOpen(false)
            setNotice('Workout reset. Your exercise list is ready to use again.')
          } catch (err) { setError(err.message) } finally { setBusy(false) }
        }}>{busy ? 'Resetting…' : 'Reset workout'}</button>
        <button type="button" data-initial-focus className="btn-ghost" disabled={busy} onClick={() => setResetOpen(false)}>Cancel</button>
      </div>
    </Modal>
    {rest.timer && !draft?.exercises?.some(item => item.name === rest.timer.next) && <RestBar rest={rest} />}
    </>}
  </>
  return <div className="stack">
    {exerciseChoice}
    {incomingRoutine && <section className="card stack"><h2>Repeat {incomingRoutine.name}</h2>
      <p className="muted small">Start a new workout today with the exercises you logged last time.</p>
      <div className="btn-row">
        <button type="button" className="btn-primary" onClick={() => loadRoutine(incomingRoutine, null, dateKey())}>Use this workout</button>
        <button type="button" className="btn-ghost" onClick={() => setIncomingRoutine(null)}>Cancel</button>
      </div>
    </section>}
    <div className="btn-row">
      <button className="btn-primary" onClick={() => { setShowRoutines(false); document.getElementById('workout-search')?.focus() }}>{draft.exercises.length ? 'Continue building' : 'Start empty'}</button>
      <button className="btn-ghost" aria-expanded={showRoutines} aria-controls="routines" onClick={() => setShowRoutines(!showRoutines)}>Use a routine</button>
    </div>
    <section id="routines" hidden={!showRoutines} className="routine-library" aria-label="Workout routines">
      {routines.length > 0 && <section className="card stack saved-routines"><h2>Saved routines</h2>{routines.map(row => <div className="routine-choice" key={row.id}>
        <RoutinePreview routine={row.payload} />
        <div className="btn-row">
          <button type="button" className="btn-ghost sm" disabled={busy} onClick={() => loadRoutine(row.payload)}>Use routine</button>
          <button type="button" className="btn-ghost sm" disabled={busy} onClick={() => loadRoutine(row.payload, row)}>Edit routine</button>
          <button type="button" className="btn-ghost sm" disabled={busy} aria-label={'Duplicate ' + row.payload.name} onClick={async () => {
            const copy = await persist('routine', { ...row.payload, name: row.payload.name.slice(0, 93) + ' (copy)' })
            if (copy) {
              setRoutines(items => [...items, copy])
              setNotice('Saved ' + copy.payload.name + '.')
            }
          }}>Duplicate</button>
        </div>
      </div>)}</section>}
      <details className="card routine-templates"><summary>Beginner templates</summary>
        {beginnerRoutines.map(routine => <div className="routine-choice" key={routine.name}>
          <RoutinePreview routine={routine} />
          <button type="button" className="btn-ghost sm" onClick={() => loadRoutine(routine)}>Use template</button>
        </div>)}
      </details>
      <Link className="amber-link" to="/history">Start from a past workout <Icon name="arrow" size={16} /></Link>
    </section>
    <section className="card stack" aria-labelledby="routine-builder-title"><h2 id="routine-builder-title" tabIndex={-1}>{draft.routineId ? 'Edit your routine' : 'Build a workout'}</h2>
    <label>{draft.routineId ? 'Routine name' : 'Workout name (optional)'}<input className="search-input" maxLength={100} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
    <label>Workout date<input type="date" required max={dateKey()} value={chosenDate} onChange={e=>{if(e.target.value && e.target.value<=dateKey())setDraft({...draft,date:e.target.value})}}/></label>
    <label>Find an exercise<input id="workout-search" className="search-input" type="search" maxLength={100} placeholder="Try forearm plank or bench press" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {query.trim() && <div className="stack">
      {searchError && <p role="status">{searchError}</p>}
      {[...personalMatches,...matches].map(ex => <div className="between builder-search-result" key={ex.slug}>
        <button type="button" className="btn-ghost" disabled={draft.exercises.length>=40 || draft.exercises.some(x=>x.slug===ex.slug)}
          onClick={()=>add(ex)}>{ex.name} · {trackingLabels[ex.mode]}</button>
        <BuilderGuide exercise={ex} context={guideReturn} />
      </div>)}
      {(searched || searchError) && ![...personalMatches,...matches].some(ex=>ex.name.toLowerCase()===query.trim().toLowerCase()) && <details><summary>Add “{query.trim()}” as a personal exercise</summary>
        <label>How do you track it?<select value={mode} onChange={e=>setMode(e.target.value)}>{Object.entries(trackingLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <button className="btn-ghost" disabled={busy || draft.exercises.length>=40} onClick={async()=>{
          const ex={slug:'personal-'+uuid(),name:query.trim(),mode}
          const row=await persist('movement',ex)
          if(row){setPersonal(items=>[...items,row]);add(ex)}
        }}>Save personal exercise</button></details>}
    </div>}</section>
    {draft.exercises.length>0 && <section className="card stack"><h2>Exercise order</h2>
      {draft.exercises.map((ex,i)=><div key={ex.slug} onKeyDown={e=>{if(e.key==='Escape') cancelMove()}} tabIndex={-1} data-routine-index={i} className={'routine-row' + (dragging === i ? ' dragging' : '')}>
        <div className="routine-row-title">
          <span className="routine-grip" aria-hidden="true" onPointerDown={e => {
            if (e.button || drag.current) return
            const row = e.currentTarget.closest('[data-routine-index]')
            drag.current = { row, start:e.clientY, id:e.pointerId }
            setDragging(i)
            row.focus({ preventScroll:true })
            e.currentTarget.setPointerCapture(e.pointerId)
          }} onPointerMove={e => {
            const d = drag.current
            if (d?.id === e.pointerId) d.row.style.translate = '0 ' + (e.clientY-d.start) + 'px'
          }} onPointerUp={e => {
            if (drag.current?.id !== e.pointerId) return
            const target = document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-routine-index]')
            cancelMove()
            if (target) move(i, Number(target.dataset.routineIndex)-i)
          }} onLostPointerCapture={cancelMove} onPointerCancel={cancelMove}>⠿</span>
          <strong>{i+1}. {ex.name}</strong>
          <BuilderGuide exercise={ex} context={guideReturn} />
        </div>
        {previous.has(ex.slug + ':' + ex.mode) && <p className="muted small">Last session · {setText(previous.get(ex.slug + ':' + ex.mode).set)}</p>}
        <select aria-label={'Tracking for '+ex.name} value={ex.mode} onChange={e=>setDraft({...draft,exercises:draft.exercises.map((x,j)=>j===i?{...x,mode:e.target.value}:x)})}>
          {Object.entries(trackingLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
        <div className="btn-row"><button className="btn-ghost sm" disabled={!i} aria-label={'Move '+ex.name+' up'} onClick={()=>move(i,-1)}>↑</button>
        <button className="btn-ghost sm" disabled={i===draft.exercises.length-1} aria-label={'Move '+ex.name+' down'} onClick={()=>move(i,1)}>↓</button>
        <button className="btn-ghost sm" onClick={()=>setDraft({...draft,exercises:draft.exercises.filter((_,j)=>j!==i)})}>Remove</button></div></div>)}
      <div className="btn-row"><button className="btn-primary" disabled={busy} onClick={()=>setDraft({...draft,date:chosenDate,name:draft.name.trim()||'Custom workout',sessionId:uuid(),startedAt:Date.now()})}>Start logging</button>
      {draft.routineId && <button className="btn-ghost" disabled={busy || !draft.name.trim()} onClick={async()=>{
        setBusy(true)
        try {const row=await data.editCustom({id:draft.routineId,date:draft.routineDate,kind:'routine',payload:{name:draft.name.trim(),exercises:draft.exercises}})
          setRoutines(items=>items.map(x=>x.id===row.id?row:x));setNotice('Routine changes saved.')
        }catch(err){setError(err.message)}finally{setBusy(false)}
      }}>Save changes</button>}
      {draft.routineId && <button className="btn-ghost is-destructive" disabled={busy} onClick={() => { setError(''); setDeleteRoutineOpen(true) }}>Delete routine</button>}
      <button className="btn-ghost" disabled={busy || !draft.name.trim()} onClick={async()=>{
        const row=await persist('routine',{name:draft.name.trim(),exercises:draft.exercises})
        if(row){setRoutines(items=>[...items,row]);setNotice('Routine saved for next time.')}
      }}>{draft.routineId?'Save as new routine':'Save named routine'}</button></div></section>}
    {notice && <p className="notice" role="status">{notice}</p>}{error && !deleteRoutineOpen && <p className="error" role="alert">{error}</p>}
    <Modal open={deleteRoutineOpen} titleId="delete-routine-title" descriptionId="delete-routine-copy"
      onClose={busy ? undefined : () => setDeleteRoutineOpen(false)}>
      <h2 id="delete-routine-title">Delete this saved routine?</h2>
      <p className="muted" id="delete-routine-copy">Remove this routine from your list. Logged workouts stay in History.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="btn-row">
        <button type="button" className="btn-primary is-destructive" disabled={busy} onClick={async () => {
          setBusy(true); setError('')
          try {
            await data.removeCustom({ id: draft.routineId, date: draft.routineDate, kind: 'routine' })
            setRoutines(items => items.filter(row => row.id !== draft.routineId))
            setDraft(blank())
            setDeleteRoutineOpen(false)
            setNotice('Routine deleted.')
          } catch (err) { setError(err.message) } finally { setBusy(false) }
        }}>{busy ? 'Deleting…' : 'Delete routine'}</button>
        <button type="button" className="btn-ghost" data-initial-focus disabled={busy} onClick={() => setDeleteRoutineOpen(false)}>Cancel</button>
      </div>
    </Modal>
  </div>
}

function RoutinePreview({ routine }) {
  const count = routine.exercises.length
  return <div className="routine-preview">
    <strong>{routine.name}</strong>
    <p className="muted small">{routine.equipment && routine.equipment + ' · '}{count} {count === 1 ? 'exercise' : 'exercises'}</p>
    <details>
      <summary>Preview exercises</summary>
      <ol>{routine.exercises.map(ex => <li key={ex.slug}>{ex.name} · {trackingLabels[ex.mode]}</li>)}</ol>
      <p className="muted small">Roughly {count * 4}–{count * 7} min if you spend 4–7 min per exercise including rest.</p>
    </details>
  </div>
}

function BuilderGuide({ exercise, context }) {
  if (exercise.slug.startsWith('personal-')) return null
  return <Link className="amber-link small" data-workout-guide={exercise.slug}
    to={'/exercises/' + encodeURIComponent(exercise.slug)} state={{ ...context, focusExercise: exercise.slug }}
    aria-label={'View guide for ' + exercise.name}>View guide</Link>
}

function GuideExerciseChoice({ choice, active, editingRoutine, routines, busy, error, headingRef, apply, cancel }) {
  const [routineId, setRoutineId] = useState('')
  const routine = routines.find(row => row.id === routineId)
  const usingRoutine = choice.kind === 'routine'
  return <section className="card stack guide-workout-choice" aria-labelledby="guide-workout-heading">
    <h2 id="guide-workout-heading" ref={headingRef} tabIndex={-1}>{choice.exercise.name}</h2>
    <p className="muted">{usingRoutine ? 'Choose a routine for this exercise.'
      : active ? 'A custom workout is already open. You can add this exercise without changing your logged sets.'
        : 'Start with this exercise. Your unfinished draft stays in this tab and returns after you finish the new workout.'}</p>
    {usingRoutine && routines.length > 0 && <>
      <label>Saved routine<select disabled={busy} value={routine ? routineId : ''} onChange={event => setRoutineId(event.target.value)}>
        <option value="">Choose a saved routine</option>
        {routines.map(row => <option key={row.id} value={row.id}>{row.payload.name}</option>)}
      </select></label>
      <button type="button" className="btn-primary" disabled={busy || !routine} onClick={() => apply('saved', routine)}>Add to selected routine</button>
    </>}
    {usingRoutine && active && !routines.length && <p>Finish your open workout before creating a routine draft.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="btn-row">
      {(!usingRoutine || !active) && <button type="button" className={usingRoutine && routines.length ? 'btn-ghost' : 'btn-primary'}
        disabled={busy} onClick={() => apply(usingRoutine ? 'draft' : active ? 'current' : 'one-off')}>
        {usingRoutine ? editingRoutine ? 'Add to this routine draft' : 'Add to routine draft'
          : active ? 'Add to current workout' : 'Start one-off workout'}
      </button>}
      <button type="button" className="btn-ghost" disabled={busy} onClick={() => cancel()}>Cancel</button>
    </div>
  </section>
}

function SetLogger({ navigation, exercise, session, data, saved, lastSession, onLog, onEdit, onRemove, onPending, timerKey, fieldsKey, sessionBusy, guideReturn, lastLogId }) {
  const holdKey = 'gf-exercise-timer-' + timerKey
  const [start, setStart] = useState(() => {
    try { return Number(sessionStorage.getItem(holdKey)) || null } catch { return null }
  })
  const [now,setNow]=useState(Date.now)
  const [values, setValues] = useState(() => readSetFields(fieldsKey))
  const [saving,setSaving]=useState(false)
  const busy = saving || sessionBusy
  const lock = useRef(false)
  const [error,setError]=useState('')
  const timed=['time','distance'].includes(exercise.mode)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const last = [...saved].sort((a, b) => b.payload.loggedAt - a.payload.loggedAt)[0]?.payload ?? lastSession
  const visible = useVisible()
  useEffect(()=>{
    if(start===null || !visible) return
    setNow(Date.now())
    const timer=setInterval(()=>setNow(Date.now()),250)
    return ()=>clearInterval(timer)
  },[start,visible])
  function changeValues(field, value) {
    const next = { ...values, [field]: value }
    setValues(next)
    writeSetFields(fieldsKey, { ...next, request: readSetFields(fieldsKey).request })
  }
  async function save(measurements, row = null, remove = false) {
    if (lock.current || sessionBusy || (!row && start !== null)) return
    lock.current = true
    setSaving(true);setError('');onPending(1)
    try {
      if (remove) {
        await data.removeCustom(row)
        onRemove(row.id)
      } else {
        const fields = exercise.mode === 'weight' ? ['reps', 'weightKg'] : exercise.mode === 'distance'
          ? ['seconds', 'distanceKm'] : [timed ? 'seconds' : 'reps']
        const metrics = Object.fromEntries(fields.map(field => [field, Number(measurements[field])]))
        if (row) onEdit(await data.editCustom({ ...row, payload: { ...row.payload, ...metrics } }))
        else {
          const signature = JSON.stringify(metrics)
          const draft = readSetFields(fieldsKey)
          const request = draft.request?.signature === signature ? draft.request : { signature, id: uuid(), loggedAt: Date.now() }
          writeSetFields(fieldsKey, { ...draft, request })
          const payload = { sessionId: session.sessionId, sessionName: session.name, exercise, loggedAt: request.loggedAt, ...metrics }
          const saved = await data.saveCustom({ id: request.id, kind: 'set', payload, date: session.date || dateKey() })
          setValues({})
          clearSetFields(fieldsKey)
          onLog(saved)
        }
      }
      setEditing(null)
      setDeleting(false)
    }
    catch(err){setError(err.message)}
    finally{lock.current=false;setSaving(false);onPending(-1)}
  }
  function toggleTimer() {
    if (start === null) {
      const time = Date.now()
      setNow(time)
      setStart(time)
      try { sessionStorage.setItem(holdKey, String(time)) } catch {}
    } else {
      changeValues('seconds', String(Math.min(86400, Math.max(1, Math.round((Date.now() - start) / 1000)))))
      setStart(null)
      try { sessionStorage.removeItem(holdKey) } catch {}
    }
  }
  const titleId = 'custom-set-title-' + exercise.slug
  function closeEditor() {
    setEditing(null)
    setDeleting(false)
    setError('')
  }
  return <section className={'card spaced custom-gym-lift' + (timed ? ' custom-timed-lift' : '')} id={'custom-lift-' + exercise.slug} tabIndex={-1}>
    <div className="between"><h3>{exercise.slug.startsWith('personal-') ? exercise.name :
      <Link to={'/exercises/' + encodeURIComponent(exercise.slug)} state={{ ...guideReturn, focusExercise: exercise.slug }}>{exercise.name}</Link>}</h3><BuilderGuide exercise={exercise} context={guideReturn} /></div>
    <p className="muted small custom-tracking">{exercise.mode === 'time' ? 'Timed hold' : trackingLabels[exercise.mode]} · Set {saved.length + 1}</p>
    {lastSession && <p className="muted small">Last session · {setText(lastSession)}</p>}
    <div className="logger-entry"><ExercisePreview slug={exercise.slug} primary={Array.isArray(exercise.primary) ? exercise.primary : []} equipment={exercise.equipment} />
      <div className="custom-entry-fields">
        <table className="set-table custom-set-records" aria-label={exercise.name + ' sets'}>
          <thead><tr><th scope="col">Set</th><th scope="col">Result</th><th scope="col">Status</th></tr></thead>
          <tbody>{[...saved].sort((a,b) => a.payload.loggedAt - b.payload.loggedAt).map((row,i) =>
            <tr key={row.id} className="done-set" data-just-logged={row.id === lastLogId || undefined}>
              <th scope="row">{i + 1}</th><td>{setText(row.payload)}</td>
              <td><LoggedLabel />
                <button type="button" className="amber-link small" aria-label={`Edit ${exercise.name}, set ${i + 1}`}
                  disabled={busy || start !== null} onClick={() => { setError(''); setEditing({ row, index: i + 1, values: row.payload }) }}>Edit</button>
              </td>
            </tr>)}
            <tr className="active-set"><th scope="row">{saved.length + 1}</th><td>—</td><td>Up next</td></tr>
          </tbody>
        </table>
        <form className="custom-set-form" onSubmit={e => {
          e.preventDefault()
          save(Object.fromEntries(new FormData(e.currentTarget)))
        }}>
          <CustomSetFields mode={exercise.mode} values={values} onChange={changeValues} busy={busy} timing={start !== null} />
          {timed && <button type="button" className="btn-ghost" disabled={busy} onClick={toggleTimer}>
            {start === null ? 'Start timer' : <>Stop timer <span aria-hidden="true">· {Math.max(0, Math.floor((now - start) / 1000))} s</span></>}
          </button>}
          <button className="btn-ghost" disabled={busy || start!==null}>{saving && !editing ? 'Saving…' :
            exercise.mode === 'time' ? 'Log hold' : exercise.mode === 'distance' ? 'Log distance' : 'Complete set'}</button>
        </form>
      </div>
    </div>
    {last && <button type="button" className="btn-ghost" disabled={busy || start !== null}
      onClick={() => save(last)}>Repeat last set · {setText(last)}</button>}
    <p className="count-accessible" role="status">{saved.length} {saved.length === 1 ? 'set' : 'sets'} saved for {exercise.name}</p>
    {navigation}
    {!editing && error && <p className="error" role="alert">{error}</p>}
    <Modal open={Boolean(editing)} titleId={titleId} onClose={busy ? undefined : closeEditor}>
      <h2 id={titleId}>{deleting ? 'Remove this set?' : exercise.name + ' · Set ' + (editing?.index ?? '')}</h2>
      {editing && (deleting ? <>
        <p className="muted">Remove this entry from {session.name} on {editing.row.date}.</p>
        <div className="btn-row">
          <button type="button" className="btn-primary is-destructive" disabled={busy} onClick={() => save(null, editing.row, true)}>Remove set</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => setDeleting(false)}>Keep set</button>
        </div>
      </> : <form className="stack" onSubmit={event => { event.preventDefault(); save(editing.values, editing.row) }}>
        <CustomSetFields mode={exercise.mode} values={editing.values} busy={busy}
          onChange={(field, value) => setEditing(current => ({ ...current, values: { ...current.values, [field]: value } }))} />
        <div className="btn-row">
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          <button type="button" className="btn-ghost is-destructive" disabled={busy} onClick={() => setDeleting(true)}>Remove set</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={closeEditor}>Cancel</button>
        </div>
      </form>)}
      {editing && error && <p className="error" role="alert">{error}</p>}
    </Modal>
  </section>
}

function CustomSetFields({ mode, values, onChange, busy, timing }) {
  const fields = {
    reps: ['Reps', 1, 10000, '1', 'numeric'],
    weightKg: ['Weight (kg)', 0, 2000, 'any', 'decimal'],
    seconds: [mode === 'time' ? 'Hold time (seconds)' : 'Time (seconds)', 1, 86400, '1', 'numeric'],
    distanceKm: ['Distance (km)', 0.000001, 1000, 'any', 'decimal'],
  }
  const required = { reps: ['reps'], weight: ['reps', 'weightKg'], time: ['seconds'], distance: ['seconds', 'distanceKm'] }
  return required[mode].map(field => {
    const [label, min, max, step, inputMode] = fields[field]
    return <label key={field}>{label}<input name={field} type="number" inputMode={inputMode} min={min} max={max} step={step}
      required disabled={busy || (field === 'seconds' && timing)} value={values[field] ?? ''}
      onChange={event => onChange(field, event.target.value)} /></label>
  })
}
