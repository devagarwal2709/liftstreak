import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useMotionAllowed } from '../lib/useMotionAllowed.js'
import { useEffect, useState, useRef } from 'react'
import { usePageTitle } from '../lib/usePageTitle.js'
import { visitorMode } from '../lib/guestActivity.js'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { useSearchParams } from 'react-router-dom'
import { DAYS, SPLITS } from '../data.js'
import Layout from '../components/Layout.jsx'
import PlateStack from '../components/PlateStack.jsx'
import TrainingNotice from '../components/TrainingNotice.jsx'
import TrainingWeek from '../components/TrainingWeek.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import { useAccountData } from '../lib/accountData.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { dayIndex, hasTrainingProfile, scheduledSessionStatus, scheduledWorkout, workoutComplete } from '../lib/workoutPlan.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { mondayOf } from '../lib/behaviour.js'
import { currentWeekDays } from '../lib/makeup.js'
import { readCustomDraft } from '../lib/customWorkoutData.js'
import { getBrowserImport } from '../lib/storage.js'
import { useLocalDate } from '../lib/useLocalDate.js'

const customWorkout = '/workout?mode=custom'

function todayAction({ session, plan, today, customDraft, hasWorkoutRecords, hasBrowserActivity, credited }) {
  const workout = plan?.makeupSources?.[today] && !session?.saved ? null : session?.prescription
  if (customDraft?.sessionId) return {
    title: customDraft.name || 'Custom workout', label: 'Resume ' + (customDraft.name || 'custom workout'), to: customWorkout, detail: 'Your custom session is in progress.',
  }
  const logged = workout?.exercises.filter(exercise => !exercise.timed)
    .reduce((count, exercise) => count + session.entries[exercise.id].sets.filter(set => set.done).length, 0) ?? 0
  const status = scheduledSessionStatus({ ...session, completed: workout && workoutComplete(workout,
    (id, set) => session.entries[id]?.sets[set - 1]?.done),
    started: Boolean(session?.startedAt || workout?.exercises.some(exercise => session.entries[exercise.id].sets.some(set => set.done))) })
  if (credited) {
    const recap = new URLSearchParams({ date: today })
    recap.set('session', credited.customSessionId)
    return { title: 'Workout logged', label: 'View workout log',
      to: '/history?' + recap, detail: 'Your sets are saved in History.' }
  }
  if (status === 'Completed' || status === 'Finished early') return { title: workout?.name ?? 'Workout logged',
    label: 'View workout log', to: '/history?date=' + today,
    detail: status === 'Finished early' ? 'Finished early. Your logged sets are in History.' : 'Workout complete.' }
  if (status === 'Skipped') return { title: 'Workout skipped', label: 'View weekly plan', to: '/plan', detail: 'Check your schedule for the next session.' }
  if (workout) {
    return { title: workout.name, label: (status === 'In progress' ? 'Resume ' : 'Start ') + workout.name, to: '/workout',
      detail: logged ? `${logged} ${logged === 1 ? 'set' : 'sets'} logged so far.` : `${workout.exercises.length} exercises${plan?.minutes ? ` · About ${plan.minutes} min` : ''}` }
  }
  if (plan) {
    for (let offset = 1; offset <= 14; offset++) {
      const date = shiftDate(today, offset)
      const next = plan.makeupSources?.[date] ? null : scheduledWorkout(plan, date)
      if (next) return { title: 'Rest day', label: 'Preview ' + next.name, to: '/plan',
        detail: offset === 1 ? `Tomorrow · ${next.name}` : `Up next · ${DAYS[dayIndex(date)]}, ${next.name}` }
    }
    return { title: 'No workout scheduled', label: 'View weekly plan', to: '/plan', detail: 'Open your plan to see your training schedule.' }
  }
  if (hasWorkoutRecords || hasBrowserActivity) return { title: 'Pick up where you left off', label: 'Set up your training', to: '/onboarding', detail: 'Your previous activity is saved.' }
  return null
}

// Scope pointer work to the illuminated panel. Read geometry before writing transforms.
function useSceneMotion() {
  const ref = useRef(null)
  const allowed = useMotionAllowed()
  useEffect(() => {
    const panel = ref.current
    if (!allowed || !panel || !matchMedia('(any-hover: hover)').matches) return
    const lamp = panel.querySelector('.scene-light')
    const plates = panel.querySelectorAll('.iron')
    let frame, magnet
    function reset() {
      cancelAnimationFrame(frame)
      lamp.style.transform = ''
      plates.forEach(plate => plate.style.removeProperty('transform'))
      magnet?.style.removeProperty('translate')
    }
    function move({clientX, clientY, target, pointerType}) {
      if (pointerType !== 'mouse') return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = panel.getBoundingClientRect()
        const button = target.closest('a.btn-primary,a.btn-ghost')
        const rect = button && button.getBoundingClientRect()
        const x = clientX - box.left - box.width/2
        const y = clientY - box.top - box.height/2
        lamp.style.transform = 'translateX('+(x*.48-y*.18)+'px)'
        plates.forEach((plate, index) => {
          const angle = -53 + x/box.width * (12 + index*4)
          plate.style.transform = 'rotateZ(15deg) rotateX('+(-y/box.height*16)+'deg) rotateY('+angle+'deg)'
        })
        if (magnet !== button) magnet?.style.removeProperty('translate')
        magnet = button || null
        if (rect) button.style.translate = (clientX-rect.left-rect.width/2)*.08+'px '+(clientY-rect.top-rect.height/2)*.16+'px'
      })
    }
    panel.addEventListener('pointermove', move)
    panel.addEventListener('pointerleave', reset)
    panel.addEventListener('pointercancel', reset)
    return () => {
      reset()
      panel.removeEventListener('pointermove', move)
      panel.removeEventListener('pointerleave', reset)
      panel.removeEventListener('pointercancel', reset)
    }
  }, [allowed])
  return ref
}

function Today({ action, plan, today, history, retryHistory, historyPending, start }) {
  const scene = useSceneMotion()
  const [streak, setStreak] = useState(null)
  const { profile } = useAccountData()
  const rest = action.title === 'Rest day'
  const quickLinks = [[customWorkout, rest || !plan ? 'Log a workout' : 'Log a custom workout'],
    ['/nutrition?view=diary', 'Log food'], plan ? ['/history', 'Training history'] : ['/exercises', 'Browse exercises']].filter(([to]) => to !== action.to)
  const moreLinks = [['/body-progress', 'Log bodyweight'], plan ? ['/exercises', 'Browse exercises'] : ['/history', 'Training history'],
    ['/muscles', 'Muscle map'], profile?.nutritionMode === 'estimate' ? ['/nutrition?view=plan', 'Meal plan'] : ['/onboarding?setup=nutrition', 'Set up nutrition']]
  let upcoming
  if (plan && action.to.startsWith('/history')) {
    for (let i = 1; i <= 14; i++) {
      const date = shiftDate(today, i)
      const next = !plan.makeupSources?.[date] && scheduledWorkout(plan, date)
      if (next) { upcoming = next.name + ' · ' + date; break }
    }
  }
  return <section className="today-dashboard" aria-labelledby="today-title">
    <div className="today-feature" ref={scene}><span className="scene-light" aria-hidden="true"/>
      <p className="eyebrow">Today · {new Date(today + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
      <PageHeader id="today-title" title={action.title} />
      <p className="muted">{action.detail}</p>
      {upcoming && <p>Up next · {upcoming}</p>}
      <Link to={action.to} className="btn-primary">{action.label} <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
    </div>
    {plan && <section className="today-week" aria-labelledby="today-week-title">
      <div className="between"><h2 id="today-week-title">This week</h2>
        {action.to !== '/plan' && <Link className="nav-link" to="/plan">View plan <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>}
      </div>
      {historyPending ? <Skeleton shape="list" label="Loading weekly activity…" /> : retryHistory
        ? <ViewStatus kind="error" title="Weekly activity couldn’t load" retry={retryHistory} />
        : <TrainingWeek streak={streak} days={currentWeekDays(plan, today)} today={today} history={history} start={start} />}
    </section>}
    <TrainingNotice onStreak={setStreak} />
    <nav className="today-links" aria-label="Quick actions">
      <h2>Quick actions</h2>
      {quickLinks.map(([to, label]) => <Link key={to} to={to}>{label} <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>)}
      {moreLinks.length > 0 && <details className="today-more">
        <summary>More actions</summary>
        <div>{moreLinks.map(([to, label]) => <Link key={to} to={to}>{label} <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>)}</div>
      </details>}
    </nav>
  </section>
}

function StartupStatus() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(timer)
  }, [])
  return <section className="today-startup" aria-label="Opening LiftStreak">
    {slow ? <ViewStatus kind="error" title="Today is taking longer than usual" retry={() => window.location.reload()}>
      <Link to="/home" className="amber-link">Open the public homepage</Link>
    </ViewStatus> : <>
      <p className="loading-label" role="status">Loading Today…</p>
      <div className="ui-skeleton" data-shape="card" aria-hidden="true"><i /><i /></div>
    </>}
  </section>
}

export default function Home() {
  const { ready, error, data, profile, favourites } = useAccountData()
  const { user, loading: authLoading, error: authError } = useAuth()
  const [today] = useLocalDate()
  const [snapshot, setSnapshot] = useState(null)
  const [weekly, setWeekly] = useState(null)
  const [weekAttempt, setWeekAttempt] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const customDraft = readCustomDraft(user?.id ?? 'guest')
  const trained = hasTrainingProfile(profile)
  useEffect(() => {
    if (!ready || authError) return
    let active = true
    async function loadToday() {
      if (trained) {
        const session = await data.loadWorkout(today, profile, favourites)
        const plan = session?.plan
        return { session, plan }
      }
      if (user) {
        const records = await data.listCustom('set', shiftDate(today, -28), today)
        return { hasWorkoutRecords: Boolean(records?.length) }
      }
      const browser = getBrowserImport()
      return { hasBrowserActivity: Boolean(browser), hasWorkoutRecords: Boolean(
        browser?.sessions.some(session => session.sets.some(set => set.done)) || browser?.custom.some(row => row.kind === 'set')) }
    }
    function publish(values) {
      if (active) setSnapshot({ date: today, data, attempt, ...values })
    }
    loadToday().then(async result => {
      publish(result)
      if (active && result.session?.saved && !result.plan) {
        const plan = await data.getPlan(profile, favourites).catch(() => null)
        if (plan) publish({ ...result, plan })
      }
    }).catch(() => publish({ failed: true }))
    return () => { active = false }
  }, [ready, authError, attempt, trained, data, profile, favourites, today, user])
  useEffect(() => {
    if (!ready || authError || !trained) return
    let active = true
    const publish = values => {
      if (active) setWeekly({ today, data, weekAttempt, ...values })
    }
    const timer = setTimeout(() => publish({ error: true }), 8000)
    data.history(mondayOf(today), today).then(records => publish({ records }))
      .catch(() => publish({ error: true })).finally(() => clearTimeout(timer))
    return () => { active = false; clearTimeout(timer) }
  }, [ready, authError, trained, today, data, weekAttempt])
  const week = weekly?.today === today && weekly?.data === data && weekly.weekAttempt === weekAttempt ? weekly : null
  const credited = week?.records?.find(row => row.date === today && row.customSessionId)
  const current = snapshot?.date === today && snapshot?.data === data && snapshot?.attempt === attempt ? snapshot : null
  const action = current && (todayAction({ ...current, today, customDraft, credited }) || ((user || visitorMode(null) === 'returning') && !trained
      ? { title: 'Make a start', label: 'Set up your training', to: '/onboarding', detail: 'Build a routine, log a workout you already do, or set up nutrition on its own.' }
      : null))
  const retryToday = () => setAttempt(value => value + 1)
  let showingLanding = false
  let content
  if (authError) {
    content = <ViewStatus kind="error" title={authError} retry={() => window.location.reload()}>
      You can still open the <Link to="/home" className="amber-link">public homepage</Link>.
    </ViewStatus>
  } else if (error && !ready) {
    content = <Link to="/home" className="amber-link">Open the public homepage</Link>
  } else if (authLoading || !ready || !current) {
    content = <StartupStatus />
  } else if (current.failed && !customDraft?.sessionId) {
    content = <ViewStatus kind="error" title="Today couldn’t load" retry={retryToday}>
      Try again to check your saved activity, or open the <Link to="/home" className="amber-link">public homepage</Link>.
    </ViewStatus>
  } else if (action) {
    content = <Today key={user?.id ?? 'guest'} action={action}
      plan={current.plan} today={today} history={week?.records} historyPending={trained && !week} start={profile?.planStartDate}
      retryHistory={week?.error ? () => setWeekAttempt(value => value + 1) : undefined}
      />
  } else {
    showingLanding = true
    content = <><Landing /><TrainingNotice /></>
  }
  return (
    <Layout showingLanding={showingLanding} pageClass="home-page">
      {(authError || !ready || !current || (current.failed && !customDraft?.sessionId)) &&
        <h1 className="count-accessible">Today</h1>}
      {content}
    </Layout>
  )
}

export function PublicHome() {
  return <Layout pageClass="home-page"><Landing /></Layout>
}

function Landing() {
  const { user, loading } = useAuth()
  usePageTitle('Home')
  const scene = useSceneMotion()
  const [changed, setChanged] = useState(false)
  const [params, setParams] = useSearchParams()
  const days = /^[3-6]$/.test(params.get('days')) ? Number(params.get('days')) : 3
  const split = SPLITS[days]
  return <>
      <section className="forge-hero" ref={scene}>
        <span className="scene-light" aria-hidden="true"/>
        <div className="hero-content">
          <p className="eyebrow hero-eyebrow"><span /> Your first 90 days</p>
          <PageHeader title={<><span>Build a plan.</span><br /><em>Or just lift.</em></>} />
          <p className="hero-description">Choose your training days or record the workout you already do.</p>
          <div className="home-starts">
            <Link className="btn-primary" to="/onboarding">Build my plan <Icon name="arrow" size={16} /></Link>
            <Link className="btn-ghost" to={customWorkout}>Log a workout</Link>
          </div>
          {!loading && !user && <p className="small muted guest-save-note">Try it as a guest. Workouts and meals stay in this browser. <Link className="amber-link" to="/register">Create an account</Link> to sync across devices.</p>}
        </div>
        <div className="plate-scene"><PlateStack /></div>
      </section>
      <nav className="home-quick-links" aria-label="Nutrition and exercise tools">
        <Link to="/onboarding?setup=nutrition">Build a meal plan <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
        <Link to="/nutrition?view=diary">Log food <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
        <Link to="/muscles">Explore muscles <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
        <Link to="/exercises">Browse exercises <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
      </nav>
      <section className="home-preview" aria-labelledby="preview-title">
        <div className="training-story" aria-hidden="true">
          <span>Plan.</span><span>Lift.</span><span>Repeat.</span>
        </div>
        <div className="preview-heading">
          <h2 id="preview-title">Sample training week</h2>
          <div className="preview-switch" style={{ "--selected": days - 3 }} role="group" aria-label="Training days per week">
            {[3, 4, 5, 6].map(count => (
              <button key={count} type="button" aria-pressed={count === days} onClick={() => {
                if (count === days) return
                setChanged(true)
                setParams({ days: String(count) }, { replace: true })
              }}>
                {count} days
              </button>
            ))}
          </div>
        </div>
        <div className="schedule-preview" data-changed={changed || undefined} key={days}>
          <h3>{split.name}</h3>
          <ol className="sample-week">
            {split.schedule.map((session, index) => (
              <li key={DAYS[index]} className={session === 'Rest' ? 'rest' : 'training'}>
                <span>{DAYS[index]}</span><strong>{session}</strong>
              </li>
            ))}
          </ol>
        </div>
        <Link className="btn-ghost" to={'/onboarding?days=' + days}>Use this week</Link>
        <p className="count-accessible" role="status">{days} days per week. {split.name}.</p>
      </section>
  </>
}
