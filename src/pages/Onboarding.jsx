import { Icon } from '../ui/Icon.jsx'
import { Field } from '../ui/Controls.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { DAYS } from '../data.js'
import { useAuth } from '../lib/AuthProvider.jsx'
import { generatePlan, hasTrainingProfile, planInputs } from '../lib/workoutPlan.js'
import { useAccountData } from '../lib/accountData.jsx'
import { dateKey } from '../lib/storage.js'
import { ACTIVITY } from '../lib/nutrition.js'

import { ChoiceList, HeightField } from '../components/ProfileFields.jsx'
import { allergyOptions } from '../lib/dietPlan.js'

const QUESTIONS = [
  { key: 'goal', title: "What's your main goal right now?", hint: 'Pick the one that matters most. You can change this later.', opts: [['lose_fat', 'Lose fat', 'Burn fat while keeping muscle'], ['build_muscle', 'Build muscle', 'Get stronger and add size'], ['get_stronger', 'Get stronger', 'Improve lifts and performance']] },
  { key: 'experience', title: 'How long have you been training?', hint: 'Choose the closest match to your training history.', opts: [['never', 'Never', 'This is my first time in a gym'], ['under_6mo', 'Under 6 months', "I've been a few times but no real routine"], ['over_6mo', '6+ months', 'I have a base but need structure']] },
  { key: 'days', title: 'How many days can you train per week?', hint: 'Pick what you can actually commit to — not the ideal.', opts: [['3', '3 days', 'Full body — most effective for beginners'], ['4', '4 days', 'Upper / Lower split'], ['5', '5 days', 'Push / Pull / Legs'], ['6','6 days','Monday to Saturday · Push / Pull / Legs twice · Sunday rest']] },
  { key: 'equipment', title: 'What equipment do you have access to?', hint: 'Your plan will only include exercises you can actually do.', opts: [['full_gym', 'Full gym', 'Barbells, cables, machines — everything'], ['home_gym', 'Home gym', 'Dumbbells and a bench'], ['bodyweight', 'Bodyweight', 'No equipment — just my body']] },
]
const TRAINING_STEPS = [
  { label: 'Goals', title: 'Goal, days and equipment', questions: QUESTIONS.filter(q => q.key !== 'experience') },
  { label: 'Experience', title: 'Experience and time', questions: [QUESTIONS[1]] },
  { label: 'Review', title: 'Bodyweight and areas to avoid', questions: [] },
]
const AREAS_TO_AVOID = ['Knee', 'Hip', 'Ankle', 'Lower back', 'Shoulder', 'Wrist', 'Elbow', 'Neck', 'Other (medical review needed)']
const LAST_STEP = TRAINING_STEPS.length - 1

const DETAILS = [
  ['age', 'Age', 1, 120],
  ['heightCm', 'Height (cm)', 80, 250, '0.1'],
  ['bodyFatPercent', 'Body fat % (optional)', 3, 70, '0.1'],
  ['sessionMinutes', 'Minutes per workout', 15, 180],
  ['mealsPerDay', 'Meals per day', 1, 8],
]
const OPTIONS = [
  ['sex', 'Sex for calorie estimate', [['female', 'Female'], ['male', 'Male'], ['skip', 'Skip']]],
  ['activity', 'Typical daily activity', Object.entries(ACTIVITY).map(([key, [label]]) => [key, label])],
  ['nutritionSafety', 'Does any of this apply to you?', [
    ['standard', 'None of these'],
    ['pregnant_or_breastfeeding', 'I’m pregnant or breastfeeding'],
    ['professional_support', 'I need professional nutrition support'],
    ['prefer_not', 'Prefer not to answer'],
  ]],
]
const DIET_OPTIONS = [['veg', 'Vegetarian'], ['eggetarian', 'Eggetarian'], ['non_veg', 'Non-vegetarian'], ['vegan', 'Vegan'], ['mixed', 'Mixed · choose by day']]

export default function Onboarding() {
  const { ready, error, profile, saveProfile, favourites } = useAccountData()
  const { user } = useAuth()
  const [params] = useSearchParams()
  const nutrition = params.get('setup') === 'nutrition'
  const restart = params.get('restart') === 'training'
  const draftKey = 'gf-setup-draft-' + JSON.stringify([user?.id ?? 'guest', nutrition ? 'nutrition' : 'training', restart])
  if (!ready) return <Layout back="/" backLabel="Today"><h1 className="count-accessible">Loading your profile…</h1>{!error && <p className="muted loading-label" role="status">Loading your profile…</p>}</Layout>
  return <OnboardingForm key={draftKey + params.get('days')} days={params.get('days')} draftKey={draftKey} saved={profile} saveProfile={saveProfile} nutrition={nutrition} restart={restart} favourites={favourites} />
}

function OnboardingForm({ days, saved, saveProfile, nutrition, restart, draftKey, favourites }) {
  const navigate = useNavigate()
  const editing = nutrition ? saved?.nutritionMode === 'estimate' : hasTrainingProfile(saved) && !restart
  const [draftFailed, setDraftFailed] = useState(false)
  const [draft] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey)) } catch { return null }
  })
  const [step, setStep] = useState(() => !nutrition && TRAINING_STEPS[draft?.step] ? draft.step : 0)
  const [direction, setDirection] = useState(null)
  function changeStep(next) {
    if (next === step) return
    setDirection(next > step ? 'forward' : 'back')
    setStep(next)
  }
  const stepHeading = useRef(null)
  const formElement = useRef(null)
  const moveToError = useRef(false)
  const savingLock = useRef(false)
  const previousStep = useRef(step)
  const [form, setForm] = useState(() => {
    return {
      goal: saved?.goal || '', experience: saved?.experience || '', days: saved?.days || '', equipment: saved?.equipment || '',
      ...Object.fromEntries([...DETAILS, ...OPTIONS].map(([key]) => [key, saved?.[key] ?? ''])),
      ...(restart ? { goal: '', experience: '', days: '', equipment: '' } : {}),
      sessionMinutes: saved?.sessionMinutes ?? 45,
      mealsPerDay: saved?.mealsPerDay ?? 3,
      dietType: saved?.dietType ?? '',
      nutritionGoal: saved?.nutritionGoal ?? saved?.goal ?? '',
      sex: saved?.sex ?? (saved?.age ? 'skip' : ''),
      allergies: saved?.allergies ?? '', cuisine: saved?.cuisine ?? '',
      bodyweight: saved?.bodyweight || '', unit: saved?.unit || 'kg', injuries: saved?.injuries || '',
      canonicalWeight: saved?.bodyweightKg ?? null,
      ...(draft?.form ?? draft),
      ...(!nutrition && days !== draft?.sourceDays && /^[3-6]$/.test(days) ? { days } : {}),
    }
  })
  useEffect(() => {
    try { sessionStorage.setItem(draftKey, JSON.stringify({ form, step, sourceDays: days })) } catch { setDraftFailed(true) }
  }, [draftKey, form, step, days])
  useEffect(() => {
    if (previousStep.current !== step) stepHeading.current?.focus()
    previousStep.current = step
  }, [step])
  const [errors, setErrors] = useState({})
  useEffect(() => {
    if (!moveToError.current) return
    moveToError.current = false
    formElement.current?.querySelector('[data-invalid-target]')?.focus()
  }, [errors, step])
  const [saveError, setSaveError] = useState('')
  useEffect(() => {
    if (saveError) formElement.current?.querySelector('[data-save-error]')?.focus()
  }, [saveError])
  const [saving, setSaving] = useState(false)
  const set = (k, v) => {
    setForm(f => ({ ...f, [k]: v }))
    if (errors[k]) setErrors(current => ({ ...current, [k]: false }))
  }
  const bodyweight = Number(form.bodyweight)
  const bodyweightKg = form.canonicalWeight ?? (form.unit === 'lbs' ? bodyweight / 2.205 : bodyweight)
  const validWeight = Number.isFinite(bodyweightKg) && bodyweightKg >= 20 && bodyweightKg <= 400
  const preview = !nutrition && step === LAST_STEP && hasTrainingProfile(form)
    ? generatePlan(planInputs({ ...saved, ...form, sessionMinutes: Number(form.sessionMinutes) }, favourites)) : null
  function showErrors(next) {
    moveToError.current = Object.keys(next).length > 0
    setErrors(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (savingLock.current) return
    const errs = {}
    if (!nutrition && step < LAST_STEP) {
      TRAINING_STEPS[step].questions.forEach(q => { if (!form[q.key]) errs[q.key] = true })
      showErrors(errs)
      if (!Object.keys(errs).length) changeStep(step + 1)
      return
    }
    if (!nutrition) {
      const missing = TRAINING_STEPS.findIndex(({ questions }) => questions.some(q => !form[q.key]))
      if (missing !== -1) {
        showErrors(Object.fromEntries(TRAINING_STEPS[missing].questions.filter(q => !form[q.key]).map(q => [q.key, true])))
        changeStep(missing)
        return
      }
      const duration = Number(form.sessionMinutes)
      if (!Number.isInteger(duration) || duration < 15 || duration > 180) {
        showErrors({ sessionMinutes: true }); changeStep(1); return
      }
    }
    if (!validWeight) errs.bodyweight = true
    if (nutrition && (!Number.isFinite(Number(form.heightCm)) || Number(form.heightCm) < 80 || Number(form.heightCm) > 250)) errs.heightCm = true
    showErrors(errs)
    if (Object.keys(errs).length) return
    setSaveError('')
    savingLock.current = true
    setSaving(true)
    const weight = { bodyweight, bodyweightKg, unit: form.unit }
    try {
      await saveProfile(nutrition ? {
        ...weight, nutritionMode: 'estimate', nutritionGoal: form.nutritionGoal,
        ...Object.fromEntries(DETAILS.filter(([key]) => key !== 'sessionMinutes').map(([key]) => [key, form[key] === '' ? null : Number(form[key])])),
        ...Object.fromEntries(OPTIONS.map(([key]) => [key, form[key] || null])),
        sex: form.sex === 'skip' ? null : form.sex || null,
        dietType: form.dietType, allergies: form.allergies, cuisine: form.cuisine,
      } : {
        ...weight, ...Object.fromEntries(QUESTIONS.map(({key}) => [key, form[key]])),
        injuries: form.injuries, sessionMinutes: Number(form.sessionMinutes),
        planStartDate: hasTrainingProfile(saved) ? saved?.planStartDate ?? dateKey() : dateKey(),
        ...(saved?.goal && !saved.nutritionGoal ? { nutritionGoal: saved.goal } : {}),
        ...(saved ? {} : { nutritionMode: 'later' }),
      })
      try { sessionStorage.removeItem(draftKey) } catch {}
      navigate(nutrition ? '/nutrition?view=plan' : '/plan')
    } catch (err) {
      setSaveError(err.message)
    } finally {
      savingLock.current = false
      setSaving(false)
    }
  }

  return (
    <Layout back={editing || restart ? '/settings' : '/'} backLabel={editing || restart ? 'Settings' : 'Today'}
      pageClass="training-setup-page">
      <PageHeader title={nutrition ? (editing ? 'Nutrition preferences' : 'Build a meal plan') : (editing ? 'Training preferences' : 'Build your workout plan')}
        description={nutrition ? 'Set your food preferences and get daily targets if eligible.' : 'Choose your goal and schedule to preview your first week.'}
        actions={nutrition && <Link className="btn-ghost" to="/nutrition?view=diary">Skip to food diary</Link>} />

      {draftFailed && <p role="alert">This browser couldn’t save your draft. Finish setup before leaving.</p>}
      <form data-slide={direction} className={preview ? "with-preview" : undefined} ref={formElement} onSubmit={submit}>
          {!nutrition && <div className="setup-step">
            <p className="eyebrow">Step {step + 1} of {TRAINING_STEPS.length}</p>
            <h2 key={step} ref={stepHeading} tabIndex={-1}>{TRAINING_STEPS[step].title}</h2>
            <ol className="setup-progress" aria-label="Training setup steps">
              {TRAINING_STEPS.map(({ label }, index) => <li key={label} aria-current={index === step ? 'step' : undefined}
                className={index < step ? 'setup-step-complete' : undefined}>
                {index < step ? <button type="button" className="amber-link" disabled={saving}
                  aria-label={'Edit ' + label} onClick={() => {
                    setErrors({}); setSaveError(''); changeStep(index)
                  }}>✓ {label}</button> : label}
              </li>)}
            </ol>
          </div>}
          {!nutrition && TRAINING_STEPS[step].questions.map(q => (
            <div className="question" key={q.key}>
              <h3 id={'setup-' + q.key}>{q.title}</h3>
              <p className="hint" id={'setup-hint-' + q.key}>{q.hint}</p>
              <div className="radio-group" role="group" aria-labelledby={'setup-' + q.key}
                aria-describedby={'setup-hint-' + q.key + (errors[q.key] ? ' setup-error-' + q.key : '')}>
                {q.opts.map(([v, t, d], index) => (
                  <button type="button" key={v} aria-invalid={errors[q.key] || undefined}
                    aria-describedby={errors[q.key] ? 'setup-error-' + q.key : undefined} aria-pressed={form[q.key] === v}
                    data-invalid-target={errors[q.key] && index === 0 ? '' : undefined}
                    className={'radio-card' + (form[q.key] === v ? ' selected' : '')} onClick={() => set(q.key, v)}>
                    <span className="radio-title">{t}</span><span className="radio-desc">{d}</span>
                  </button>
                ))}
              </div>
              {errors[q.key] && <p id={'setup-error-' + q.key} className="error" role="alert">Pick one to continue.</p>}
            </div>
          ))}

          {!nutrition && step === 1 && <div className="question">
            <Field label="Minutes per workout">{attrs => <input {...attrs} type="number" required min="15" max="180"
              aria-invalid={errors.sessionMinutes || undefined} aria-describedby={errors.sessionMinutes ? 'setup-duration-error' : undefined}
              data-invalid-target={errors.sessionMinutes ? '' : undefined} value={form.sessionMinutes} onChange={e => set('sessionMinutes', e.target.value)} />}</Field>
            {errors.sessionMinutes && <p id="setup-duration-error" className="error" role="alert">Enter 15 to 180 minutes.</p>}
          </div>}

          {(nutrition || step === LAST_STEP) && <div className="question">
            <Field label="What's your current bodyweight?" hint={nutrition ? 'Used to estimate your energy and protein targets.' : 'Saved to your profile for tracking and nutrition setup.'}
              error={errors.bodyweight ? 'Enter a bodyweight from 20 to 400 kg (44.1 to 882 lbs).' : undefined}>
              {attrs => <div className="input-row">
              <input {...attrs} className="input-field" type="number" step="any" aria-label="Bodyweight" aria-invalid={Boolean(errors.bodyweight)}
                data-invalid-target={errors.bodyweight ? '' : undefined}
                inputMode="decimal" placeholder="75" value={form.bodyweight} onChange={e => {
                  setForm(f => ({ ...f, canonicalWeight: null, bodyweight: e.target.value }))
                  if (errors.bodyweight) setErrors(current => ({ ...current, bodyweight: false }))
                }} />
              <div className="unit-toggle" role="group" aria-label="Bodyweight unit">
                {['kg', 'lbs'].map(u => <button type="button" key={u} aria-pressed={form.unit === u} className={form.unit === u ? 'on' : ''} onClick={()=>{
                  if(form.unit!==u){
                    setForm(f=>({...f,canonicalWeight:bodyweightKg,unit:u,bodyweight:f.bodyweight ? Number((u==='kg'?bodyweightKg:bodyweightKg*2.205).toFixed(2)) : ''}))
                  }
                }}>{u}</button>)}
              </div>
            </div>}</Field>
          </div>}

          {!nutrition && step === LAST_STEP && <div className="question">
            <ChoiceList label="Areas to avoid (optional)" options={AREAS_TO_AVOID}
              help="Choose any areas you need to protect. Selecting Other pauses the workout plan until you can get professional guidance."
              value={form.injuries} onChange={v=>set('injuries',v)}/>
          </div>}

          {preview && <section className="card setup-preview" aria-labelledby="setup-preview-title">
            <h2 id="setup-preview-title">Your training week</h2>
            <p className="small muted">Week 1 preview · Select a completed step above to revise your answers.</p>
            <p>{preview.name} · {form.days} days a week · {form.sessionMinutes} min per session</p>
            <p className="muted small">{QUESTIONS.filter(q => q.key !== 'days').map(q => q.opts.find(([value]) => value === form[q.key])?.[1]).join(' · ')}</p>
            {form.injuries && <p className="small">Areas to avoid · {form.injuries}</p>}
            {preview.reasons.map(reason => <p className="muted small" key={reason}>{reason}</p>)}
            <ol className="sample-week">
              {preview.days.map((day, index) => <li key={DAYS[index]} className={day.exercises.length ? 'training' : 'rest'}>
                <span>{DAYS[index]}</span><strong>{day.name}</strong>
              </li>)}
            </ol>
          </section>}

          {nutrition && <section className="question" aria-labelledby="nutrition-profile-heading">
            <h2 id="nutrition-profile-heading">Nutrition and preferences</h2>
            <p className="hint">LiftStreak uses these answers to estimate targets for eligible adults. For guidance specific to your health, speak with a qualified healthcare professional.</p>
            <div className="profile-fields">
              <Field label="Nutrition goal">{attrs => <select {...attrs} required value={form.nutritionGoal} onChange={e => set('nutritionGoal',e.target.value)}>
                <option value="">Choose one</option>
                <option value="get_stronger">Maintain weight</option>
                <option value="build_muscle">Build muscle</option>
                <option value="lose_fat">Lose fat</option>
              </select>}</Field>
              <HeightField required value={form.heightCm} onChange={v => set('heightCm',v)} error={errors.heightCm ? 'Enter a height between 80 and 250 cm.' : ''}/>
              {DETAILS.filter(([key]) => ['age', 'bodyFatPercent'].includes(key)).map(([key, label, min, max, step = '1']) => (
                <Field key={key} label={label}>{attrs => <input {...attrs} type="number" min={min} max={max} step={step}
                    required={key !== 'bodyFatPercent'} value={form[key]} onChange={e => set(key, e.target.value)}  />}</Field>
              ))}
              {OPTIONS.map(([key, label, choices]) => (
                <Field key={key} label={label}>{attrs => <select {...attrs} required value={form[key]} onChange={e => set(key, e.target.value)}>
                  <option value="">Choose one</option>
                  {choices.map(([value, caption]) => <option key={value} value={value}>{caption}</option>)}
                </select>}</Field>
              ))}
              {form.sex === 'skip' && <p className="hint">Choose a sex for calorie estimates or continue with the food diary.</p>}
            </div>
          </section>}
          {nutrition && <section className="question" aria-labelledby="nutrition-food-heading">
            <h2 id="nutrition-food-heading">Food preferences</h2>
            <div className="profile-fields">
              <Field label="Diet preference">{attrs => <select {...attrs} required value={form.dietType} onChange={e => set('dietType',e.target.value)}>
                <option value="">Choose one</option>
                {DIET_OPTIONS.map(([value, caption]) => <option key={value} value={value}>{caption}</option>)}
              </select>}</Field>
              <Field label="Meals per day">{attrs => <input {...attrs} type="number" min="1" max="8" required value={form.mealsPerDay}
                onChange={e => set('mealsPerDay', e.target.value)}  />}</Field>
              <ChoiceList searchable label="Food allergies" options={allergyOptions} value={form.allergies} onChange={v=>set('allergies',v)}/>
              <Field label="Preferred cuisine (optional)">{attrs => <input {...attrs} className="search-input" maxLength={100} value={form.cuisine} onChange={e => set('cuisine', e.target.value)}  />}</Field>
            </div>
          </section>}
          {saveError && <p tabIndex={-1} data-save-error className="error" role="alert">{saveError}</p>}
          <div className="btn-row">
            {!nutrition && step > 0 && <button className="btn-ghost" disabled={saving} type="button" onClick={() => {
              setErrors({}); setSaveError(''); changeStep(step - 1)
            }}>Back</button>}
            <button className="btn-primary" disabled={saving} type="submit">{saving ? <><Icon name="loading" className="ui-spinner" /> Saving…</> :
              !nutrition && step < LAST_STEP ? 'Continue' : editing ? 'Save preferences' : nutrition ? 'Save nutrition setup' : 'Build my plan'}</button>
          </div>
      </form>
    </Layout>
  )
}
