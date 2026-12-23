// A custom set keeps the exercise details that were saved when it was logged.
export function customSessions(rows) {
  const groups = new Map()
  const keyFor = row => row.date + ':' + row.payload.sessionId
  const credits = new Set(rows.filter(row => row.kind === 'credit').map(keyFor))
  const sets = rows.filter(row => row.kind === 'set').sort((a,b) => a.payload.loggedAt - b.payload.loggedAt)
  for (const row of sets) {
    const { payload } = row
    const key = keyFor(row)
    const session = groups.get(key) ?? {
      id: payload.sessionId, date: row.date, custom: true, completed: credits.has(key),
      prescription: { name: payload.sessionName, exercises: [] }, sets: [],
    }
    let exercise = session.prescription.exercises.find(item => item.id === payload.exercise.slug)
    if (!exercise) {
      const { slug, name, mode, metrics, primary } = payload.exercise
      exercise = { id: slug, name, mode, ...(metrics ? { metrics } : {}), primary, sets: 0 }
      session.prescription.exercises.push(exercise)
    }
    exercise.sets++
    session.sets.push({
      ...payload, id: row.id, done: true, exerciseSlug: exercise.id, setNumber: exercise.sets,
      weightKg: payload.weightKg ?? null, reps: payload.reps ?? null,
    })
    groups.set(key,session)
  }
  return [...groups.values()]
}

// Extra workouts contribute sets and records. Only an explicit substitution changes attendance.
export function combineDays(scheduled, custom) {
  const days = new Map(scheduled.map(session => [session.date,{...session}]))
  for (const session of custom) {
    if (!session.completed) continue
    const day = days.get(session.date) ?? {date: session.date}
    if (!day.completed) day.customSessionId = session.id
    day.completed = true
    day.skipped = false
    if (day.endedEarly) day.endedEarly = false
    days.set(session.date,day)
  }
  return [...days.values()]
}
