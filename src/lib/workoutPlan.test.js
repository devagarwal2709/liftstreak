import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  dayIndex, durationChanges, generatePlan, legacyWorkout, plannedExercises, planInputs, scheduledWorkout,
  workoutAlternatives, workoutComplete,
} from './workoutPlan.js'

const profile = { days: '3', goal: 'build_muscle', experience: 'never', equipment: 'full_gym', sessionMinutes: 45 }
const planFor = (changes, favourites) => generatePlan(planInputs({ ...profile, ...changes }, favourites))

describe('workout plans', () => {
  it('uses verified slugs, names and equipment from the exercise library', () => {
    const library = new Map(JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url)))
      .map(exercise => [exercise.slug, exercise]))
    expect(plannedExercises.size).toBeGreaterThanOrEqual(60)
    for (const exercise of plannedExercises.values()) {
      expect(library.get(exercise.slug)).toMatchObject({
        name: exercise.name, equipment: exercise.equipment, level: exercise.level, primary: exercise.primary,
      })
    }
  })

  it.each(['3', '4', '5', '6'])('keeps the requested %s training days and uses floor movements for bodyweight', days => {
    const plan = planFor({ days, equipment: 'bodyweight' }, ['Barbell_Squat', 'Pullups', 'Incline_Push-Up'])
    expect(plan.days.filter(day => day.exercises.length)).toHaveLength(Number(days))
    for (const exercise of plan.days.flatMap(day => day.exercises)) {
      expect(['none', 'body only']).toContain(exercise.equipment)
      expect(['Pullups', 'Chin-Up', 'Incline_Push-Up']).not.toContain(exercise.id)
      expect(exercise.reason).toContain('bodyweight')
      expect(plannedExercises.get(exercise.id).level).toBe('beginner')
    }
  })

  it('generates both gym leg sessions and a Sunday rest day for six-day plans',()=>{
    const plan = planFor({days:'6',equipment:'full_gym'})
    for(const i of [2,5]) expect(plan.days[i].exercises.length).toBeGreaterThan(1)
    expect(plan.days[6].exercises).toEqual([])
  })

  it('prioritizes compatible favourites and changes the set range and rest with the goal', () => {
    const plan = planFor({ equipment: 'full_gym', sessionMinutes: 20, goal: 'get_stronger' }, ['Barbell_Squat'])
    const monday = scheduledWorkout(plan, '2026-11-30')
    expect(monday.exercises).toHaveLength(2)
    expect(monday.exercises[0]).toMatchObject({ id: 'Barbell_Squat', sets: 2, reps: 5, restSeconds: 120 })
    expect(monday.exercises[0].reason).toContain('favourites')
    expect(dayIndex('2026-11-30')).toBe(0)
    expect(scheduledWorkout(plan, '2026-11-29')).toBeNull()
  })

  it('excludes marked movement patterns and pauses for notes it cannot safely apply', () => {
    expect(planFor({injuries:'Knee, unrecognised area'}).days.every(day=>!day.exercises.length)).toBe(true)
    const knee = planFor({ injuries: 'Avoid squats for my knee' })
    expect(knee.days.flatMap(day => day.exercises).map(exercise => exercise.pattern)).not.toContain('squat')
    expect(knee.reasons.join(' ')).toContain('qualified professional')
    for (const injuries of ['See doctor', 'Knee surgery last week']) {
      expect(planFor({ injuries }).days.every(day => !day.exercises.length)).toBe(true)
    }
    expect(workoutAlternatives('Barbell_Squat', { ...profile, injuries: 'Avoid squats' })).toEqual([])
  })

  it('scores completion against the saved prescription and preserves legacy workouts', () => {
    const workout = scheduledWorkout(planFor({ sessionMinutes: 15 }), '2026-11-30')
    expect(workoutComplete(workout, (_slug, number) => number === 1)).toBe(false)
    expect(workoutComplete(workout, () => true)).toBe(true)
    expect(workoutComplete(null, slug => !legacyWorkout.exercises.find(ex => ex.id === slug).timed)).toBe(true)
    expect(workoutComplete(null, slug => slug !== 'Barbell_Squat')).toBe(false)
  })
})
import { planGuides } from '../data/planGuides.js'

it('keeps each requested training day usable with published movement guides', () => {
  for (const equipment of ['bodyweight', 'home_gym', 'full_gym']) {
    for (const experience of ['never', 'under_6mo', 'over_6mo']) {
      for (const days of ['3', '4', '5', '6']) {
        const setup = { ...profile, days, equipment, experience }
        const plan = planFor(setup)
        const sessions = plan.days.filter(day => day.exercises.length)
        expect(sessions).toHaveLength(Number(days))
        for (const { exercises } of sessions) {
          for (const { id } of exercises) {
            expect(planGuides[id]).toMatch(/^https:/)
            expect(workoutAlternatives(id, setup).every(row => Object.hasOwn(planGuides, row.slug))).toBe(true)
          }
        }
      }
    }
  }
})

it('previews changed sets and removed lifts using the same generated schedule', () => {
  const experienced = { ...profile, experience: 'some' }
  const changes = durationChanges(experienced, [], 30)
  expect(changes).toHaveLength(3)
  expect(changes[0].changes).toEqual(expect.arrayContaining([
    expect.objectContaining({ from: 3, to: 2 }),
    expect.objectContaining({ to: 0 }),
  ]))
  expect(durationChanges(profile, [], 44)).toEqual([])
})
