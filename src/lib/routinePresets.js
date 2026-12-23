import { legacyWorkout, plannedExercises } from './workoutPlan.js'
import { trackingMode } from './exerciseTracking.js'

export const beginnerRoutines = [
  { name: 'Bodyweight basics', equipment: 'No equipment', exercises: [
    { slug: 'Bodyweight_Squat', name: 'Bodyweight Squat', mode: 'reps' },
    { slug: 'Pushups', name: 'Pushups', mode: 'reps' },
    { slug: 'Plank', name: 'Plank', mode: 'time' },
  ] },
  { name: 'Dumbbell basics', equipment: 'Dumbbells and a bench', exercises: [
    { slug: 'Dumbbell_Squat', name: 'Dumbbell Squat', mode: 'weight' },
    { slug: 'Dumbbell_Bench_Press', name: 'Dumbbell Bench Press', mode: 'weight' },
    { slug: 'One-Arm_Dumbbell_Row', name: 'One-Arm Dumbbell Row', mode: 'weight' },
  ] },
]

export function routineFromHistory(day) {
  return { name: day.name.slice(0, 100), exercises: day.lifts.map(lift => {
    const first = lift.sets[0]
    if (first.exercise) return first.exercise
    const known = plannedExercises.get(lift.id)
    return {
      slug: lift.id, name: lift.name,
      mode: known ? trackingMode(known) : lift.sets.some(set => set.weightKg != null) ? 'weight' : 'reps',
      ...(known?.primary?.length ? { primary: known.primary } : {}),
    }
  }) }
}

export function previousExerciseResults(scheduled, custom) {
  const result = new Map()
  function remember(id, date, set, mode, order) {
    const key = id + ':' + mode
    const previous = result.get(key)
    if (!previous || date > previous.date || (date === previous.date && order > previous.order)) {
      result.set(key, { date, order, set })
    }
  }
  for (const session of scheduled) {
    for (const exercise of (session.prescription ?? legacyWorkout).exercises) {
      if (exercise.timed) continue
      const lift = plannedExercises.get(exercise.id)
      for (const set of session.sets) {
        if (!set.done || set.exerciseSlug !== exercise.id || !set.reps) continue
        const mode = lift ? trackingMode(lift) : set.weightKg == null ? 'reps' : 'weight'
        remember(exercise.id, session.date, set, mode, set.setNumber)
      }
    }
  }
  for (const { date, payload } of custom) remember(payload.exercise.slug, date, payload, payload.exercise.mode, payload.loggedAt)
  return result
}

export function routineLastUsed(routines, customEntries) {
  const byName = new Map()
  for (const row of customEntries) {
    if (row.kind !== 'set') continue
    const key = (row.payload?.sessionName || '').trim().toLowerCase()
    if (!key) continue
    const prev = byName.get(key)
    if (!prev || row.date > prev) byName.set(key, row.date)
  }
  return new Map(routines.map(r => [r.id, byName.get((r.payload?.name || '').trim().toLowerCase()) ?? null]))
}

export function exerciseHistorySnapshot(slug, scheduled, custom) {
  const entries = []
  for (const session of scheduled) {
    for (const set of session.sets ?? []) {
      if (!set.done || set.exerciseSlug !== slug) continue
      entries.push({ date: session.date, order: set.setNumber ?? 0, reps: set.reps, weightKg: set.weightKg, seconds: set.seconds, distanceKm: set.distanceKm })
    }
  }
  for (const row of custom) {
    if (row.kind !== 'set' || row.payload?.exercise?.slug !== slug) continue
    const p = row.payload
    entries.push({ date: row.date, order: p.loggedAt ?? 0, reps: p.reps, weightKg: p.weightKg, seconds: p.seconds, distanceKm: p.distanceKm })
  }
  entries.sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
  const pr = { weightKg: null, reps: null, seconds: null, distanceKm: null }
  for (const e of entries) {
    if (Number.isFinite(e.weightKg) && (pr.weightKg === null || e.weightKg > pr.weightKg)) pr.weightKg = e.weightKg
    if (Number.isFinite(e.reps) && (pr.reps === null || e.reps > pr.reps)) pr.reps = e.reps
    if (Number.isFinite(e.seconds) && (pr.seconds === null || e.seconds > pr.seconds)) pr.seconds = e.seconds
    if (Number.isFinite(e.distanceKm) && (pr.distanceKm === null || e.distanceKm > pr.distanceKm)) pr.distanceKm = e.distanceKm
  }
  return { recent: entries.slice(0, 5), pr }
}