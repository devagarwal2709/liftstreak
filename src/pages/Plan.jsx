import { Icon } from '../ui/Icon.jsx'
import { useEffect, useState } from 'react'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { EmptyState, PageHeader } from '../ui/Layout.jsx'
import Layout from '../components/Layout.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import { DAYS } from '../data.js'
import { currentWeekDays } from '../lib/makeup.js'
import TrainingReview from '../components/TrainingReview.jsx'
import TrainingWeek from '../components/TrainingWeek.jsx'
import { mondayOf } from '../lib/behaviour.js'
import { planWeek, nutritionStatus } from '../lib/nutrition.js'
import { useAccountData } from '../lib/accountData.jsx'
import { dayIndex, equipmentLabel, hasTrainingProfile, scheduledSessionStatus } from '../lib/workoutPlan.js'
import { useLocalDate } from '../lib/useLocalDate.js'

export default function Plan() {
  const { data, ready, error, profile: p, favourites } = useAccountData()
  const [today] = useLocalDate()
  const [plan, setPlan] = useState(null)
  const [planError, setPlanError] = useState('')
  const [history, setHistory] = useState(null)
  const [historyError, setHistoryError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!ready || !hasTrainingProfile(p)) return
    let active = true
    data.getPlan(p, favourites)
      .then(result => { if (active) setPlan(result) })
      .catch(err => { if (active) setPlanError(err.message) })
    return () => { active = false }
  }, [data, ready, p, favourites, retry, today])
  useEffect(() => {
    if (!ready) return
    let active = true
    data.history(mondayOf(today), today)
      .then(sessions => { if (active) setHistory(sessions) })
      .catch(err => { if (active) setHistoryError(err.message) })
    return () => { active = false }
  }, [data, ready, retry, today])

  if (!ready) return <Layout><PageHeader title="Training plan" />{!error && <ViewStatus kind="loading" title="Loading your plan…" />}</Layout>
  if (!hasTrainingProfile(p)) return <Layout back="/" backLabel="Today"><PageHeader title="Training plan" />
    <EmptyState title="Build your plan" action={<Link to="/onboarding" className="btn-primary">Set up your plan</Link>}>
      Tell LiftStreak what equipment you have and how often you can train.
    </EmptyState></Layout>
  if (!plan || planError) return <Layout><PageHeader title="Training plan" />{planError
    ? <ViewStatus kind="error" title="Couldn’t load your plan" retry={() => {
      setPlanError(''); setRetry(value => value + 1)
    }}>{planError}</ViewStatus> : <ViewStatus kind="loading" title="Building your plan…" />}</Layout>
  const n = p.nutrition
  const week = planWeek(p.planStartDate, today)
  const todaysRecord = history?.find(session => session.date === today)
  const status = scheduledSessionStatus(todaysRecord)
  const todayIdx = dayIndex(today)
  const coverage = plan.reasons.filter(reason => reason.startsWith('Coverage: '))
  const displayedDays=currentWeekDays(plan,today)
  const sessions = displayedDays.filter(day => day.exercises.length)
  const recap = status === 'Completed' || status === 'Finished early'
  const workoutLink = todaysRecord?.customSessionId
    ? '/history?' + new URLSearchParams({ date: today, session: todaysRecord.customSessionId })
    : recap ? '/workout?view=recap' : '/workout'
  const workoutLabel = status === 'Skipped' ? 'Review skipped workout' : recap ? 'View recap'
    : status === 'In progress' ? 'Resume workout' : displayedDays[todayIdx]?.exercises.length
      ? 'Start today’s workout' : 'View today’s schedule'

  return (
    <Layout pageClass="training-plan-page" back="/" backLabel="Today" right={<Link to="/settings" className="nav-link">Settings <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>}>
      <div className="page-header plan-intro">
        <div className="eyebrow">Your Plan — Week {week} of 12</div>
        <PageHeader title={plan.name} />
        <p className="muted">{equipmentLabel[plan.equipment]} · {plan.minutes} min available per workout</p>
        <div className="btn-row">
          <Link to={workoutLink} className="btn-primary">{workoutLabel} <span className="link-arrow" aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
          <Link to="/onboarding" className="btn-ghost">Edit plan</Link>
          <Link to="/nutrition?view=plan" className="btn-ghost">Meal plan</Link>
        </div>
      </div>

      {historyError && <p className="error" role="alert">
        {historyError} <button className="amber-link" onClick={() => { setHistoryError(''); setRetry(value => value + 1) }}>Try again</button>
      </p>}

      {coverage.length > 0 && <aside className="notice" aria-label="Plan coverage">
        <strong>Plan limits</strong>
        {coverage.map(reason => <p key={reason}>{reason.slice('Coverage: '.length)}</p>)}
      </aside>}
      <section className="plan-schedule" aria-labelledby="plan-schedule-title">
        <h2 className="section-heading" id="plan-schedule-title">This week</h2>
        <TrainingWeek days={displayedDays} today={today} history={historyError ? null : history} start={p.planStartDate} />
        {sessions.length > 0 && <details className="plan-session-list">
          <summary>View session exercises</summary>
          <div className="plan-session-grid">
            {sessions.map(({ index, name, exercises }) => (
              <Link to={index === todayIdx ? '/workout' : '/workout?day=' + index} key={index} className={'card row-link' + (index === todayIdx ? ' hot' : '')}>
                <div className="grow"><div className="mono-label tight">{DAYS[index]}</div><div className="row-name">{name}</div><div className="muted small">{exercises.map(ex => ex.name).join(' · ')}</div></div>
                {index === todayIdx && <span className="badge amber">Today</span>}<span className="muted" aria-hidden="true"><Icon name="arrow" size={16} /></span>
              </Link>
            ))}
          </div>
        </details>}
      </section>

      <TrainingReview key={today} today={today} plan={plan} onPlanChange={()=>setRetry(n=>n+1)} />
      <section className="plan-card" aria-labelledby="plan-overview-title">
        <div className="between">
          <div><h2 id="plan-overview-title">Plan overview</h2><p className="muted">{sessions.map(day => DAYS[day.index]).join(' · ') || 'No training days scheduled'}</p></div>
          <span className="badge amber">{p?.experience === 'over_6mo' ? 'Intermediate' : 'Beginner'}</span>
        </div>
        <div className="hairline-grid three">
          {[[sessions.length, 'Days / week'], [plan.minutes, 'Min / session'], [12, 'Week program']].map(([v, l]) => (
            <div key={l}><div className="cell-num">{v}</div><div className="cell-label">{l}</div></div>
          ))}
        </div>
        {plan.reasons.length > 0 && <details className="plan-reasons">
          <summary>Why this plan?</summary>
          {plan.reasons.filter(reason => !coverage.includes(reason)).map(reason => <p className="muted" key={reason}>{reason}</p>)}
        </details>}
      </section>


      <div className="card spaced">
        <div className="between"><h2>Nutrition targets</h2><Link to="/nutrition" className="amber-link">Full breakdown <Icon name="arrow" size={16} /></Link></div>
        {n ? <div className="macro-row">
          {[['calories', n.calories.toLocaleString(), 'Calories', 'kcal / day'], ['protein', n.protein, 'Protein', 'g / day'], ['carbs', n.carbs, 'Carbs', 'g / day'], ['fat', n.fat, 'Fat', 'g / day']].map(([c, v, l, u]) => (
            <div className="macro-cell" key={l}><div className={'macro-num ' + c}>{v}</div><div className="cell-label">{l}</div><div className="muted small">{u}</div></div>
          ))}
        </div> : <p className="muted para">{nutritionStatus(p) === 'restricted'
          ? 'For nutrition targets, consult a qualified healthcare professional.'
          : p.nutritionMode==='log' ? <Link to="/nutrition">Open food diary</Link> : <Link className="amber-link" to="/onboarding?setup=nutrition">Set up nutrition</Link>}</p>}
      </div>

    </Layout>
  )
}
