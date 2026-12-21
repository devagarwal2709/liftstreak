import { legacyWorkout } from './workoutPlan.js'

const DAY_MS = 86_400_000
const dateDays = date => Date.parse(date + 'T00:00:00Z') / DAY_MS
const roundLoad = weight => Math.round(weight * 4) / 4
export const progressWindow = date => new Date((dateDays(date) - 84) * DAY_MS).toISOString().slice(0, 10)

function measured(set) {
  return set.timed || ['time', 'distance'].includes(set.tracking) || set.seconds != null || set.distanceKm != null
}

export function bestRepsByLoad(records) {
  const byExercise = Object.create(null)
  for (const record of records) {
    if (measured(record)) continue
    const { exerciseSlug, weightKg, reps } = record
    const count = Number.isInteger(reps) && reps > 0 ? reps : 0
    if (weightKg === null && count === 0) continue
    const loads = byExercise[exerciseSlug] ??= {}
    const load = String(weightKg)
    loads[load] = Math.max(loads[load] ?? 0, count)
  }
  return byExercise
}

export function personalRecords(sets, previous = {}) {
  const byLoad = { ...previous }
  let heaviest = Object.keys(byLoad).reduce((best, load) => load === 'null' ? best : Math.max(best, Number(load)), -1)
  return sets.map(({ done, weight, reps }) => {
    if (!done || !Number.isInteger(reps) || reps < 1) return ''
    const load = String(weight)
    const best = byLoad[load]
    const heavier = weight !== null && weight > heaviest
    const result = heavier && heaviest >= 0 ? 'Weight PR' : best && reps > best ? 'Rep PR' : ''
    if (heavier) heaviest = weight
    byLoad[load] = Math.max(best ?? 0, reps)
    return result
  })
}

function attempt(session, slug) {
  const planned = (session.prescription ?? legacyWorkout).exercises.find(exercise => exercise.id === slug)
  if (!planned || measured(planned) || planned.swapAdjusted || session.prescription?.makeupFrom) return null
  const sets = session.sets.filter(set => set.exerciseSlug === slug && set.done)
  if (!sets.length || sets.some(set => measured(set) || !Number.isInteger(set.reps) || set.reps < 1)) return null
  const weight = sets[0].weightKg
  if (weight !== null && (!Number.isFinite(weight) || weight <= 0)) return null
  if (!sets.every(set => set.weightKg === weight)) return null
  const complete = !session.endedEarly && !session.endedEarlyAt && !session.prescription?.shortened &&
    sets.length === planned.sets && new Set(sets.map(set => set.setNumber)).size === planned.sets &&
    sets.every(set => Number.isInteger(set.setNumber) && set.setNumber >= 1 && set.setNumber <= planned.sets)
  const top = Number(planned.repRange?.match(/\d+$/)?.[0] ?? planned.reps)
  if (!(planned.reps > 0 && top >= planned.reps)) return null
  const highEffort = sets.some(set => set.rpe > 8)
  return {
    date: session.date, weight, complete, highEffort, top, min: planned.reps, count: planned.sets,
    missed: complete && sets.some(set => set.reps < planned.reps),
    advance: complete && !highEffort && sets.every(set => set.reps >= top),
  }
}

function repSuggestion(last, previous, scheduled) {
  const advice = (kind, reason) => ({ mode: 'reps', kind, weightKg: null, reason })
  const comparable = previous?.weight === null && previous.complete && previous.count === last.count &&
    previous.min === last.min && previous.top === last.top
  if (comparable && last.missed && previous.missed)
    return advice('deload', 'You missed the target twice. Consider an easier variation or fewer sets.')
  if (scheduled) return advice('deload', 'Lighter week. Keep this variation and reduce the number of reps if needed.')
  if (!last.complete) return advice('repeat', 'Repeat this variation and complete the planned sets before progressing.')
  if (last.missed) return advice('repeat', 'Repeat this variation and aim for ' + last.min + ' reps per set.')
  if (last.highEffort) return advice('repeat', 'Your last session took high effort. Repeat this variation before adding reps.')
  if (last.advance && comparable && previous.advance)
    return advice('increase', 'You hit the upper target twice. Consider a harder verified variation if you feel ready.')
  if (last.advance) return advice('repeat', 'Repeat ' + last.top + ' reps on every set to confirm you’re ready to progress.')
  return advice('repeat', 'Add one rep at a time toward ' + last.top + ' reps per set.')
}

function suggestion(last, previous, before, planStartDate) {
  if (!last) return null
  const planDays = dateDays(before) - dateDays(planStartDate)
  const scheduled = planDays >= 35 && planDays % 42 >= 35
  if (last.weight === null) return repSuggestion(last, previous, scheduled)
  const sameDeloadWeek = scheduled && dateDays(before) - dateDays(last.date) <= planDays % 42 - 35
  if (sameDeloadWeek) {
    return { kind: 'deload', weightKg: last.weight, reason: 'This is a scheduled lighter week. Stay at the last load if it felt manageable.' }
  }
  const stalled = last.missed && previous?.missed && previous.weight === last.weight
  if (scheduled || stalled) {
    const reduced = roundLoad(last.weight * 0.9)
    return {
      kind: 'deload', weightKg: reduced > 0 && reduced < last.weight ? reduced : last.weight * 0.9,
      reason: scheduled ? 'Your plan schedules a lighter session every sixth week.' :
        'You fell short of the rep target twice at this weight. Try a lighter session.',
    }
  }
  if (last.advance) {
    const increment = Math.min(2.5, Math.max(0.25, roundLoad(last.weight * 0.025)))
    return {
      kind: 'increase', weightKg: Number((last.weight + increment).toFixed(3)),
      reason: 'You reached the top of the rep range on every set last time. If you have a small enough weight increase, try it at the bottom of the range.',
    }
  }
  return {
    kind: 'repeat', weightKg: last.weight,
    reason: last.highEffort ? 'Your last session took high effort. Repeat this weight before adding load.' :
      'Start with your last working weight. Build toward the top of the rep range before adding load.',
  }
}

export function workoutProgress(slugs, sessions, records, before, planStartDate, custom = []) {
  const ordered = sessions.filter(session => !session.skipped && session.date < before)
    .sort((a, b) => b.date.localeCompare(a.date))
  const previous = bestRepsByLoad(records)
  const bests = new Map()
  for (const set of records) {
    const best = bests.get(set.exerciseSlug) ?? {}
    for (const [key, field] of [['weight', 'weightKg'], ['reps', 'reps'], ['seconds', 'seconds'], ['distance', 'distanceKm']]) {
      if (Number.isFinite(set[field]) && (best[key] === undefined || set[field] > best[key])) best[key] = set[field]
    }
    bests.set(set.exerciseSlug, best)
  }
  const recent = [...ordered, ...custom].sort((a, b) => b.date.localeCompare(a.date))
  return Object.fromEntries(slugs.map(slug => {
    const efforts = ordered.map(session => attempt(session, slug)).filter(Boolean)
    const lastSession = recent.find(session => session.sets.some(set => set.exerciseSlug === slug && set.done && !measured(set) && set.reps > 0))
    const last = lastSession?.sets.filter(set => set.exerciseSlug === slug && set.done && !measured(set) && set.reps > 0)
      .sort((a, b) => b.setNumber - a.setNumber)[0]
    const advice = suggestion(efforts[0], efforts[1], before, planStartDate)
    if (advice && advice.weightKg !== null) advice.mode = 'load'
    return [slug, { suggestion: advice, previous: previous[slug] ?? {},
      suggestionBasis: efforts[0] ? { date: efforts[0].date, weight: efforts[0].weight } : null,
      lastSet: last ? { reps: last.reps, weight: last.weightKg, rpe: last.rpe ?? null, date: lastSession.date, setNumber: last.setNumber } : null,
      bests: bests.get(slug) ?? {} }]
  }))
}
