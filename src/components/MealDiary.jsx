import { EmptyState } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DailyNutrients from './DailyNutrients.jsx'
import BarcodeFood from './BarcodeFood.jsx'
import Modal from './Modal.jsx'
import { api } from '../lib/api.js'
import { useAccountData } from '../lib/accountData.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { useLocalDate } from '../lib/useLocalDate.js'
import { catalogueFood, macros, maxMealGrams, mealTotals, mealTypes, portionGrams } from '../lib/meals.js'
import { shiftDate } from '../lib/bodyProgress.js'
import { displayDate, validDateKey } from '../lib/displayDate.js'
import ViewStatus from './ViewStatus.jsx'

const whole = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })
const mealSummaryNutrients = macros.slice(0, 2)
function formatAmount(value, unit) {
  const minimum = unit === 'kcal' ? 1 : 0.1
  return (value > 0 && value < minimum ? '<' + decimal.format(minimum) : (unit === 'kcal' ? whole : decimal).format(value)) + ' ' + unit
}

function mealSummary(items) {
  return mealTotals(items, mealSummaryNutrients).map(({ total, missing }, index) => {
    const { label, unit } = mealSummaryNutrients[index]
    if (missing === items.length) return label + ' unknown'
    const amount = formatAmount(total, unit) + (index === 1 ? ' protein' : '')
    return missing ? amount + ' (partial)' : amount
  }).join(' · ')
}

const sourceName = food => food.source === 'GymForge India' ? 'LiftStreak India' : food.source

function FoodPicker({ children, custom, recent, add, busy, meal, date, draft, updateDraft, searchInput, save }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState(null)
  const { choice, portion = '0', quantity = '100' } = draft
  const [retry, setRetry] = useState(0)
  const portionHeading = useRef(null)
  const term = query.trim()
  useEffect(() => {
    if (term.length < 2) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const { foods, live } = await api('GET', '/foods?' + new URLSearchParams({ q: term }))
        if (active) setSearch({ term, foods, live })
      } catch (err) { if (active) setSearch({ term, error: err.message }) }
    }, 300)
    return () => { active = false; clearTimeout(timer) }
  }, [term, retry])

  function pick(food, portions = [], amount = 100) {
    if (!busy) updateDraft({ choice: { food, portions }, portion: '0', quantity: String(amount) })
  }
  useEffect(() => {
    if (choice) portionHeading.current?.focus()
  }, [choice])
  const result = search?.term === term ? search : null
  const grams = portionGrams(quantity, choice?.portions[Number(portion) - 1]?.grams ?? 1)
  const validPortion = grams !== null
  const preview = choice && validPortion ? mealTotals([{ food: choice.food, grams }]) : null
  const savedFoods = custom.filter(preset => preset.name.toLowerCase().includes(term.toLowerCase()))
  return <div className="meal-fields">
    <p className="muted small">{meal} · {displayDate(date)}</p>
    <label>Find a food<input ref={searchInput} type="search" maxLength="80" placeholder="Try rajma, rice or apple"
      disabled={busy || Boolean(choice)} value={query} onChange={e => setQuery(e.target.value)} /></label>
    {choice && <form className="meal-portion meal-fields" onSubmit={async event => {
      event.preventDefault()
      if (validPortion && await add([{ food: choice.food, grams }])) {
        updateDraft({ choice: null }); setQuery(''); requestAnimationFrame(() => searchInput.current?.focus())
      }
    }}>
      <h3 tabIndex={-1} id="diary-portion-title" ref={portionHeading}>{choice.food.name}</h3>
      <p className="muted small"><strong>{meal} · {displayDate(date)}</strong><br />
        {choice.food.source === 'GymForge India' ? 'LiftStreak India' : choice.food.source}</p>
      <div className="meal-pair">
        <label>Measure<select value={portion} disabled={busy}
          onChange={e => updateDraft({ portion: e.target.value, quantity: e.target.value === '0' ? '100' : '1' })}>
          <option value="0">Grams</option>{choice.portions.map((p, i) => <option key={p.label + i} value={i + 1}>{p.label} ({p.grams} g)</option>)}</select></label>
        <label>Quantity<input type="number" inputMode="decimal" min="0" step="any" required
          disabled={busy} value={quantity} aria-describedby={!validPortion ? 'portion-range' : undefined}
          onChange={e => updateDraft({ quantity: e.target.value })} /></label>
      </div>
      {!validPortion && <p className="muted small" id="portion-range">Enter a quantity above zero and up to {whole.format(maxMealGrams)} g in total.</p>}
      {preview && <div className="portion-preview">
        <p className="muted small">Estimated nutrition for {formatAmount(grams, 'g')}</p>
        <dl>{preview.map(({ total, missing }, i) => <div key={macros[i].label}><dt>{macros[i].label}</dt>
          <dd>{missing ? 'Unknown' : formatAmount(total, macros[i].unit)}</dd></div>)}</dl>
      </div>}
      <div className="btn-row">
        <button className="btn-primary" disabled={busy || !validPortion}>{busy ? 'Adding…' : 'Add to ' + meal.toLowerCase()}</button>
        <button className="btn-ghost" type="button" disabled={busy} onClick={() => {
          updateDraft({ choice: null }); requestAnimationFrame(() => searchInput.current?.focus())
        }}>Choose another food</button>
      </div>
    </form>}
    {!choice && !term && recent.length > 0 && <div className="meal-quick"><p className="muted small">Recent foods and portions</p>
      <div className="meal-quick-list">{recent.map(({ food, grams }) =>
        <button className="btn-ghost sm" type="button" key={JSON.stringify([food.source, food.sourceId])}
          onClick={() => pick(food, [], grams)}>{food.name} · {formatAmount(grams, 'g')} · {sourceName(food)}</button>)}</div>
    </div>}
    {!choice && !term && children}
    {!choice && savedFoods.length > 0 && (term ? <div className="meal-quick-list">{savedFoods.map(preset =>
      <button className="btn-ghost sm" key={preset.id} onClick={() => pick(preset.items[0].food)}>{preset.name} · My food</button>)}</div>
      : <details className="meal-quick"><summary>My saved foods</summary><div className="meal-quick-list">{savedFoods.map(preset =>
        <button className="btn-ghost sm" key={preset.id} onClick={() => pick(preset.items[0].food)}>{preset.name}</button>)}</div></details>)}
    {!choice && term.length >= 2 && (!result ? <p role="status" className="loading-label">Searching foods…</p> : result.error
      ? <p role="alert">{result.error} <button onClick={() => { setSearch(null); setRetry(n => n + 1) }}>Retry search</button></p>
      : <div className="meal-results">{result.foods.map(f => <button key={f.id} onClick={() => pick(catalogueFood(f), f.portions)}>
        {f.name}<small>{[f.brand || f.category, sourceName(f)].filter(Boolean).join(' · ')}</small></button>)}
        {!result.foods.length && <p>{result.live === 'unavailable' ? 'Extended search is unavailable.' : 'No catalogue matches.'} You can add a custom food below.</p>}</div>)}
    <details className="meal-extra"><summary>Barcode or custom food</summary>
      <BarcodeFood pick={pick} disabled={busy} />
      <CustomFood save={save} busy={busy} />
    </details>
  </div>
}

function CustomFood({ save, busy }) {
  async function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const name = data.get('name').trim()
    if (!name) return
    const values = {}
    for (const { codes } of macros) {
      const raw = data.get(codes[0])
      if (raw !== '') values[codes[0]] = Number(raw)
    }
    const food = { name, source: 'My food', sourceId: name, values }
    if (await save('food', name, [{ food, grams: 100 }])) form.reset()
  }
  return <details><summary>Create a custom food</summary><form className="meal-fields" onSubmit={submit}>
    <label>Food name<input name="name" maxLength="100" required /></label>
    <p className="muted small">Enter label values per 100 g. Leave unknown values blank.</p>
    <div className="meal-pair">{macros.map(m => <label key={m.label}>{m.label} ({m.unit})<input type="number" name={m.codes[0]} min="0" step="any" /></label>)}</div>
    <button className="btn-ghost" disabled={busy}>Save custom food</button></form></details>
}

function DailyIntake({ onAdd, busy, entries, targets, date, today, canSetTargets }) {
  const readings = mealTotals(entries)
  const energy = readings[0]
  const knownEnergy = energy.missing === 0
  const balance = targets ? Math.round(targets.calories - energy.total) : 0
  return <section className="card daily-intake" aria-labelledby="daily-intake-title">
    <header className="meal-card-heading">
      <h3 id="daily-intake-title">{date === today ? 'Today’s intake' : 'Daily intake'}</h3>
      <button type="button" className="btn-primary sm" disabled={busy} onClick={onAdd}>Add food</button>
    </header>
    <div className="daily-energy">
      <div><span className="muted small">Calories logged</span>
        <p><strong key={energy.total}>{entries.length > 0 && energy.missing === entries.length ? 'Unknown' : formatAmount(energy.total, 'kcal')}</strong>
          {!knownEnergy && energy.missing < entries.length && <span className="muted small"> · Partial total</span>}</p>
        {!knownEnergy && <p className="muted small">{energy.missing} {energy.missing === 1 ? 'item has' : 'items have'} no calorie data.</p>}
      </div>
      {targets && <div><p><strong>{formatAmount(targets.calories, 'kcal')}</strong> daily target</p>
        {knownEnergy && <p className="muted small">{balance >= 0 ? formatAmount(balance, 'kcal') + ' remaining' : formatAmount(-balance, 'kcal') + ' above target'}</p>}
      </div>}
      {!targets && <p className="muted">Target not set</p>}
      {!targets && canSetTargets && <Link className="btn-ghost sm" to="/onboarding?setup=nutrition">Set daily targets</Link>}
    </div>
    <dl className="nutrition-macros">
      {readings.slice(1).map(({ total, missing }, index) => {
        const label = macros[index + 1].label
        const target = targets?.[label.toLowerCase()]
        const known = !entries.length || missing < entries.length
        return <div key={label}><dt>{label}</dt><dd>
          <strong key={total}>{known ? formatAmount(total, 'g') : 'Unknown'}</strong>{target > 0 && <span className="muted small"> / {formatAmount(target, 'g')}</span>}
          {target > 0 && missing === 0 && <progress aria-label={label + ' target progress'} value={Math.min(total, target)} max={target} />}
          {missing > 0 && known && <small className="muted">Partial total</small>}
        </dd></div>
      })}
    </dl>
    <p className="muted small">Amounts are estimates based on foods logged for this date.</p>
  </section>
}

function DiaryItem({ entry, busy, edit, remove }) {
  const { food, grams } = entry
  const [amount, setAmount] = useState(null)
  const weight = portionGrams(amount)
  const totals = mealTotals([entry])
  const missing = macros.filter((_, i) => totals[i].missing).map(m => m.label.toLowerCase())
  return <div className="meal-line">
    <span>{food.name} · {formatAmount(grams, 'g')}
      <small className="muted">{food.source === 'Open Food Facts' && /^\d{8,14}$/.test(food.sourceId)
        ? <a href={'https://world.openfoodfacts.org/product/' + food.sourceId} target="_blank" rel="noreferrer">Open Food Facts</a>
        : sourceName(food)}</small>
      {missing.length > 0 && <small>Unknown: {missing.join(', ')}</small>}
    </span>
    {amount === null ? <div className="meal-quick-list">
      <button className="btn-ghost sm" disabled={busy} onClick={() => setAmount(String(grams))}>Edit portion</button>
      <button className="amber-link" disabled={busy} aria-label={'Remove ' + food.name} onClick={remove}>Remove</button>
    </div> : <form className="meal-fields" onSubmit={async event => {
      event.preventDefault()
      if (weight && await edit(weight)) setAmount(null)
    }}>
      <label>{food.name} (g)<input type="number" step="any" required max={maxMealGrams} value={amount}
        disabled={busy} onChange={event => setAmount(event.target.value)} /></label>
      {!weight && <small>Enter more than 0 and up to {maxMealGrams} g.</small>}
      <div className="meal-quick-list">
        <button className="btn-primary sm" disabled={busy || !weight}>Save portion</button>
        <button type="button" className="btn-ghost sm" disabled={busy} onClick={() => setAmount(null)}>Cancel</button>
      </div>
    </form>}
  </div>
}

function Day({ planned, clearPlanned, date, today, targets, canSetTargets, draft, updateDraft, busy, setBusy }) {
  const { data } = useAccountData()
  const [diary, setDiary] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [refreshFailed, setRefreshFailed] = useState(false)
  const type = draft.meal ?? 'Breakfast'
  const setType = meal => updateDraft({ meal })
  const [notice, setNotice] = useState('')
  const [previous, setPrevious] = useState([])
  const [recent, setRecent] = useState([])
  const [removed, setRemoved] = useState([])
  const [copies, setCopies] = useState({})
  const pending = useRef(null)
  const lock = useRef(false)
  const searchInput = useRef(null)
  useEffect(() => {
    let active = true
    data.diary(date).then(result => { if (active) setDiary(result) }).catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [data, date, retry])
  useEffect(() => {
    let active = true
    data.diary(shiftDate(date, -1)).then(result => {
      if (active) setPrevious(result.entries.filter(entry => entry.type === 'Breakfast'))
    }).catch(() => {})
    return () => { active = false }
  }, [data, date])
  useEffect(() => {
    let active = true
    data.recentMealFoods(date).then(items => { if (active) setRecent(items) }).catch(() => {})
    return () => { active = false }
  }, [data, date, diary])
  async function mutate(key, action, message) {
    if (lock.current) return false
    lock.current = true
    setBusy(true); setError(''); setNotice('')
    if (pending.current?.key !== key) pending.current = { key, ids: new Map() }
    const id = index => {
      const ids = pending.current.ids
      if (!ids.has(index)) ids.set(index, crypto.randomUUID())
      return ids.get(index)
    }
    try {
      await action(id)
      pending.current = null
      try {
        setDiary(await data.diary(date))
        setRefreshFailed(false)
      } catch {
        setRefreshFailed(true)
      }
      setNotice(message)
      return true
    } catch (err) { setError(err.message); return false }
    finally { lock.current = false; setBusy(false) }
  }
  const addTo = (items, destination, meal, message) => mutate(JSON.stringify(['add', destination, meal, items]), id =>
    data.addMealItems(destination, meal, items.map(({ food, grams }, i) => ({ food, grams, id: id(i) }))), message)
  const add = items => addTo(items, date, type, 'Added to ' + type.toLowerCase() + ' · ' + displayDate(date) + '.')
  const save = (kind, name, items) => mutate(JSON.stringify([kind, name, items]), id =>
    data.saveMealPreset({ id: id(0), kind, name, items }), kind === 'food' ? 'Custom food saved.' : 'Meal saved for reuse.')
  function focusFood() {
    const target = draft.choice ? document.getElementById('diary-portion-title') : searchInput.current
    target?.focus()
  }
  if (!diary) return error ? <ViewStatus kind="error" title="Couldn’t load your food diary" retry={() => { setError(''); setRetry(n => n + 1) }}>{error}</ViewStatus> :
    <Skeleton shape="list" label="Loading meals…" />
  return <>
    {planned?.date === date && <section className="card meal-fields">
      <h3>{planned.name} · One serving</h3>
      <p>{displayDate(date)} · {mealSummary(planned.items)}</p>
      <p className="muted small">{planned.items.map(item => item.food.name + ' ' + formatAmount(item.grams, 'g')).join(' · ')}</p>
      <p>Logs individual ingredients with estimated calories and protein only.</p>
      <label>Meal for this serving<select disabled={busy} value={type} onChange={event => setType(event.target.value)}>
        {mealTypes.map(m => <option key={m}>{m}</option>)}</select></label>
      <div className="meal-quick-list">
        <button className="btn-primary" disabled={busy} onClick={async () => {
          if (await add(planned.items)) clearPlanned()
        }}>Log one serving to {type.toLowerCase()}</button>
        <button className="btn-ghost" disabled={busy} onClick={clearPlanned}>Cancel</button>
      </div>
    </section>}
    <DailyIntake busy={busy} onAdd={focusFood} entries={diary.entries} date={date} today={today} targets={targets} canSetTargets={canSetTargets} />
    {refreshFailed && <p className="notice" role="status">Your change is saved. <button type="button" className="amber-link" disabled={busy} onClick={async () => {
      setBusy(true)
      try { setDiary(await data.diary(date)); setRefreshFailed(false); setError('') }
      catch (err) { setError(err.message) } finally { setBusy(false) }
    }}>Refresh the diary</button> to see it here.</p>}
    <div className="diary-workspace">
    <section className="card meal-fields diary-quick-add" aria-labelledby="food-logging-title">
      <div className="meal-destination"><div><h3 id="food-logging-title">Log food</h3><p className="muted small">{displayDate(date)}</p></div>
        <label>Log to<select value={type} disabled={busy} onChange={e => setType(e.target.value)}>
        {mealTypes.map(m => <option key={m}>{m}</option>)}</select></label></div>
      <FoodPicker custom={diary.presets.filter(p => p.kind === 'food')} recent={recent} add={add}
        busy={busy} meal={type} date={date} draft={draft} updateDraft={updateDraft} searchInput={searchInput} save={save}>
      {diary.presets.some(p => p.kind === 'meal') && <details className="meal-quick">
        <summary>Saved meals</summary>
        <div className="meal-quick-list">{diary.presets.filter(p => p.kind === 'meal').map(p =>
          <button className="btn-ghost sm" type="button" key={p.id} disabled={busy} onClick={() => add(p.items)}>Log {p.name}</button>)}</div>
      </details>}
      </FoodPicker>
      {previous.length > 0 && previous.length <= 100 && <button type="button" className="btn-ghost" disabled={busy} onClick={() => {
        if (diary.entries.some(item => item.type === 'Breakfast') && !window.confirm('Add the previous breakfast to the existing breakfast on this date?')) return
        addTo(previous, date, 'Breakfast', 'Breakfast copied from ' + displayDate(shiftDate(date, -1)) + '.')
      }}>{date === today ? 'Repeat yesterday’s breakfast' : 'Repeat previous day’s breakfast'}</button>}
      {error && <p role="alert" className="error">{error}</p>}
      <p className={notice ? 'notice' : 'count-accessible'} role="status">{notice}</p>
    </section>
    <section className="diary-meals" aria-labelledby="diary-meals-title">
    <h3 id="diary-meals-title">{date === today ? 'Today’s meals' : 'Logged meals'}</h3>
    {!diary.entries.length && <EmptyState action={<button type="button" className="btn-primary" disabled={busy}
      onClick={focusFood}>Log food</button>}>
      No foods logged.
    </EmptyState>}
    {mealTypes.map(m => {
      const items = diary.entries.filter(entry => entry.type === m)
      return <section className="card meal-fields" key={m}>
        <div className="meal-card-heading"><h4>{m}</h4>
          <button type="button" className="btn-ghost sm" disabled={busy} aria-label={'Add food to ' + m.toLowerCase()} onClick={() => {
            setType(m)
            focusFood()
          }}>+ Add food</button></div>
      {!items.length && diary.entries.length > 0 && <p className="muted">No foods logged.</p>}
      {items.length > 0 && <p className="muted small">{mealSummary(items)}</p>}
      {items.map(e => <DiaryItem key={e.id} entry={e} busy={busy}
        edit={grams => mutate('edit' + e.id, () => data.updateMealItem(date, m, e.id, grams), 'Portion updated.')}
        remove={async () => {
          if (await mutate('remove' + e.id, () => data.removeMealItem(date, m, e.id), 'Food removed.')) {
            setRemoved(old => [...old.filter(row => row.id !== e.id), e])
          }
        }} />)}
      {removed.filter(e => e.type === m).map(({ id, food, grams }) => <div key={id} className="meal-line">
        <span>{food.name} removed from {m.toLowerCase()}.</span>
        <button className="amber-link" disabled={busy} onClick={async () => {
          if (await mutate('undo' + id, () => data.addMealItems(date, m, [{ id, food, grams }]), 'Food restored.')) {
            setRemoved(old => old.filter(row => row.id !== id))
          }
        }}>Undo</button>
      </div>)}
      {!!items.length && <details className="meal-quick"><summary>Copy {m.toLowerCase()} to another day</summary>
        <form className="meal-fields" onSubmit={event => {
          event.preventDefault()
          const target = copies[m]
          if (target && target !== date && target <= today && items.length <= 100 &&
            window.confirm('Add ' + items.length + ' items to ' + m.toLowerCase() + ' on ' + displayDate(target) + '? Existing items will remain.')) {
            addTo(items, target, m, m + ' copied to ' + displayDate(target) + '.')
          }
        }}>
          <label>Destination date<input type="date" required max={today} value={copies[m] ?? ''}
            onChange={event => setCopies(state => ({ ...state, [m]: event.target.value }))} /></label>
          <button className="btn-ghost" disabled={busy || !copies[m] || copies[m] === date}>Copy meal</button>
        </form>
      </details>}
      {items.length > 0 && items.length <= 100 && <details className="meal-quick"><summary>Save {m.toLowerCase()} for reuse</summary>
      <form className="meal-fields" onSubmit={async e => {
        e.preventDefault()
        const form = e.currentTarget
        const name = new FormData(form).get('name').trim()
        if (name && await save('meal', name, items.map(({ food, grams }) => ({ food, grams })))) form.reset()
      }}><label>Meal name<input name="name" maxLength="100" required /></label>
        <button className="btn-ghost" disabled={busy}>Save meal</button></form></details>}
    </section>})}
    </section>
    </div>
    <DailyNutrients entries={diary.entries} />
  </>
}

export default function MealDiary({ planned, clearPlanned, targets, canSetTargets }) {
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  const diary = useRef(null)
  const [today] = useLocalDate()
  const [busy, setBusy] = useState(false)
  const [switchTo, setSwitchTo] = useState('')
  const draftKey = 'gf-food-drafts-' + (user?.id ?? 'guest')
  const [drafts, setDrafts] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey)) ?? {} }
    catch { return {} }
  })
  useEffect(() => {
    try { sessionStorage.setItem(draftKey, JSON.stringify(drafts)) } catch {}
  }, [draftKey, drafts])
  const requested = params.get('date') ?? ''
  const date = requested <= today && validDateKey(requested) ? requested : today
  const draft = drafts[date] ?? {}
  const updateDraft = patch => setDrafts(current => ({ ...current, [date]: { ...current[date], ...patch } }))
  function switchDate(nextDate, action = 'keep') {
    if (busy || !nextDate || nextDate === date || nextDate > today) return
    if (action !== 'keep') setDrafts(current => {
      const next = { ...current, [date]: { meal: draft.meal } }
      if (action === 'move' && !current[nextDate]?.choice) next[nextDate] = draft
      return next
    })
    setParams(current => {
      const next = new URLSearchParams(current)
      if (nextDate === today) next.delete('date')
      else next.set('date', nextDate)
      return next
    }, { replace: true })
    setSwitchTo('')
  }
  const jumpToDiary = params.get('view') === 'diary'
  useEffect(() => {
    if (jumpToDiary) diary.current?.focus()
  }, [jumpToDiary])
  return <section className="meal-diary" ref={diary} tabIndex={-1} aria-labelledby="meal-diary-title">
    <div className="meal-card-heading"><h2 id="meal-diary-title">Food diary</h2><label>Diary date<input type="date" value={date} max={today} disabled={busy}
      onChange={e => {
        const next = e.target.value
        if (!next || next === date || next > today) return
        if (draft.choice) setSwitchTo(next)
        else switchDate(next)
      }} /></label></div>
    <Day planned={planned} clearPlanned={clearPlanned} key={date} date={date} today={today} targets={targets} canSetTargets={canSetTargets}
      draft={draft} updateDraft={updateDraft} busy={busy} setBusy={setBusy} />
    <Modal open={Boolean(switchTo)} titleId="diary-switch-title" descriptionId="diary-switch-copy" onClose={() => setSwitchTo('')}>
      <h2 id="diary-switch-title">Change diary date?</h2>
      <p id="diary-switch-copy">Your portion for <strong>{draft.choice?.food.name}</strong> is a draft on {displayDate(date)}.
        {switchTo && <> You’re opening {displayDate(switchTo)}.</>} {drafts[switchTo]?.choice && ' That date already has a portion draft.'}</p>
      <div className="stack">
        <button className="btn-primary" type="button" onClick={() => switchDate(switchTo)}>Keep draft on original date</button>
        {!drafts[switchTo]?.choice && <button className="btn-ghost" type="button" onClick={() => switchDate(switchTo, 'move')}>Move draft to new date</button>}
        <button className="btn-ghost is-destructive" type="button" onClick={() => switchDate(switchTo, 'discard')}>Discard draft and change date</button>
        <button className="btn-ghost" type="button" onClick={() => setSwitchTo('')}>Cancel</button>
      </div>
    </Modal>
  </section>
}
