import { DAYS, SPLITS, WARMUP, WORKOUT } from '../data.js'
import { librarySlug } from '../data/workoutExercises.js'
import catalogue from '../data/planExercises.json' with { type: 'json' }

import { planGuides } from '../data/planGuides.js'
import { exerciseAnatomy } from '../data/exerciseAnatomy.js'

const eligible = catalogue.filter(ex => planGuides[ex.slug] && exerciseAnatomy[ex.slug]?.[0].length)
export const PLAN_VERSION = 4
export const plannedExercises = new Map(catalogue.map(exercise => [exercise.slug, exercise]))
const equipment = {
  bodyweight: ['body only', 'none'],
  home_gym: ['body only', 'none', 'dumbbell'],
  full_gym: [...new Set(catalogue.map(exercise => exercise.equipment))],
}
export const equipmentLabel = { bodyweight: 'Bodyweight only', home_gym: 'Home gym with dumbbells and a bench', full_gym: 'Full gym' }
const pullupBar = new Set(['Pullups', 'Chin-Up'])
const benchOrChair = new Set(['Sit_Squats', 'Incline_Push-Up', 'Incline_Push-Up_Medium', 'Incline_Push-Up_Wide', 'Decline_Push-Up'])
const movement = {
  squat: ['Squat', 'Keep your whole foot planted as you stand.', 'Avoid letting your heels lift.'],
  hinge: ['Hip hinge', 'Move from the hips at a controlled pace.', 'Avoid rushing the lowering phase.'],
  horizontalPush: ['Horizontal push', 'Keep your torso steady as you press.', 'Avoid bouncing at the bottom.'],
  horizontalPull: ['Horizontal pull', 'Pull your elbows back without twisting your torso.', 'Avoid using momentum to start the pull.'],
  verticalPush: ['Overhead push', 'Keep your ribs over your hips as you press.', 'Avoid arching your lower back to finish the rep.'],
  verticalPull: ['Vertical pull', 'Pull smoothly and control the return.', 'Avoid swinging to start the pull.'],
  core: ['Core', 'Breathe steadily and keep the movement controlled.', 'Avoid rushing the reps.'],
  accessory: ['Accessory', 'Move the working joint slowly and keep the rest of your body steady.', 'Avoid using a swing to move the weight.'],
}
const templates = {
  full: [
    ['squat', 'horizontalPush', 'hinge', 'horizontalPull', 'core'],
    ['hinge', 'horizontalPush', 'squat', 'verticalPull', 'core'],
    ['squat', 'horizontalPush', 'horizontalPull', 'hinge', 'verticalPush', 'core'],
  ],
  upper: [['horizontalPush', 'horizontalPull', 'verticalPush', 'verticalPull', 'core'], ['verticalPull', 'horizontalPush', 'horizontalPull', 'verticalPush', 'core']],
  lower: [['squat', 'hinge', 'core', 'accessory'], ['hinge', 'squat', 'core', 'accessory']],
  push: [['horizontalPush', 'verticalPush', 'core', 'accessory'], ['verticalPush', 'horizontalPush', 'core', 'accessory']],
  pull: [['horizontalPull', 'verticalPull', 'hinge', 'accessory', 'core'], ['verticalPull', 'horizontalPull', 'hinge', 'accessory', 'core']],
  legs: [['squat', 'hinge', 'core', 'accessory'], ['hinge', 'squat', 'core', 'accessory']],
}
const accessoryMuscles = { legs: ['calves'], lower: ['calves'], push: ['shoulders', 'triceps'], pull: ['biceps'] }
const exclusions = [
  [/\b(?:knees?|squats?|lunges?|hips?|ankles?|legs?)\b/i, ['squat', 'hinge']],
  [/\b(?:back|spine|deadlifts?|hinges?)\b/i, ['hinge', 'squat', 'horizontalPull', 'core']],
  [/\b(?:shoulders?|overheads?|bench|press(?:es|ing)?|wrists?|elbows?|arms?|neck)\b/i, ['horizontalPush', 'horizontalPull', 'verticalPush', 'verticalPull', 'core']],
]
const needsClearance = /\b(?:surgery|fracture|concussion|heart|chest pain|dizz\w*|faint\w*|pregnan\w*|medical|rehab\w*)\b/i
export function hasTrainingProfile(profile) {
  return Boolean(profile?.goal && profile.experience && SPLITS[profile.days] && profile.equipment)
}

export function usualTrainingDays(profile) {
  const defaults = SPLITS[profile?.days]?.schedule.flatMap((day, index) => day === 'Rest' ? [] : [index]) ?? []
  const selected = [...new Set(profile?.trainingWeekdays)].filter(day => Number.isInteger(day) && day >= 0 && day <= 6)
  return selected.length === defaults.length ? selected.sort((a, b) => a - b) : defaults
}

export function planInputs(profile, favourites = []) {
  const note = profile.injuries?.trim() ?? ''
  const restricted = note && !/^(?:no|none|n\/a|no injuries|nothing)[.! ]*$/i.test(note)
  const unknownPart = note.split(/[,;]/).map(part=>part.trim()).filter(Boolean)
    .some(part=>!exclusions.some(([pattern])=>pattern.test(part)))
  const omit = restricted && !unknownPart && !needsClearance.test(note)
    ? [...new Set(exclusions.flatMap(([test, patterns]) => test.test(note) ? patterns : []))] : []
  return {
    days: profile.days, experience: profile.experience, goal: profile.goal, equipment: profile.equipment,
    minutes: profile.sessionMinutes ?? 45, omit, restricted: Boolean(restricted),
    favourites: [...new Set(favourites.filter(slug => plannedExercises.has(slug)))].sort(),
    ...(profile.trainingWeekdays?.length ? { weekdays: usualTrainingDays(profile) } : {}),
    ...(Object.keys(profile.exerciseSwaps ?? {}).length ? { swaps: Object.fromEntries(Object.entries(profile.exerciseSwaps)
      .filter(([from, to]) => plannedExercises.has(from) && plannedExercises.has(to)).sort(([a], [b]) => a.localeCompare(b))) } : {}),
  }
}

function allowed(exercise, input) {
  if (input.restricted && (!input.omit.length || exercise.pattern === 'accessory')) return false
  if (input.omit.includes(exercise.pattern)) return false
  return equipment[input.equipment]?.includes(exercise.equipment) &&
    (input.equipment === 'full_gym' || !pullupBar.has(exercise.slug)) &&
    (input.equipment !== 'bodyweight' || !benchOrChair.has(exercise.slug)) &&
    (exercise.level === 'beginner' || (input.experience === 'over_6mo' && exercise.level === 'intermediate'))
}

function prescription(exercise, input, favourite) {
  const [pattern, cue, mistake] = movement[exercise.pattern]
  const accessory = ['core', 'accessory'].includes(exercise.pattern)
  const strength = input.goal === 'get_stronger' && !accessory && exercise.equipment !== 'body only' && exercise.equipment !== 'none'
  const min = strength ? 5 : input.goal === 'lose_fat' || accessory ? 10 : 8
  const max = strength ? 8 : accessory || input.goal === 'lose_fat' ? 15 : 12
  return {
    id: exercise.slug, name: exercise.name, muscles: exercise.primary.join(' · '), equipment: exercise.equipment,
    sets: input.experience === 'never' || input.minutes <= 30 || accessory ? 2 : 3,
    reps: min, repRange: min + '–' + max, restSeconds: strength ? 120 : accessory ? 60 : 90,
    pattern: exercise.pattern, cue, mistake,
    reason: pattern + ' for this session. Fits ' + equipmentLabel[input.equipment].toLowerCase() +
      (favourite ? ' and is one of your favourites.' : '.'),
  }
}

export function generatePlan(input) {
  const split = SPLITS[input.days]
  if (!split || !equipment[input.equipment]) return null
  const name = split.name
  const limited = input.restricted
  const paused = limited && !input.omit.length
  const bodyweight = input.equipment === 'bodyweight'
  const minutes = input.minutes
  const limit = minutes <= 20 ? 2 : minutes <= 30 ? 3 : minutes <= 45 ? 4 : 5
  const uses = new Map()
  const candidates = eligible.filter(e => allowed(e, input))
  const missing = new Set()
  const short = []
  let trainingIndex = 0
  const days = split.schedule.map((label, index) => {
    if (label === 'Rest' || paused) return { index, name: 'Rest', exercises: [] }
    const weekday = input.weekdays?.[trainingIndex++] ?? index
    const session = split.sessions.find(([day]) => day.startsWith(DAYS[index]))
    const variant = label === 'Full Body' && index === 4 ? 2 : session[1].endsWith(' B') ? 1 : 0
    const kind = label === 'Full Body' ? 'full' : label.toLowerCase()
    const slots = bodyweight ? templates.full[index % templates.full.length] : templates[kind][variant]
    const exercises = []
    const trained = new Set()
    for (const slot of slots) {
      if (input.omit.includes(slot)) continue
      const choices = candidates.filter(e => e.pattern === slot &&
        (slot !== 'accessory' || e.primary.some(muscle => accessoryMuscles[kind]?.includes(muscle))))
      if (!choices.length) {
        if (slot !== 'accessory') missing.add(movement[slot][0].toLowerCase())
        continue
      }
      // Count the actual replacement, not the lift that it displaced.
      const options = choices.map(original => {
        const target = choices.find(other => other.slug === input.swaps?.[original.slug])
        const reason = target && alternativeReason(original, target)
        const exercise = reason ? target : original
        const favourite = input.favourites.includes(original.slug) || input.favourites.includes(exercise.slug)
        const weighted = !['body only', 'none'].includes(exercise.equipment)
        const score = (reason ? 6 : 0) + (favourite ? 4 : 0) +
          (weighted && slot !== 'core' ? 2 : 0) + (exercise.level === 'beginner' ? 1 : 0)
        return { exercise, reason, score, uses: uses.get(exercise.slug) ?? 0,
          coverage: exercise.primary.filter(muscle => !trained.has(muscle)).length }
      })
      options.sort((a, b) => a.uses - b.uses || b.coverage - a.coverage || b.score - a.score ||
        (a.exercise.slug < b.exercise.slug ? -1 : a.exercise.slug > b.exercise.slug ? 1 : 0))
      const { exercise, reason, uses: count } = options[0]
      uses.set(exercise.slug, count + 1)
      exercise.primary.forEach(muscle => trained.add(muscle))
      const lift = prescription(exercise, input, input.favourites.includes(exercise.slug))
      if (reason) lift.reason = 'Your saved alternative. ' + reason
      exercises.push(lift)
      if (exercises.length >= limit) break
    }
    if (exercises.length < Math.min(3, limit)) short.push(DAYS[weekday])
    return { index, name: exercises.length ? bodyweight ? 'Bodyweight full body' : session[1] : 'Rest', exercises }
  })
  const reasons = [
    input.days + ' selected days per week · up to ' + minutes + ' minutes per workout.',
    bodyweight ? 'The plan uses floor or bodyweight movements. Pulls are left out when they require a bar or other equipment.' :
      'Exercises fit your equipment and experience. Shorter sessions put the bigger movements first.',
  ]
  if (limited) reasons.push(paused
    ? 'LiftStreak couldn’t match your injury note to movements it can exclude. Ask a qualified professional which movements to avoid before starting a plan.'
    : 'Excluded movement patterns: ' + input.omit.map(pattern=>movement[pattern][0]).join(', ') + '. Ask a qualified professional which exercises suit you before training around an injury.')
  if (missing.size) reasons.push('Coverage: No suitable exercise for ' + [...missing].join(', ') + ' with your current setup.')
  if (bodyweight && !paused && !missing.size) reasons.push('Coverage: Pulling exercises need a bar or weights. They are left out of this plan.')
  if (short.length) {
    reasons.push('Coverage: Limited exercise selection on ' + short.join(', ') + '. Check your equipment and restrictions.')
  }
  const training = days.filter(day => split.schedule[day.index] !== 'Rest')
  const schedule = input.weekdays?.length === Number(input.days) ? days.map(({ index }) => {
    const position = input.weekdays.indexOf(index)
    return position < 0 ? { index, name: 'Rest', exercises: [] } : { ...training[position], index }
  }) : days
  return { name: bodyweight ? 'Bodyweight plan' : name, minutes, equipment: input.equipment, reasons, days: schedule }
}

export function dayIndex(date) {
  return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7
}

export function scheduledWorkout(plan, date) {
  if(plan?.overrides?.[date]) return plan.overrides[date]
  if(plan?.makeupSources?.[date]) return null
  const day = plan?.days[dayIndex(date)]
  return day?.exercises.length ? { name: day.name, exercises: day.exercises } : null
}

export const legacyWorkout = {
  name: 'Full Body A', exercises: [WARMUP, ...WORKOUT].map(exercise => ({
    ...exercise, id: librarySlug(exercise.id), guide: exercise.id, timed: exercise.id === 'warmup',
    repRange: String(exercise.reps), restSeconds: 120, cue: exercise.tip,
  })),
}

export function workoutComplete(prescription, readSet) {
  const exercises = (prescription ?? legacyWorkout).exercises.filter(exercise => !exercise.timed)
  return exercises.length > 0 && exercises.every(exercise =>
    Array.from({ length: exercise.sets }, (_, index) => readSet(exercise.id, index + 1)).every(Boolean))
}

export function scheduledSessionStatus(session) {
  if (session?.skipped || session?.skippedAt) return 'Skipped'
  if (session?.endedEarly || session?.endedEarlyAt) return 'Finished early'
  if (session?.completed) return 'Completed'
  if (session?.started) return 'In progress'
  return null
}

export function catalogueTag(exercise) {
  const curated = plannedExercises.get(exercise.slug)
  if (curated) return curated.pattern
  if (exercise.category !== 'strength') return exercise.category
  const match = [
    [/squat|lunge|leg press|step.up/i, 'squat'],
    [/deadlift|good morning|glute bridge|hip thrust/i, 'hinge'],
    [/pull.?up|chin.?up|pulldown/i, 'verticalPull'],
    [/overhead press|military press|shoulder press/i, 'verticalPush'],
    [/bench press|chest press|push.?up/i, 'horizontalPush'],
    [/\brow\b/i, 'horizontalPull'],
  ].find(([pattern]) => pattern.test(exercise.name))
  return match?.[1] ?? (exercise.primaryMuscles?.includes('abdominals') ? 'core' : 'accessory')
}

export function alternativeReason(from, to) {
  if (!from || !to || from.slug === to.slug || from.pattern !== to.pattern) return null
  if (!eligible.includes(to)) return null
  const primary = exerciseAnatomy[from.slug]?.[0] ?? []
  if (!from.primary.some(muscle => to.primary.includes(muscle)) &&
      !primary.some(region => exerciseAnatomy[to.slug][0].includes(region))) return null
  if (pullupBar.has(to.slug) || (to.level !== 'beginner' && from.level === 'beginner')) return null
  return 'Same ' + movement[from.pattern][0].toLowerCase() + ' pattern. Uses ' + to.equipment + '.'
}

export function workoutAlternatives(slug, profile) {
  const from = plannedExercises.get(slug)
  if (!from || !profile) return []
  const input = planInputs(profile)
  if (input.restricted && (!input.omit.length || input.omit.includes(from.pattern))) return []
  return eligible.filter(exercise => allowed(exercise, input) && alternativeReason(from, exercise))
}

export function workoutReplacement(original, slug, profile) {
  const exercise = workoutAlternatives(original.id, profile).find(option => option.slug === slug)
  if (!exercise) return null
  const next = prescription(exercise, planInputs(profile), false)
  return { ...next, sets: original.sets, reps: original.reps, repRange: original.repRange, restSeconds: original.restSeconds }
}

export function durationChanges(profile, favourites, minutes) {
  const input = planInputs(profile, favourites)
  const current = generatePlan(input)
  const proposed = generatePlan({ ...input, minutes })
  return current.days.flatMap((day, index) => {
    const before = new Map(day.exercises.map(ex => [ex.id, ex]))
    const after = new Map(proposed.days[index].exercises.map(ex => [ex.id, ex]))
    const changes = []
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const from = before.get(id)?.sets ?? 0
      const to = after.get(id)?.sets ?? 0
      if (from !== to) changes.push({ id, name: (before.get(id) ?? after.get(id)).name, from, to })
    }
    return changes.length ? [{ index, name: day.name, changes }] : []
  })
}
