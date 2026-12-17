import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useEffect, useState } from 'react'
import { usePageTitle } from '../lib/usePageTitle.js'
import { visitorMode } from '../lib/guestActivity.js'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { useSearchParams } from 'react-router-dom'
import { DAYS, SPLITS } from '../data.js'
import Layout from '../components/Layout.jsx'
import TrainingCarousel from '../components/TrainingCarousel.jsx'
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
  if (hasWorkoutRecords || hasBrowserActivity) return { title: 'Pick up where you left off', label: 'Set up your training', to: '/onboarding', detail: 'Your activity is still saved on this device.' }
  return null
}

function Today({ streak, action, plan, today, history, retryHistory, historyPending, start }) {
  const rest = action.title === 'Rest day'
  const quickLinks = [[customWorkout, rest || !plan ? 'Log a workout' : 'Log a custom workout'],
    ['/nutrition?view=diary', 'Log food'], ['/history', 'Training history']].filter(([to]) => to !== action.to)
  const moreLinks = [['/body-progress', 'Log bodyweight'], ['/exercises', 'Browse exercises'],
    ['/muscles', 'Muscle map'], ['/nutrition?view=plan', 'Meal plan']]
  let upcoming
  if (plan && action.to.startsWith('/history')) {
    for (let i = 1; i <= 14; i++) {
      const date = shiftDate(today, i)
      const next = !plan.makeupSources?.[date] && scheduledWorkout(plan, date)
      if (next) { upcoming = next.name + ' · ' + date; break }
    }
  }
  return <section className="today-dashboard" aria-labelledby="today-title">
    <div className="today-feature">
      <p className="eyebrow">Today</p>
      <PageHeader id="today-title" title={action.title} />
      <p className="muted">{action.detail}</p>
      {upcoming && <p>Up next · {upcoming}</p>}
      <Link to={action.to} className={rest ? 'btn-ghost' : 'btn-primary'}>{action.label} <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
    </div>
    {plan && <section className="today-week" aria-labelledby="today-week-title">
      <div className="between"><h2 id="today-week-title">This week</h2>
        {action.to !== '/plan' && <Link className="nav-link" to="/plan">View plan <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>}
      </div>
      {historyPending ? <Skeleton shape="list" label="Loading weekly activity…" /> : retryHistory
        ? <ViewStatus kind="error" title="Weekly activity couldn’t load" retry={retryHistory} />
        : <TrainingWeek streak={streak} days={currentWeekDays(plan, today)} today={today} history={history} start={start} />}
    </section>}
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

function StartupStatus({ accountReady, activityReady }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(timer)
  }, [])
  const checks = [['Account', accountReady], ['Saved activity', activityReady], ['Preparing Today', false]]
  return <section className="today-startup" aria-label="Opening LiftStreak">
    <strong className="logo" aria-label="LiftStreak">LIFT<span>STREAK</span></strong>
    <ol>{checks.map(([name, done], i) => <li key={name} aria-current={!done && (i === 0 || checks[i-1][1]) ? 'step' : undefined}>
      <span aria-hidden="true">{done ? '✓' : '○'}</span> {name}<span className="count-accessible">{done ? ' complete' : ' pending'}</span>
    </li>)}</ol>
    {!slow ? <><Skeleton label="Loading Today…" shape="card" />
      Checking your saved activity. <Link to="/home" className="amber-link">Open the public homepage</Link>
    </> : <ViewStatus kind={slow ? 'error' : 'loading'}
    title={slow ? 'Today is taking longer than usual' : 'Loading Today…'}
    retry={slow ? () => window.location.reload() : undefined}>
    Checking your saved activity. <Link to="/home" className="amber-link">Open the public homepage</Link>
  </ViewStatus>}</section>
}

export default function Home() {
  const { ready, error, data, profile, favourites } = useAccountData()
  const { user, loading: authLoading, error: authError } = useAuth()
  const [today] = useLocalDate()
  const [snapshot, setSnapshot] = useState(null)
  const [streak, setStreak] = useState(null)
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
  let content
  if (authError) {
    content = <ViewStatus kind="error" title={authError} retry={() => window.location.reload()}>
      You can still open the <Link to="/home" className="amber-link">public homepage</Link>.
    </ViewStatus>
  } else if (error && !ready) {
    content = <Link to="/home" className="amber-link">Open the public homepage</Link>
  } else if (!ready || !current) {
    content = <StartupStatus accountReady={!authLoading} activityReady={ready} />
  } else if (current.failed && !customDraft?.sessionId) {
    content = <ViewStatus kind="error" title="Today couldn’t load" retry={retryToday}>
      Try again to check your saved activity, or open the <Link to="/home" className="amber-link">public homepage</Link>.
    </ViewStatus>
  } else if (action) {
    content = <Today streak={streak} action={action}
      plan={current.plan} today={today} history={week?.records} historyPending={trained && !week} start={profile?.planStartDate}
      retryHistory={week?.error ? () => setWeekAttempt(value => value + 1) : undefined}
      />
  } else {
    content = <Landing />
  }
  return (
    <Layout onStreak={setStreak} pageClass="home-page">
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
  usePageTitle('Home')
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const days = /^[3-6]$/.test(params.get('days')) ? Number(params.get('days')) : 3
  const split = SPLITS[days]
  return <>
      <section className="forge-hero">
        <div className="hero-content">
          <p className="eyebrow hero-eyebrow"><span /> Training for your first 90 days</p>
          <PageHeader title={<>Train<br /><em>your way.</em></>} />
          <p className="hero-description">Follow a plan or track the workouts you already do.</p>
          <div className="home-starts">
            <Link to="/onboarding"><strong>Build my plan <span aria-hidden="true"><Icon name="arrow" size={16} /></span></strong><span>Get a weekly routine around your schedule and equipment.</span></Link>
            <Link to={customWorkout}><strong>Log a workout <span aria-hidden="true"><Icon name="arrow" size={16} /></span></strong><span>Track the exercises, sets and weights you already do.</span></Link>
          </div>
        </div>
        <TrainingCarousel decorative={visitorMode(user) === 'new'} />
      </section>
      <nav className="home-quick-links" aria-label="Nutrition and exercise tools">
        <Link to="/onboarding?setup=nutrition">Build a meal plan <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
        <Link to="/nutrition?view=diary">Log food <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
        <Link to="/muscles">Explore muscles <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
        <Link to="/exercises">Browse exercises <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
      </nav>
      <section className="home-preview" aria-labelledby="preview-title">
        <div className="preview-heading">
          <h2 id="preview-title">Sample training week</h2>
          <div className="preview-switch" style={{ "--selected": days - 3 }} role="group" aria-label="Training days per week">
            {[3, 4, 5, 6].map(count => (
              <button key={count} type="button" aria-pressed={count === days} onClick={() => setParams({ days: String(count) }, { replace: true })}>
                {count} days
              </button>
            ))}
          </div>
        </div>
        <div className="schedule-preview" key={days}>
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
