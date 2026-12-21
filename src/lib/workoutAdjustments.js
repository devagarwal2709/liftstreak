import { legacyWorkout, workoutComplete, workoutReplacement } from './workoutPlan.js'

export function adjustWorkout(session, sets, action, profile) {
  const prescription = session.prescription ?? legacyWorkout
  const { skipped, endedEarly = false } = session
  const { exercises } = prescription
  if (action.type === 'resume') {
    if (!prescription.skipReason) return {prescription,skipped:false,endedEarly:false}
    const restored={...prescription}
    delete restored.skipReason
    return {prescription:restored,skipped:false,endedEarly:false}
  }
  if (endedEarly) return { error: 'Resume this workout before changing it.' }
  if (action.type === 'finish') {
    const done = (slug, number) => sets.some(set => set.exerciseSlug === slug && set.setNumber === number && set.done)
    if (skipped || !exercises.some(ex => !ex.timed && sets.some(set => set.exerciseSlug === ex.id && set.done)) ||
      workoutComplete(prescription, done)) return { error: 'Finish early is available after logging at least one working set.' }
    return { prescription, skipped, endedEarly: true }
  }
  if (action.type === 'skip') {
    const complete = workoutComplete(prescription, (slug, number) =>
      sets.some(set => set.exerciseSlug === slug && set.setNumber === number && set.done))
    if (!skipped && complete) return { error: 'This workout is already complete.' }
    return { prescription: action.reason ? {...prescription,skipReason:action.reason} : prescription, skipped: true }
  }
  if (skipped) return { error: 'Resume this workout before changing it.' }
  if (action.type === 'shorten') {
    if (prescription.shortened) return { prescription, skipped }
    const shorter = exercises.map(exercise => {
      if (exercise.timed) return exercise
      const logged = sets.reduce((highest, set) => set.done && set.exerciseSlug === exercise.id
        ? Math.max(highest, set.setNumber) : highest, 0)
      return { ...exercise, sets: Math.max(1, logged, exercise.sets - 1) }
    })
    if (shorter.every((exercise, index) => exercise.sets === exercises[index].sets)) {
      return { error: 'There are no remaining sets to remove.' }
    }
    return { prescription: { ...prescription, exercises: shorter, shortened: true }, skipped }
  }
  const original = exercises.find(exercise => exercise.id === action.from)
  if (!original || original.timed) return { error: 'Choose an exercise from this workout.' }
  if (exercises.some(exercise => exercise.id === action.to)) return { error: 'This exercise is already in your workout.' }
  const replacement = workoutReplacement(original, action.to, profile)
  if (!replacement) return { error: 'This alternative does not fit your current workout preferences.' }
  const swapPreference = action.scope === 'future' || action.scope === 'both' ? { [original.id]: replacement.id } : null
  if (swapPreference) {
    for (const [source, target] of Object.entries(profile.exerciseSwaps ?? {})) {
      if (target === original.id) swapPreference[source] = replacement.id
    }
  }
  if (action.scope === 'future') return { prescription, skipped, swapPreference }
  const kept = Math.max(0, ...sets.filter(set => set.exerciseSlug === original.id && set.done).map(set => set.setNumber))
  if (kept >= original.sets) return { error: 'There are no remaining sets of this exercise to swap.' }
  if (kept && exercises.length >= 8) return { error: 'This workout already has eight exercises. You can still save a swap for future workouts.' }
  replacement.sets = original.sets - kept
  return { prescription: {
    ...prescription, exercises: exercises.flatMap(exercise => exercise.id !== original.id ? [exercise] :
      kept ? [{ ...original, sets: kept, swapAdjusted: true }, { ...replacement, swapAdjusted: true }] : [replacement]),
  }, skipped, swapPreference }
}
