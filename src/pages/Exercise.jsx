import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { useEffect, useRef, useState } from 'react'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { useLocation, useParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import ExerciseFrames from '../components/ExerciseFrames.jsx'
import ExerciseStages from '../components/ExerciseStages.jsx'
import Video from '../components/Video.jsx'
import Modal from '../components/Modal.jsx'
import MuscleMap from '../components/MuscleMap.jsx'
import { exerciseAnatomy, regions } from '../data/exerciseAnatomy.js'
import { EXERCISES, WORKOUT } from '../data.js'
import { fetchExercise, titleCase } from '../lib/library.js'
import { librarySlug } from '../data/workoutExercises.js'
import { useAccountData } from '../lib/accountData.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { usePageTitle } from '../lib/usePageTitle.js'
import { appendWorkoutExercise, customDraftKey, readCustomDraft } from '../lib/customWorkoutData.js'
import { trackingLabels, trackingMode } from '../lib/exerciseTracking.js'
import { plannedExercises } from '../lib/workoutPlan.js'
import { planGuides } from '../data/planGuides.js'
import { VIDEOS } from '../data/videos.js'
import { returnDestination } from '../lib/routes.js'

const LEVEL_TAG = { beginner: 'amber', intermediate: 'blue', expert: 'muted' }

export default function Exercise() {
  const { slug } = useParams()
  const { state } = useLocation()
  const actualSlug = librarySlug(slug)
  const anatomy = Object.hasOwn(exerciseAnatomy, actualSlug) && exerciseAnatomy[actualSlug]
  const { ready, favourites, saveFavourite } = useAccountData()
  const { user, loading } = useAuth()
  const curated = EXERCISES[slug] ?? (slug === librarySlug('squat') ? EXERCISES.squat : null)
  const meta = WORKOUT.find(e => e.id === slug)
  const isCurated = !!(curated && meta)
  const [ex, setEx] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [addition, setAddition] = useState(null)
  const [choosing, setChoosing] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const saveLock = useRef(false)
  const [retry, setRetry] = useState(0)
  const [forms, setForms] = useState(null)

  useEffect(() => {
    if (!anatomy || forms) return
    const controller = new AbortController()
    fetch('/exercise-demos/guides.json', { signal: controller.signal })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(data => { if (!controller.signal.aborted) setForms(data) })
      .catch(() => { if (!controller.signal.aborted) setForms({}) })
    return () => controller.abort()
  }, [anatomy, forms])

  // Library exercises come from the API. The hand-written guides need no request.
  useEffect(() => {
    if (isCurated) return
    let cancelled = false
    setEx(null)
    setError('')
    fetchExercise(slug)
      .then(d => { if (!cancelled) setEx(d) })
      .catch(e => { if (!cancelled) setError(e.status === 404 ? 'notfound' : e.message) })
    return () => { cancelled = true }
  }, [slug, isCurated, retry])

  const isFav = favourites?.includes(librarySlug(slug)) ?? false
  const toggleFav = async () => {
    if (!ready || saveLock.current) return
    saveLock.current = true
    setSaveError(''); setSaveNotice('')
    setSaving(true)
    try {
      await saveFavourite(slug, !isFav)
      setSaveNotice(view.name + (isFav ? ' removed from favourites.' : ' saved to favourites.'))
    } catch (err) {
      setSaveError(err.message)
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }

  // Build one "view" object, from either the hand-written guide or the API
  let view = null
  if (isCurated) {
    const catalogued = plannedExercises.get(actualSlug)
    view = { curated: true, name: meta.name, eyebrow: curated.eyebrow, tags: curated.tags, primary: curated.primary, secondary: curated.secondary,
      equipment: catalogued?.equipment, mode: catalogued ? trackingMode({ ...catalogued, slug: actualSlug }) : slug === 'warmup' ? 'time' : 'weight' }
  } else if (ex?.slug === slug) {
    view = {
      name: ex.name,
      eyebrow: [titleCase(ex.category), titleCase(ex.mechanic)].filter(Boolean).join(' · '),
      tags: [[LEVEL_TAG[ex.level] || 'muted', ex.level], ['green', titleCase(ex.equipment)], ...(ex.force ? [['muted', ex.force]] : [])],
      primary: ex.primary.map(titleCase),
      secondary: ex.secondary.map(titleCase),
      plain: ex.instructions,
      images: ex.images,
      similar: ex.similar,
      alternatives: ex.alternatives,
      equipment: ex.equipment,
      mode: ex.mode ?? trackingMode({ ...ex, slug: actualSlug }),
    }
  }
  usePageTitle(view?.name || (error === 'notfound' ? 'Exercise not found' : 'Exercise guide'))
  useEffect(() => {
    if (view?.name || error === 'notfound') {
      document.querySelector('meta[name="description"]').content = view?.name
        ? 'Learn how to perform ' + view.name + ' and see which muscles it works.' : 'Browse the exercise library to find another movement.'
    }
  }, [view?.name, error])
  const workoutReturn = returnDestination(state?.workoutReturn, '')
  const workout = /^\/workout(?:\?|$)/.test(workoutReturn) ? workoutReturn : ''
  const customWorkout = new URLSearchParams(workout.split('?')[1]).get('mode') === 'custom'
  const fromWorkout = workout || state?.from === '/workout' || state?.fromWorkout
  const library = '/exercises' + (typeof state?.librarySearch === 'string' && state.librarySearch.startsWith('?') ? state.librarySearch : '')
  const explorer = state?.explorerSearch ? '/muscles?' + state.explorerSearch : '/muscles?muscle=' + encodeURIComponent(state?.explorerMuscle)
  const back = fromWorkout ? [workout || '/workout', customWorkout ? 'Custom workout' : 'Workout'] : state?.explorerMuscle ? [explorer, 'Muscle explorer'] : [library, 'Library']
  const backState = fromWorkout ? { focusExercise: state?.focusExercise }
    : state?.libraryKey ? { restoreLibrary: state.libraryKey } : undefined

  if (!view) {
    return (
      <Layout back={error === 'notfound' ? null : back[0]} backLabel={back[1]} backState={backState} pageClass="exercise-guide-page">
        <div className="page-header">
          <PageHeader title={error === 'notfound' ? 'Exercise not found' : 'Exercise guide'} />
        </div>
        {error === 'notfound' ? <ViewStatus title="This exercise isn’t in the library">
          <Link to="/exercises" className="btn-primary">Browse the library <Icon name="arrow" size={16} /></Link>
        </ViewStatus> : error ? <ViewStatus kind="error" title="Couldn’t load this guide" retry={() => { setError(''); setRetry(n => n + 1) }}>{error}</ViewStatus> :
          <ViewStatus kind="loading" title="Loading exercise guide…" />}
      </Layout>
    )
  }

  const videoSlug = VIDEOS[slug] ? slug : actualSlug
  const form = anatomy && forms?.[actualSlug]
  const publisherGuide = form?.source?.[1] || planGuides[actualSlug]
  const hasMedia = anatomy || publisherGuide || VIDEOS[videoSlug] || view.images?.length > 0
  const alternatives = view.alternatives ?? []
  const options = form?.alternative ? [form.alternative, ...alternatives.filter(item => item.slug !== form.alternative.slug)] : alternatives
  const similar = view.similar?.filter(item => !options.some(alt => alt.slug === item.slug)) ?? []
  const steps = form?.stages ?? view.plain?.map(text => ['', text])
  const selected = { slug: actualSlug, name: view.name, mode: view.mode,
    primary: ex?.primary ?? plannedExercises.get(actualSlug)?.primary }
  const mapKey = anatomy ? regions[anatomy[0][0]]?.[2] : view.primary[0]?.toLowerCase()
  const owner = user?.id ?? 'guest'
  const activeCustom = !loading && readCustomDraft(owner)?.sessionId
  function addToSession() {
    try {
      const draft = readCustomDraft(owner)
      if (!draft?.sessionId) return
      const exercises = appendWorkoutExercise(draft.exercises, selected)
      if (exercises === draft.exercises) return setAddition({ message: view.name + ' is already in this workout.' })
      const key = customDraftKey(owner)
      const updated = JSON.stringify({ ...draft, exercises })
      sessionStorage.setItem(key, updated)
      setAddition({ message: view.name + ' added to this workout.', undo: () => {
        if (sessionStorage.getItem(key) === updated) sessionStorage.setItem(key, JSON.stringify(draft))
        setAddition(null)
      } })
    } catch (err) { setAddition({ message: err.message }) }
  }

  return (
    <Layout back={back[0]} backLabel={back[1]} backState={backState} pageClass="exercise-guide-page">
      <header className="page-header guide-heading">
        {view.eyebrow && <p className="eyebrow">{view.eyebrow}</p>}
        <div className="guide-heading-row">
          <PageHeader title={view.name} />
          <button type="button" className={'fav-btn' + (isFav ? ' on' : '')} disabled={!ready || saving} aria-pressed={isFav}
            aria-label={'Favourite ' + view.name} onClick={toggleFav}>
            <span aria-hidden="true">{isFav ? '★' : '☆'}</span> Favourite
          </button>
        </div>
        <div className="tag-row">{view.tags.map(([c, t]) => <span key={t} className={'tag ' + c}>{t}</span>)}</div>
        <p className="count-accessible" role="status">{saveNotice}</p>
        {saveError && <p className="error" role="alert">{saveError}</p>}
      </header>
      <div className="guide-layout">
        <section className="guide-media" aria-label="Demonstration and workout actions">
          {hasMedia && <>
            <h2 id="guide-media-title">Demonstration</h2>
            <Video key={videoSlug} slug={videoSlug} />
            {publisherGuide && !VIDEOS[videoSlug] && <a className="btn-ghost" href={publisherGuide} target="_blank" rel="noreferrer">View the publisher’s movement guide ↗</a>}
            {form && <details className="card"><summary>Step-by-step form cues</summary><ExerciseStages key={actualSlug} form={form} /></details>}
            {anatomy && !planGuides[actualSlug] && !form && <p className="muted" role="status">{forms ? 'The illustrated guide couldn’t load. See the written instructions below.' : <span className="loading-label">Loading illustrated stages…</span>}</p>}
            {!form && view.images?.length > 0 && <ExerciseFrames key={slug} images={view.images} name={view.name} />}
          </>}
          <div className="btn-row spaced">
            {ready && (activeCustom
              ? <button type="button" className="btn-primary" onClick={addToSession} disabled={Boolean(addition?.undo)}>Add to workout</button>
              : <Link className="btn-primary" to="/workout?mode=custom" state={{ prefill: selected }}>Add to workout</Link>)}
            {addition && <div role="status" className="notice">{addition.message}
              {addition.undo && <button type="button" className="btn-ghost" onClick={addition.undo}>Undo</button>}
              <Link className="amber-link" to="/workout?mode=custom">Open workout</Link>
            </div>}
            <button type="button" className="btn-ghost" onClick={() => setChoosing(true)}>More workout options</button>
          </div>
          <nav className="btn-row guide-nav" aria-label="Guide sections">
            <a href="#technique">Technique</a>
            <a href={anatomy ? '#targets' : '#facts'}>Muscles</a>
            {!!(options.length || similar.length) && <a href="#related">Related</a>}
          </nav>
        </section>
        <aside id="facts" className="card guide-facts" aria-labelledby="guide-facts-title">
          <h2 id="guide-facts-title">At a glance</h2>
          <dl>
            <div><dt>Equipment</dt><dd>{view.equipment ? titleCase(view.equipment) : 'Not listed'}</dd></div>
            <div><dt>How it’s logged</dt><dd>{trackingLabels[view.mode]}</dd></div>
            {!anatomy && <>
              <div><dt>Primary muscles</dt><dd>{view.primary.join(', ') || 'None listed'}</dd></div>
              {view.secondary.length > 0 && <div><dt>Secondary muscles</dt><dd>{view.secondary.join(', ')}</dd></div>}
            </>}
          </dl>
          {!anatomy && ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'lats', 'traps', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'calves'].includes(mapKey) &&
            <Link className="amber-link" to={'/muscles?muscle=' + mapKey}>Open on the muscle map</Link>}
          {view.primary.length > 0 && <Link className="amber-link" to={'/exercises?muscle=' + encodeURIComponent(view.primary[0].toLowerCase())}>Browse exercises for {view.primary[0].toLowerCase()} <Icon name="arrow" size={16} /></Link>}
        </aside>
        {anatomy && <MuscleMap key={actualSlug} mapping={anatomy} />}
        <section id="technique" className="guide-instructions" aria-labelledby="guide-technique-title">
          <h2 id="guide-technique-title">How to do it</h2>
          {steps?.length ? <ol className="guide-steps">
            {steps.map(([label, text], index) => <li key={index} className="card step-item">
              <span className="step-n" aria-hidden="true">{index + 1}</span><p>{label && <strong>{label}. </strong>}{text}</p>
            </li>)}
          </ol> : <div className="card">
            <p className="muted">Step-by-step instructions aren’t listed here.</p>
            {view.curated && <Link to={`/exercises/${encodeURIComponent(actualSlug)}`} state={{ ...state, fromWorkout }} className="amber-link">Open the library guide <Icon name="arrow" size={16} /></Link>}
          </div>}
          {form && <details className="card">
            <summary>Common mistake</summary>
            <p>{form.mistake}</p>
          </details>}
        </section>
        {(options.length > 0 || similar.length > 0) && <div id="related" className="guide-related">
          <Related title="Exercise alternatives" items={options} state={state} />
          <Related title="Similar exercises" items={similar} state={state} />
        </div>}
      </div>
      <Modal open={choosing} titleId="add-exercise-title" descriptionId="add-exercise-copy" onClose={() => setChoosing(false)}>
        <h2 id="add-exercise-title">Add {view.name}</h2>
        <p className="muted" id="add-exercise-copy">Choose where to use this exercise.</p>
        <div className="stack">
          {[['routine', 'Add to a routine'], ['one-off', activeCustom ? 'Add to current custom workout' : 'Start a one-off workout']].map(([kind, label]) =>
            <Link key={kind} className={kind === 'routine' ? 'btn-primary' : 'btn-ghost'} to={customWorkout ? workout : '/workout?mode=custom'}
              state={{ guideAdd: { kind, exercise: selected } }}>{label}</Link>)}
          <button type="button" className="btn-ghost" onClick={() => setChoosing(false)}>Cancel</button>
        </div>
      </Modal>
    </Layout>
  )
}

function Related({ title, items, state }) {
  if (!items.length) return null
  return <section>
    <h2>{title}</h2>
    <ul>{items.map(item => <li key={item.slug}>
      <Link to={`/exercises/${encodeURIComponent(item.slug)}`} state={state} className="card row-link">
        <div className="grow">
          <p className="row-name">{item.name}</p>
          {item.equipment && <p className="muted small">{titleCase(item.equipment)}</p>}
          {item.reason && <p className="muted small">{item.reason}</p>}
        </div><span className="muted" aria-hidden="true"><Icon name="arrow" size={16} /></span>
      </Link>
    </li>)}</ul>
  </section>
}
