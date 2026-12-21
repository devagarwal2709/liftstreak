import { afterEach, expect, it, vi } from 'vitest'
import { cacheWorkoutProfile, readWorkoutProfile } from './offlineWorkout.js'
import { appendWorkoutExercise, guestCustomEntries } from './customWorkoutData.js'

it('adds a movement without changing the source routine or duplicating a slug', () => {
  const existing = [{ slug: 'Plank', name: 'Plank', mode: 'time' }]
  const squat = { slug: 'Barbell_Squat', name: 'Barbell squat', mode: 'weight' }
  const updated = appendWorkoutExercise(existing, squat)
  expect(existing).toHaveLength(1)
  expect(updated).toEqual([...existing, squat])
  expect(appendWorkoutExercise(updated, { ...squat, mode: 'reps' })).toBe(updated)
})

it('rejects an additional movement when a routine is full', () => {
  const full = Array.from({ length: 40 }, (_, index) => ({ slug: 'exercise-' + index }))
  expect(() => appendWorkoutExercise(full, { slug: 'Plank' })).toThrow('40 exercises')
  expect(appendWorkoutExercise(full, full[0])).toBe(full)
})

function storage(name) {
  const rows = new Map()
  vi.stubGlobal(name, {
    get length() { return rows.size },
    key: index => [...rows.keys()][index],
    getItem: key => rows.get(key) ?? null,
    setItem: (key, value) => rows.set(key, value),
    removeItem: key => rows.delete(key),
  })
  return rows
}
afterEach(() => vi.unstubAllGlobals())

const exercise = { slug: 'Pushups', name: 'Push-ups', mode: 'reps' }
const sessionId = '0544c789-bf42-4708-9420-f069f44fb3b7'
const set = { sessionId, sessionName: 'Monday', exercise, loggedAt: 123, reps: 8 }
const entry = (kind, payload) => ({ id: crypto.randomUUID(), date: '2026-12-01', kind, payload })
const key = row => 'gf_custom_workout_' + row.id

it('keeps every valid record around a damaged one and leaves storage intact', () => {
  const rows = storage('localStorage')
  expect(guestCustomEntries()).toEqual([])
  const good = [entry('movement', exercise), entry('credit', { sessionId }),
    entry('routine', { name: 'A', exercises: [exercise] }), entry('set', set)]
  rows.set(key(good[0]), JSON.stringify(good[0]))
  rows.set('gf_custom_workout_bad', '{')
  for (const row of good.slice(1)) rows.set(key(row), JSON.stringify(row))
  expect(guestCustomEntries()).toEqual(good)
  expect(rows.size).toBe(5)
})

it('ignores malformed fields, unknown kinds, inconsistent ids and broken measurements', () => {
  const rows = storage('localStorage')
  const bad = [null, [], 42, {}, entry('other', set), entry('set'), entry('set', null),
    entry('credit', { sessionId: ' ' }), entry('routine', { name: 'A', exercises: [null] }),
    entry('movement', { ...exercise, mode: 'unknown' }), entry('set', { ...set, exercise: {} }),
    entry('set', { ...set, seconds: 10 }), entry('set', { ...set, reps: -1 }),
    { ...entry('set', set), date: '2026-02-30' }, { ...entry('set', set), id: '' }]
  bad.forEach((row, i) => rows.set(key(row ?? { id: i }), JSON.stringify(row)))
  rows.set(key(entry('set', set)), JSON.stringify(entry('set', set)))
  expect(guestCustomEntries()).toEqual([])
})

const profile = { unit: 'kg', days: '4', experience: 'never', goal: 'build_muscle', equipment: 'full_gym', planStartDate: '2026-10-12' }
it('only restores the matching owner and workout fields', () => {
  storage('sessionStorage')
  cacheWorkoutProfile('a', { ...profile, privateNote: 'hidden' })
  expect(readWorkoutProfile('b')).toBeNull()
  expect(readWorkoutProfile('a')).toEqual(profile)
})
it('discards invalid cached profiles and tolerates unavailable storage', () => {
  const rows = storage('sessionStorage')
  for (const value of ['{', 'null', '{"owner":"a"}', JSON.stringify({ ...profile, owner: 'a', days: '9' })]) {
    rows.set('gf-offline-workout-profile', value)
    expect(readWorkoutProfile('a')).toBeNull()
    expect(rows.size).toBe(0)
  }
  vi.stubGlobal('sessionStorage', undefined)
  expect(readWorkoutProfile('a')).toBeNull()
})
