import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useEffect, useState } from 'react'
import { PageLink as Link } from '../components/MotionLink.jsx'
import { useSearchParams } from 'react-router-dom'
import DietPlan from '../components/DietPlan.jsx'
import MealDiary from '../components/MealDiary.jsx'
import Layout from '../components/Layout.jsx'
import { FOODS } from '../data.js'
import { nutritionStatus } from '../lib/nutrition.js'
import { useAccountData } from '../lib/accountData.jsx'

const IGNORE = [
  ['Tracking carbs and fat precisely', "Save that for later. Right now it adds effort without meaningful return. Hit protein, eat mostly whole foods, and you'll be close enough."],
  ['Obsessive calorie counting', 'The target is a guide, not a hard ceiling. Within 100–150 kcal on most days is fine. Consistency over weeks matters more than daily precision.'],
  ['Supplements (except maybe protein powder)', "Creatine is legitimate. Most else is marketing. A shake is useful if you can't hit your protein from food."],
  ['Eating perfectly every day', "One bad day doesn't undo a good week. Get back on it the next meal."],
]

function TargetSettings({ profile, targets }) {
  return <details className="card nutrition-guides">
      <summary>About your nutrition targets</summary>
      <p className="muted small">{profile.adaptiveMaintenance ? 'Your weight trend and logged intake adjusted this estimate.' :
        `${targets.formula} · Resting energy ${targets.bmr.toLocaleString()} kcal × ${targets.activityFactor} activity factor.`}
        {' '}Estimated maintenance is {targets.tdee.toLocaleString()} kcal/day.</p>
      <p className="muted small">{targets.floorApplied ? 'LiftStreak applied its adult calorie minimum.' : 'LiftStreak adjusts estimated maintenance based on your goal.'}</p>
      <Link className="btn-ghost sm" to="/onboarding?setup=nutrition">Edit nutrition settings</Link>
    </details>
}

function NutritionGuides({ profile }) {
  return <details className="card nutrition-guides">
    <summary>Nutrition guides</summary>
    {!profile.allergies?.trim() && profile.dietType !== 'mixed' && <>
      <h2>High-protein food examples</h2>
      <p className="muted small">Check ingredients against your allergies before using these examples.</p>
      <ul className="nutrition-food-examples">
        {FOODS.filter(([, name]) => {
          if (profile.dietType === 'vegan') return name === 'Lentils / Dal'
          if (profile.dietType === 'veg') return ['Greek Yogurt', 'Cottage Cheese', 'Lentils / Dal'].includes(name)
          if (profile.dietType === 'eggetarian') return ['Eggs', 'Greek Yogurt', 'Cottage Cheese', 'Lentils / Dal'].includes(name)
          return true
        }).map(([emoji, name, amt, desc]) => <li className="food" key={name}>
          <span aria-hidden="true">{emoji}</span><p><strong>{name}</strong> · {amt}<br />{desc}</p>
        </li>)}
      </ul>
    </>}
    <h2>When to eat</h2>
    <ul>
      <li>Eat a protein meal 1–2 hours before training if you can.</li>
      <li>Eat a protein-rich meal within 1–2 hours after training.</li>
      <li>Spread protein across 3–4 meals instead of one large one.</li>
    </ul>
    <h2>What to ignore for now</h2>
    {IGNORE.map(([title, description]) => <details name="nutrition-tips" className="nutrition-tip" key={title}>
      <summary>{title}</summary><p className="muted small">{description}</p>
    </details>)}
  </details>
}

export default function Nutrition() {
  const { ready, error, profile } = useAccountData()
  const [params, setParams] = useSearchParams()
  const [planned, setPlanned] = useState(null)
  function reviewServing(serving) {
    setPlanned(serving)
    setParams({ view: 'diary', date: serving.date })
  }
  const shopping = params.get('view') === 'shopping'
  const planning = shopping || params.get('view') === 'plan'
  function viewLink(view) {
    const next = new URLSearchParams(params)
    next.set('view', view)
    return '/nutrition?' + next
  }
  const [diaryVisited, setDiaryVisited] = useState(!planning)
  useEffect(() => { if (!planning) setDiaryVisited(true) }, [planning])
  if (!ready) return <Layout back="/" backLabel="Today"><h1 className="count-accessible">Nutrition</h1>{!error && <Skeleton shape="card" label="Loading nutrition…" />}</Layout>
  const restricted = nutritionStatus(profile) === 'restricted'
  const targets = restricted ? null : profile?.nutrition

  if (!targets && !restricted && !params.has('view') && profile?.nutritionMode !== 'log') {
    return <Layout back="/" backLabel="Today" pageClass="nutrition-page"><PageHeader title="Nutrition" />
      <div className="btn-row"><Link className="btn-primary" to="/onboarding?setup=nutrition">Set up nutrition</Link>
        <Link className="btn-ghost" to={viewLink('diary')}>Just log food</Link></div></Layout>
  }
  return (
    <Layout back="/" backLabel="Today" pageClass="nutrition-page">
      <header className="page-header nutrition-heading">
        <PageHeader title="Nutrition" />
      </header>
      <nav className="nutrition-views" aria-label="Nutrition views">
        <Link replace to={viewLink('diary')} aria-current={!planning ? 'page' : undefined}>Food diary</Link>
        <Link replace to={viewLink('plan')} aria-current={planning && !shopping ? 'page' : undefined}>Meal plan</Link>
        <Link replace to={viewLink('shopping')} aria-current={shopping ? 'page' : undefined}>Shopping list</Link>
      </nav>
      {(!planning || diaryVisited) && <div hidden={planning} className="nutrition-content">
        <MealDiary planned={planned} clearPlanned={() => setPlanned(null)} targets={targets} canSetTargets={!restricted} />
        {targets && <>
          <TargetSettings profile={profile} targets={targets} />
          <NutritionGuides profile={profile} />
          <p className="muted small">Targets are estimates for general fitness. For personal medical guidance, talk with a qualified healthcare professional.</p>
        </>}
      </div>}
      {planning && <section className="nutrition-content" aria-labelledby="meal-plan-title">
        <div key={shopping ? "shopping" : "plan"} className="meal-card-heading">
          <h2 id="meal-plan-title">{shopping ? 'Shopping list' : 'Weekly meal plan'}</h2>
          {targets && <Link className="nav-link" to="/onboarding?setup=nutrition">Nutrition preferences</Link>}
        </div>
        {targets ? <DietPlan onReview={reviewServing} /> : <section className="card nutrition-targets">
            <h2>Meal plan and targets</h2>
            <p>{restricted ? 'Talk with a qualified healthcare professional about nutrition targets for your situation.' :
              profile?.nutritionMode === 'estimate' && profile.age && !profile.sex ? 'Food logging is available. To get calorie estimates, choose a sex in your profile.' :
                'Set up nutrition to get meal suggestions and daily targets if eligible.'}</p>
            <Link className="btn-primary" to="/onboarding?setup=nutrition">Set up nutrition</Link>
            <Link className="btn-ghost" replace to={viewLink('diary')}>Just log food</Link>
          </section>}
      </section>}
      <Link className="nav-link nutrition-progress-link" to="/body-progress">Body progress <span aria-hidden="true"><Icon name="arrow" size={16} /></span></Link>
    </Layout>
  )
}
