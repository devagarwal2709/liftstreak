import { dayIndex, legacyWorkout, plannedExercises, scheduledSessionStatus, workoutComplete } from './workoutPlan.js'
import { dateKey } from './storage.js'

function shiftDay(key, days) {
  const date = new Date(key + 'T12:00:00')
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function monday(date) {
  return shiftDay(date, -((new Date(date + 'T12:00:00').getDay() + 6) % 7))
}

export function historyRange(today, page) {
  const from = shiftDay(monday(today), -21 - page * 28)
  return { from, to: page ? shiftDay(from, 27) : today }
}

export function calendarStatus(date, { today, start, schedule, change, planned, currentPlan, entries }) {
  if (entries.some(entry => ['Completed', 'Counts toward schedule'].includes(entry.status))) return 'Completed'
  if (entries.some(entry => entry.status === 'Skipped') || change?.kind === 'skip') return 'Skipped'
  if (change) return 'Adjusted'
  if (entries.some(entry => entry.status === 'Finished early')) return 'Finished early'
  if (entries.some(entry => entry.status === 'In progress')) return 'In progress'
  if (date >= today) {
    if (planned) return 'Planned'
    if (entries.some(entry => entry.lifts.length)) return 'Logged'
    return currentPlan ? 'Rest' : 'No record'
  }
  if (schedule && (!start || date >= start)) {
    if (planned || schedule.weekdays.includes(dayIndex(date))) return 'Missed'
    if (!entries.some(entry => entry.lifts.length)) return 'Rest'
  }
  return entries.some(entry => entry.lifts.length) ? 'Logged' : 'No record'
}

export function summarizeHistory(sessions) {
  const trends = new Map()
  const weeks = new Map()
  const days = []
  for (const session of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    const plan = session.prescription ?? legacyWorkout
    const logged = session.sets.filter(set => set.done)
    const lifts = []
    for (const exercise of plan.exercises.filter(ex => !ex.timed)) {
      const sets = logged.filter(set => set.exerciseSlug === exercise.id).sort((a, b) => a.setNumber - b.setNumber)
      if (!sets.length) continue
      lifts.push({ id: exercise.id, name: exercise.name, sets })
      const trend = trends.get(exercise.id) ?? { name: exercise.name, points: [] }
      const best = field => {
        const values = sets.map(set => set[field]).filter(Number.isFinite)
        return values.length ? Math.max(...values) : null
      }
      let point = trend.points.at(-1)
      if (point?.date !== session.date) {
        point = { date: session.date, weight: null, reps: null }
        trend.points.push(point)
      }
      for (const [key,field] of [['weight','weightKg'],['reps','reps'],['seconds','seconds'],['distance','distanceKm']]) {
        const value = best(field)
        if (value !== null) point[key] = Math.max(point[key] ?? 0,value)
      }
      trends.set(exercise.id, trend)
      const week = monday(session.date)
      const volume = weeks.get(week) ?? new Map()
      for (const muscle of plannedExercises.get(exercise.id)?.primary ?? exercise.primary ?? [exercise.muscles || 'Unspecified muscle']) {
        volume.set(muscle, (volume.get(muscle) ?? 0) + sets.length)
      }
      weeks.set(week, volume)
    }
    const complete = workoutComplete(plan, (id, n) => logged.some(set => set.exerciseSlug === id && set.setNumber === n))
    const partial = Boolean(session.endedEarly || session.endedEarlyAt)
    const status = session.custom ? (session.completed ? 'Counts toward schedule' : 'Custom workout')
      : scheduledSessionStatus({ ...session, completed: complete, started: Boolean(session.startedAt || logged.length) }) ?? 'No sets logged'
    const total = session.custom ? null : plan.exercises.filter(ex => !ex.timed).reduce((sum, ex) => sum + ex.sets, 0)
    days.unshift({ id:session.id || session.date,custom:session.custom,date: session.date, name: plan.name, status, lifts, total, partial })
  }
  return { days, trends, weeks }
}

export const calendarMarks = { Completed: '✓', 'In progress': 'I', 'Finished early': 'F', Planned: '●', Missed: '!', Rest: '–',
  Logged: 'L', Skipped: 'S', Adjusted: 'A', 'No record': '·' }
