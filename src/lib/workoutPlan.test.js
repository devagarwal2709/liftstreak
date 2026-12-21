import { exerciseAnatomy } from '../data/exerciseAnatomy.js'
import { adjustWorkout } from './workoutAdjustments.js'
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

it('checks 432 combinations of duration, split, experience, equipment and goal', () => {
  for (const days of ['3', '4', '5', '6'])
    for (const equipment of ['bodyweight', 'home_gym', 'full_gym'])
      for (const experience of ['never', 'under_6mo', 'over_6mo'])
        for (const goal of ['get_stronger', 'build_muscle', 'lose_fat'])
          for (const [sessionMinutes, limit] of [[20, 2], [30, 3], [45, 4], [60, 5]]) {
            const setup = { days, equipment, experience, goal, sessionMinutes }
            const plan = planFor(setup)
            expect(planFor(setup)).toEqual(plan)
            const sessions = plan.days.filter(day => day.exercises.length)
            expect(sessions).toHaveLength(Number(days))
            for (const { exercises } of sessions) {
              expect(exercises.length).toBeLessThanOrEqual(limit)
              expect(new Set(exercises.map(e => e.id)).size).toBe(exercises.length)
              for (const { id } of exercises) {
                const row = plannedExercises.get(id)
                expect(planGuides[id]).toBeTruthy()
                expect(exerciseAnatomy[id][0].length).toBeGreaterThan(0)
                if (experience !== 'over_6mo') expect(row.level).toBe('beginner')
                if (equipment !== 'full_gym') {
                  expect(['body only','none', ...(equipment === 'home_gym' ? ['dumbbell'] : [])]).toContain(row.equipment)
                  expect(['Chin-Up','Pullups','Incline_Push-Up']).not.toContain(id)
                }
              }
            }
          }
})

it('rotates even favourite lifts and reports coverage limits without inventing pulls', () => {
  const plan = planFor({}, ['Barbell_Squat'])
  const squats = plan.days.flatMap(d => d.exercises.filter(e => e.pattern === 'squat').map(e => e.id))
  expect(squats[0]).toBe('Barbell_Squat')
  expect(new Set(squats).size).toBe(3)
  const floor = planFor({ equipment: 'bodyweight' }, ['Pullups'])
  expect(floor.reasons.join(' ')).toMatch(/Coverage:.*pull/i)
  expect(floor.days.flatMap(d => d.exercises).some(e => e.pattern.endsWith('Pull'))).toBe(false)
})

it('keeps restricted training slots on custom weekdays and flags sparse sessions', () => {
  const plan = planFor({ days: '4', trainingWeekdays: [1, 2, 4, 6], injuries: 'Knee, lower back' })
  expect(plan.days.filter(d => d.exercises.length).map(d => d.index)).toEqual([1, 4])
  expect(plan.reasons.join(' ')).toContain('Wed, Sun')
  expect(workoutAlternatives('Hammer_Curls', { ...profile, injuries:'Shoulder' })).toEqual([])
})

it('validates preferred swaps and rejects duplicates even for future sessions', () => {
  const plan = planFor({ exerciseSwaps: { Barbell_Squat: 'Dumbbell_Squat' } })
  expect(plan.days[0].exercises[0]).toMatchObject({ id: 'Dumbbell_Squat', reason: expect.stringContaining('saved alternative') })
  const invalid = planFor({ equipment:'bodyweight', exerciseSwaps: { Bodyweight_Squat:'Leg_Press' } })
  expect(invalid.days.flatMap(d => d.exercises.map(e => e.id))).not.toContain('Leg_Press')
  const session = { prescription: { exercises: [{ id:'Barbell_Squat' }, { id:'Dumbbell_Squat' }] } }
  expect(adjustWorkout(session, [], {type:'swap', from:'Barbell_Squat', to:'Dumbbell_Squat', scope:'future'}, profile).error).toContain('already')
  expect(workoutAlternatives('Hammer_Curls', profile).map(e => e.slug)).not.toContain('Tricep_Dumbbell_Kickback')
})
