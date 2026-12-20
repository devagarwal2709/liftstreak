import { ProgressRing } from '../ui/Progress.jsx'
import { useState, useEffect, useRef } from 'react'
import { displayDate } from '../lib/displayDate.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { Link, useSearchParams } from 'react-router-dom'
import { useAccountData } from '../lib/accountData.jsx'
import { useLocalDate } from '../lib/useLocalDate.js'
import ingredients from '../data/dietIngredients.json' with { type: 'json' }
import { filterMealAlternatives, mealAlternatives, mealPrep, weeklyShoppingList, weekStart } from '../lib/dietPlan.js'
import { useAuth } from '../lib/AuthProvider.jsx'

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const signedAmount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const recipeSummary = (meal, servings = 1) =>
  `${Math.round(meal.calories * servings)} kcal · ${Math.round(meal.protein * servings)} g protein`

function Ingredients({ meal, servings = 1 }) {
  return <ul className="recipe-ingredients">{Object.entries(meal.ingredients).map(([id, grams]) =>
    <li key={id}><span>{ingredients[id].name}</span><strong>{(grams * servings).toLocaleString()} g</strong></li>)}</ul>
}

function SwapPicker({ plan, day, slot, busy, onSwap, servings }) {
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState('')
  const [maxMinutes, setMaxMinutes] = useState('')
  const [lowerCost, setLowerCost] = useState(false)
  const [onlyPantry, setOnlyPantry] = useState(false)
  const [pantry, setPantry] = useState([])
  const trigger = useRef(null)
  const firstField = useRef(null)
  useEffect(() => { if (open) firstField.current?.focus() }, [open])
  if (!open) return <button ref={trigger} className="btn-ghost" disabled={busy} onClick={() => setOpen(true)}>Swap meal</button>
  const available = mealAlternatives(plan, day, slot)
  const options = filterMealAlternatives(available, { maxMinutes: Number(maxMinutes), lowerCost, pantry: onlyPantry ? pantry : null })
  const availableIngredients = [...new Set(available.flatMap(meal => Object.keys(meal.ingredients)))]
    .sort((a, b) => ingredients[a].name.localeCompare(ingredients[b].name))
  const replacement = options.find(meal => meal.name === choice)
  const current = plan.days[day][slot]
  return <div className="diet-swap">
    <h4>Choose a replacement</h4>
    <p className="muted small">Changes only meal {slot + 1} on {weekdays[day]} this week. Logged food stays the same.</p>
    <div className="meal-pair">
      <label>Active prep time<select ref={firstField} value={maxMinutes} onChange={e => setMaxMinutes(e.target.value)}>
        <option value="">Any time</option><option value="15">Up to 15 min</option><option value="25">Up to 25 min</option><option value="35">Up to 35 min</option>
      </select></label>
      <label>Budget<select value={lowerCost ? 'lower' : ''} onChange={e => setLowerCost(e.target.value === 'lower')}>
        <option value="">Any recipe</option><option value="lower">Lower-cost staples</option>
      </select></label>
    </div>
    <details>
      <summary>Use ingredients I have</summary>
      <label className="meal-check"><input type="checkbox" checked={onlyPantry} onChange={e => setOnlyPantry(e.target.checked)} /> Match only checked ingredients</label>
      <div className="meal-pantry">{availableIngredients.map(id => <label key={id} className="meal-check">
        <input type="checkbox" checked={pantry.includes(id)} onChange={e => setPantry(current => e.target.checked ? [...current, id] : current.filter(item => item !== id))} />
        {ingredients[id].name}
      </label>)}</div>
    </details>
    <small className="muted">Prep estimates assume cooked staples. Budget groups reflect the main ingredient.</small>
    {options.length ? <><label>Replacement meal<select value={replacement ? choice : ''} onChange={e => setChoice(e.target.value)}>
      <option value="">Choose a meal</option>
      {options.map(m => <option key={m.name} value={m.name}>{m.name} · {mealPrep(m.name)?.minutes ?? '—'} min · {Math.round(m.protein)} g protein</option>)}
    </select></label>
    {replacement && <section className="swap-preview" aria-label="Replacement preview">
      <h4>Compare the meals</h4>
      <p className="muted small">Fits this day’s calorie and protein range and your saved diet and allergy exclusions.</p>
      <dl className="swap-nutrition">
        <div><dt>Current meal</dt><dd><strong>{current.name}</strong><br />{recipeSummary(current, servings)}</dd></div>
        <div><dt>Replacement</dt><dd><strong>{replacement.name}</strong><br />{recipeSummary(replacement, servings)}</dd></div>
        <div><dt>Estimated change for {servings} {servings === 1 ? 'serving' : 'servings'}</dt>
          <dd>{signedAmount.format((replacement.calories - current.calories) * servings)} kcal ·{' '}
            {signedAmount.format((replacement.protein - current.protein) * servings)} g protein</dd></div>
      </dl>
      <Ingredients meal={replacement} servings={servings} />
    </section>}
    <button className="btn-primary" disabled={busy || !replacement} onClick={() => onSwap(slot, choice)}>Save swap</button></>
      : <p>{available.length ? 'No swaps match these filters. Try widening your prep time or ingredient choices.' : 'No other recipe fits this day’s targets and your preferences.'}</p>}
    <button className="btn-ghost" disabled={busy} onClick={() => {
      setOpen(false)
      requestAnimationFrame(() => trigger.current?.focus())
    }}>Cancel</button>
  </div>
}

const produce = new Set(['banana', 'carrot', 'gobi', 'peas', 'potato', 'spinach'])
const proteinFoods = new Set(['chicken', 'egg', 'fish', 'tofu', 'yogurt'])
const pantryFoods = new Set(['rice', 'brownRice', 'millet', 'lentils', 'chana', 'rajma', 'moong', 'almonds', 'cumin', 'ghee', 'oil'])

function readShopping(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved) {
      const servings = [1, 2, 3, 4, 5, 6].includes(saved.servings) ? saved.servings : 1
      const scope = key => key.split(':').length === 2 ? key + ':' + servings : key
      return { servings, checked: (saved.checked ?? []).map(scope),
        quantities: Object.fromEntries(Object.entries(saved.quantities ?? {}).map(([key, value]) => [scope(key), value])) }
    }
  } catch {}
  return { servings: 1, checked: [], quantities: {} }
}

function ShoppingList({ plan, shopping, setShopping }) {
  const [editing, setEditing] = useState(null)
  const rows = weeklyShoppingList(plan)
  const itemKey = (id, grams) => id + ':' + grams + ':' + shopping.servings
  const checkedCount = rows.filter(({id, grams}) => shopping.checked.includes(itemKey(id, grams))).length
  const groups = [
    ['Produce', rows.filter(({ id }) => produce.has(id))],
    ['Meat, fish and chilled foods', rows.filter(({ id }) => proteinFoods.has(id))],
    ['Pantry', rows.filter(({ id }) => pantryFoods.has(id))],
    ['Other ingredients', rows.filter(({ id }) => !produce.has(id) && !proteinFoods.has(id) && !pantryFoods.has(id))],
  ]
  return <details open className="card diet-shopping">
    <summary>Weekly shopping list</summary>
    <div className="shopping-progress" role="status">
      <ProgressRing size={36} value={checkedCount / (rows.length || 1)} />
      <strong>{checkedCount} of {rows.length} items checked</strong>
    </div>
    <p className="muted small">Amounts cover seven days for {shopping.servings} {shopping.servings === 1 ? 'serving' : 'servings'} per meal and match the cooked plan. Editing a quantity changes only this checklist. Recipes and diary entries stay the same.</p>
    <div className="shopping-groups">{groups.filter(([, items]) => items.length > 0).map(([label, items]) => <section key={label}>
      <h4>{label}</h4>
      <ul className="shopping-checklist">{items.map(({ id, name, grams }) => {
        const key = itemKey(id, grams)
        const planned = grams * shopping.servings
        const quantity = shopping.quantities?.[key] ?? planned
        const changed = quantity !== planned
        return <li key={id}>
          <div className="shopping-row">
            <label className="meal-check">
              <input type="checkbox" checked={shopping.checked.includes(key)} onChange={event => {
                const checked = event.target.checked
                setShopping(current => ({ ...current, checked: checked ? [...current.checked, key] : current.checked.filter(item => item !== key) }))
              }} /><span>{name} · <strong>{quantity.toLocaleString()} g</strong>
                {changed && <small className="muted"> · Edited from {planned.toLocaleString()} g</small>}</span>
            </label>
            <button type="button" className="amber-link small" aria-label={'Edit quantity for ' + name} aria-expanded={editing === key}
              onClick={() => setEditing(editing === key ? null : key)}>Edit quantity</button>
          </div>
          {editing === key && <form className="shopping-edit" onSubmit={event => {
            event.preventDefault()
            const value = Number(new FormData(event.currentTarget).get('grams'))
            if (!Number.isFinite(value) || value < 0 || value > 100000) return
            setShopping(current => ({ ...current, quantities: { ...current.quantities, [key]: value } }))
            setEditing(null)
          }}>
            <label>Grams for {name}<input name="grams" type="number" min="0" max="100000" inputMode="decimal" step="any" required defaultValue={quantity} /></label>
            <button className="btn-ghost sm">Save quantity</button>
            {changed && <button type="button" className="amber-link" onClick={() => {
              setShopping(current => {
                const quantities = { ...current.quantities }
                delete quantities[key]
                return { ...current, quantities }
              })
              setEditing(null)
            }}>Use planned amount</button>}
          </form>}
        </li>
      })}</ul>
    </section>)}</div>
  </details>
}

function CurrentWeek({ onReview, data, profile, today, owner }) {
  const [plan, setPlan] = useState(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [params, setParams] = useSearchParams()
  const selectedDay = params.get('planDay') ?? ''
  const day = /^[0-6]$/.test(selectedDay) ? Number(selectedDay) : (new Date(today + 'T12:00:00').getDay() + 6) % 7
  function setDay(index) {
    setParams(current => {
      const next = new URLSearchParams(current)
      next.set('planDay', String(index))
      return next
    }, { replace: true })
    setNotice('')
  }
  const shoppingKey = 'gf-shopping-' + owner + '-' + weekStart(today)
  const [shopping, setShopping] = useState(() => readShopping(shoppingKey))
  useEffect(() => {
    try { localStorage.setItem(shoppingKey, JSON.stringify(shopping)) } catch {}
  }, [shopping, shoppingKey])
  useEffect(() => {
    let active = true
    data.dietPlan(profile, today, false).then(value => { if (active) setPlan(value) })
      .catch(err => { if (active) setError(err.message) }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [data, profile, today])
  async function generate() {
    setBusy(true); setError('')
    try { setPlan(await data.dietPlan(profile, today, true)); setNotice('Meal plan saved.') }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function swap(slot, to) {
    setBusy(true); setError('')
    try {
      setPlan(await data.swapMeal(profile, today, { day, slot, from: plan.days[day][slot].name, to }))
      setNotice('Meal ' + (slot + 1) + ' updated to ' + to + '.')
    }
    catch (err) {
      setError(err.message)
      try { setPlan(await data.dietPlan(profile, today, false)) } catch {}
    } finally { setBusy(false) }
  }
  const listOnly = params.get('view') === 'shopping'
  const meals = plan?.days[day]
  return <div className="diet-week">
    {notice && <p role="status" className="notice">{notice}</p>}
    {error && <p role="alert" className="error">{error} <Link to="/onboarding?setup=nutrition">Edit nutrition preferences</Link></p>}
    {!plan && <><p>Build a week of meals using your diet, allergies and daily targets.</p>
      <button className="btn-primary" disabled={busy} onClick={generate}>{busy ? 'Loading…' : 'Build my meal plan'}</button></>}
    {meals && !listOnly && <>
      <section className="card week-picker" aria-labelledby="week-picker-title">
        <h3 id="week-picker-title">Week of {displayDate(plan.week)}</h3>
        <div className="meal-week-days" role="group" aria-label="Pick a day">
          {weekdays.map((label, index) => {
            const date = shiftDate(plan.week, index)
            const shortDay = label.slice(0, 3)
            const dayNumber = Number(date.slice(-2))
            return <button className="btn-ghost sm" key={label} disabled={busy} aria-pressed={index === day}
              aria-label={shortDay + ' ' + dayNumber + ', ' + displayDate(date, 'weekday')} onClick={() => setDay(index)}>
              <span>{shortDay}</span> <small>{dayNumber}</small>
            </button>
          })}
        </div>
      </section>
      <section className="card planned-day" aria-labelledby="planned-day-title">
      <h3 key={day} id="planned-day-title">{weekdays[day]} meals · {displayDate(shiftDate(plan.week, day))}</h3>
      {profile.dietType==='mixed' && <div className="meal-mode" role="group" aria-label="Meals for this day">
        {[['veg', 'Vegetarian'], ['non_veg', 'Non-vegetarian']].map(([diet, label]) => <button key={diet} type="button" className="btn-ghost sm"
          disabled={busy} aria-pressed={(plan.dayDiets?.[day] ?? 'veg') === diet} onClick={async () => {
        if ((plan.dayDiets?.[day] ?? 'veg') === diet) return
        setBusy(true);setError('')
        try {setPlan(await data.swapMeal(profile,today,{day,diet}));setNotice(label + ' meals saved for ' + weekdays[day] + '.')}
        catch(err){setError(err.message)}finally{setBusy(false)}
      }}>{label}</button>)}</div>}
      {profile.dietType === 'mixed' && <p className="muted small">Switching replaces this day’s meals only. Your diary and future weeks stay the same.</p>}
      <label className="meal-servings">Servings per meal<select value={shopping.servings} onChange={event => {
        const servings = Number(event.target.value)
        setShopping(current => ({ ...current, servings }))
      }}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <p className="muted small">Servings scale the week’s recipes and shopping list. Targets stay per person.</p>
      <p><strong>{Math.round(meals.reduce((n, m) => n + m.calories, 0))} kcal · {Math.round(meals.reduce((n, m) => n + m.protein, 0))} g protein per person</strong>
        <br /><small>Daily targets {plan.inputs.calories} kcal · {plan.inputs.protein} g protein</small></p>
      {meals.map((meal, i) => <details className="meal-transition" key={[day,plan.dayDiets?.[day],i].join('-')}><summary>Meal {i + 1} · {meal.name}</summary>
        <p className="muted small">Estimated {shopping.servings === 1 ? 'per serving' : 'for ' + shopping.servings + ' servings'} · {recipeSummary(meal, shopping.servings)}</p>
        <Ingredients meal={meal} servings={shopping.servings} />
        {shiftDate(plan.week, day) <= today
          ? <button type="button" className="btn-primary sm" disabled={busy} onClick={() => onReview({
            date: shiftDate(plan.week, day), name: meal.name,
            items: Object.entries(meal.ingredients).map(([id, grams]) => {
              const { name, calories, protein } = ingredients[id]
              return { grams, food: { name, source: 'LiftStreak meal plan', sourceId: id, values: { 1008: calories, 1003: protein } } }
            }),
          })}>Review one serving in diary →</button>
          : <p className="muted small">You can log this meal on {displayDate(shiftDate(plan.week, day))}.</p>}
        <SwapPicker key={day + meal.name} plan={plan} day={day} slot={i} busy={busy} onSwap={swap} servings={shopping.servings} />
      </details>)}
      </section>
    </>}
    {meals && listOnly && <>
      <ShoppingList plan={plan} shopping={shopping} setShopping={setShopping} />
      <small>Portions are edible weights as listed. Check product labels for allergens and cross-contact.</small></>}
  </div>
}

export default function DietPlan({ onReview }) {
  const { data, profile } = useAccountData()
  const { user } = useAuth()
  const [today] = useLocalDate()
  const owner = user?.id ?? 'guest'
  return <CurrentWeek onReview={onReview} key={JSON.stringify([owner, weekStart(today), profile])} data={data} profile={profile} today={today} owner={owner} />
}
