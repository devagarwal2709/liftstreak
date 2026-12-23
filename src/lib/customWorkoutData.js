import { validDateKey } from './displayDate.js'

const prefix = 'gf_custom_workout_'
export const customDraftKey = owner => 'gf-routine-draft-' + owner

export function readCustomDraft(owner) {
  try { return JSON.parse(sessionStorage.getItem(customDraftKey(owner))) }
  catch { return null }
}

export function appendWorkoutExercise(exercises, exercise) {
  if (exercises.some(item => item.slug === exercise.slug)) return exercises
  if (exercises.length >= 40) throw new Error('This workout already has 40 exercises.')
  return [...exercises, exercise]
}

// Mirror the custom-workout API without loading its server schema into the app.
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
const modes = { reps: ['reps'], weight: ['reps', 'weightKg'], time: ['seconds'], distance: ['seconds', 'distanceKm'] }
const metricKeys = ['reps', 'weightKg', 'seconds', 'distanceKm']

export function movementMetrics(value) {
  return Array.isArray(value?.metrics) && value.metrics.length
    ? value.metrics
    : modes[value?.mode] ?? ['reps']
}

function movement(value) {
  return object(value) && text(value.slug, 200) && text(value.name, 100) &&
    typeof value.mode === 'string' && Object.hasOwn(modes, value.mode) &&
    (value.metrics === undefined || (Array.isArray(value.metrics) && value.metrics.length >= 1 && value.metrics.length <= 4 &&
      value.metrics.every(key => metricKeys.includes(key)))) &&
    (value.primary === undefined || (Array.isArray(value.primary) && value.primary.length <= 12 &&
      value.primary.every(label => text(label, 60))))
}

function validEntry(row, key) {
  if (!object(row) || !uuid(row.id) || key !== prefix + row.id || typeof row.date !== 'string' ||
      !validDateKey(row.date) || !object(row.payload)) return false
  const p = row.payload
  switch (row.kind) {
    case 'movement': return movement(p)
    case 'routine': return text(p.name, 100) && Array.isArray(p.exercises) &&
      p.exercises.length > 0 && p.exercises.length <= 40 && p.exercises.every(movement)
    case 'credit': return uuid(p.sessionId)
    case 'set': {
      if (!uuid(p.sessionId) || !text(p.sessionName, 100) || !movement(p.exercise) ||
          !Number.isSafeInteger(p.loggedAt) || p.loggedAt < 0) return false
      const checks = {
        reps: Number.isInteger(p.reps) && p.reps >= 1 && p.reps <= 10000,
        weightKg: Number.isFinite(p.weightKg) && p.weightKg >= 0 && p.weightKg <= 2000,
        seconds: Number.isInteger(p.seconds) && p.seconds >= 1 && p.seconds <= 86400,
        distanceKm: Number.isFinite(p.distanceKm) && p.distanceKm > 0 && p.distanceKm <= 1000,
      }
      const expected = movementMetrics(p.exercise)
      return Object.keys(checks).every(field => expected.includes(field) ? checks[field] : !(field in p))
    }
    default: return false
  }
}

function readEntry(key) {
  try {
    const row = JSON.parse(localStorage.getItem(key))
    return validEntry(row, key) ? row : null
  } catch { return null }
}

export function guestCustomEntries() {
  const keys = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(prefix)) keys.push(key)
  }
  return keys.map(readEntry).filter(Boolean)
}

export const guestCustom = {
  async listCustom(kind, from, to) {
    return guestCustomEntries().filter(row => row.kind === kind && (!from || row.date >= from && row.date <= to))
  },
  async editCustom(row) {
    if(!localStorage.getItem(prefix+row.id)) throw new Error('This record was already removed.')
    return this.saveCustom(row)
  },
  async addRoutineExercise(row, exercise) {
    const saved = readEntry(prefix + row.id)
    if (saved?.kind !== 'routine') throw new Error('This routine was already removed.')
    return this.saveCustom({
      ...saved, payload: { ...saved.payload, exercises: appendWorkoutExercise(saved.payload.exercises, exercise) },
    })
  },
  async resetCustom(date,sessionId,count) {
    const rows=guestCustomEntries().filter(row=>row.date===date && row.payload.sessionId===sessionId)
    if(rows.filter(row=>row.kind==='set').length!==count) throw new Error('The workout changed. Refresh before resetting.')
    for(const row of rows) localStorage.removeItem(prefix+row.id)
    return {removed:rows}
  },
  async removeCustom(row) { localStorage.removeItem(prefix+row.id) },
  async saveCustom(row) {
    if(row.kind==='credit'){
      const entries=guestCustomEntries().filter(entry=>entry.date===row.date)
      const credited=entries.find(entry=>entry.kind==='credit' && entry.id!==row.id &&
        entries.some(set=>set.kind==='set' && set.payload.sessionId===entry.payload.sessionId))
      if(credited) throw new Error('Another custom workout already counts for this date.')
    }
    localStorage.setItem(prefix + row.id, JSON.stringify(row))
    return row
  },
}
