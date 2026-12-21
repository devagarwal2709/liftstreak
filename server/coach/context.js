import { currentWeekDays } from '../../src/lib/makeup.js'
import { readCustomSessions } from '../custom-sessions.js'
import { isSessionComplete } from '../account-data.js'
import { accountWorkoutPlan } from '../workout-plans.js'
import { recentWindow } from './safety.js'
import { accountWorkoutProgress } from '../workout-progress.js'
import { legacyWorkout, plannedExercises, scheduledWorkout } from '../../src/lib/workoutPlan.js'
import { shiftDate } from '../../src/lib/bodyProgress.js'
import { setText } from '../../src/lib/exerciseTracking.js'

export async function contextualCoachReply(db, userId, context, today) {
  if (context.kind === 'change') {
    const event = await db.behaviourEvent.findFirst({
      where: { userId, key: context.date, type: { in: ['makeup', 'makeup.archive'] } },
      select: { payload: true, type: true }, orderBy: { occurredAt: 'desc' },
    })
    const change = event?.payload
    if (!change) return 'I couldn’t find a saved schedule change for ' + context.date + '. Open Plan to see the latest schedule.'
    const reason = change.reason ? ' The recorded reason was ' + change.reason + '.' : ''
    const details = change.changes.map(item => item.date + ' · ' + item.details.join(', '))
    const message = change.kind === 'skip' ? 'You recorded a skip for ' + change.name + '.' :
      change.upcoming ? 'You chose to move the upcoming workout to an available rest day.' :
        change.kind === 'move' ? 'The make-up plan moved remaining work to a rest day.' :
          change.kind === 'spread' ? 'The make-up plan redistributed a limited number of sets.' : 'The plan scheduled an easier return session.'
    return [change.source + ' · ' + message + reason, ...details,
      event.type === 'makeup.archive' ? 'This change is archived in History.' : 'Source: your saved schedule change in History.'].join('\n')
  }
  if (context.date > today) return 'Open your current workout for a recommendation based on saved logs.'
  const session = await db.workoutSession.findUnique({
    where: { userId_date: { userId, date: context.date } }, select: { prescription: true },
  })
  const plan = session ? null : (await accountWorkoutPlan(db, userId, { draft: true })).plan
  const workout = session ? session.prescription ?? legacyWorkout : scheduledWorkout(plan, context.date)
  const ex = workout?.exercises.find(item => item.id === context.slug)
  const name = ex?.name ?? plannedExercises.get(context.slug)?.name
  if (!name) return 'I couldn’t identify this exercise from your saved workout or the exercise library.'
  if (context.kind === 'why') {
    if (!ex) return name + ' isn’t in the saved or current workout for ' + context.date + '. Open your workout to check the latest prescription.'
    return [name + ' is in ' + workout.name + '.', ex.reason ?? 'It belongs to your saved workout prescription.',
      ex.cue && 'Form cue: ' + ex.cue, 'Source: ' + (session ? 'saved workout for ' : 'current schedule for ') + context.date + '.'].filter(Boolean).join('\n')
  }
  const before = shiftDate(context.date, 1)
  const progress = (await accountWorkoutProgress(userId, [context.slug], before))[context.slug]
  const last = progress?.lastSet
  if (!last) return 'I don’t have a recent recorded set with reps for ' + name + '. Start with the rep range in your workout and record a manageable set.'
  const evidence = 'Source: ' + last.date + ' · set ' + last.setNumber + ' · ' + setText({ reps: last.reps, weightKg: last.weight }) + '.'
  const recommendation = progress.suggestion?.mode === 'reps'
    ? name + ' · ' + progress.suggestion.reason + ' Planned session used: ' + progress.suggestionBasis.date + '.'
    : progress.suggestion ? name + ' · Suggested load ' + progress.suggestion.weightKg + ' kg. ' + progress.suggestion.reason +
    ' Planned session used: ' + progress.suggestionBasis.date + ' at ' + progress.suggestionBasis.weight + ' kg.' :
    'Use your last logged set on ' + name + ' as a reference. Follow the rep range in your workout and choose a manageable load.'
  return name + ' · Last logged set: ' + setText({ reps: last.reps, weightKg: last.weight }) + '.\n' + recommendation + '\n' + evidence
}

export async function getProfile(db, userId) {
  return db.profile.findUnique({
    where: { userId },
    select: {
      goal: true, nutritionGoal: true, experience: true, days: true, equipment: true, sessionMinutes: true,
      age: true, sex: true, heightCm: true, bodyweightKg: true, activity: true,
      bodyFatPercent: true, nutritionMode: true, nutritionSafety: true, adaptiveMaintenance: true, dietType: true, allergies: true, cuisine: true, mealsPerDay: true, planStartDate: true, createdAt: true, nutritionTarget: { select: { calories: true } },
    },
  })
}

export async function getPlan(db, userId,today=new Date().toISOString().slice(0,10)) {
  const { plan } = await accountWorkoutPlan(db, userId, { draft: true })
  return plan && {
    name: plan.name, equipment: plan.equipment, sessionMinutes: plan.minutes,
    days: currentWeekDays(plan,today).map(({ name, exercises, index }) => ({
      index, name, exercises: exercises.map(({ name, sets, repRange }) => ({ name, sets, repRange })),
    })),
  }
}

export async function getRecentLogs(db, userId, timezone) {
  const sessions = await db.workoutSession.findMany({
    where: { userId, date: recentWindow(new Date(), timezone), sets: { some: { done: true } } },
    orderBy: { date: 'desc' },
    take: 14,
    select: { date: true, skippedAt: true, prescription: true, sets: {
      where: { done: true },
      select: { exerciseSlug: true, setNumber: true, done: true, reps: true, weightKg: true },
    } },
  })
  const custom = await readCustomSessions(db,userId,recentWindow(new Date(),timezone))
  return [...sessions,...custom].sort((a,b)=>b.date.localeCompare(a.date)).map(({ date, sets, prescription, skippedAt, custom, completed }) => ({
    date, custom: Boolean(custom), completed: custom ? completed : !skippedAt && isSessionComplete(sets, prescription), loggedSetCount: sets.length,
    sets: sets.slice(0, 20).map(({ exerciseSlug, reps, weightKg }) => ({ exerciseSlug, reps, weightKg })),
  }))
}

export async function searchExercises(db, question) {
  const words = [...new Set(question.toLowerCase().match(/[a-z]{3,}/g) || [])]
    .filter(word => !['what', 'about', 'should', 'the', 'show', 'and', 'exercise', 'exercises', 'training', 'with', 'how', 'for', 'can', 'workout', 'find', 'search', 'library', 'current', 'plan', 'logs', 'from', 'last', 'weeks', 'two', 'summarise', 'recent'].includes(word))
    .slice(0, 6)
  if (!words.length) return []
  return db.exercise.findMany({
    where: { OR: words.map(word => ({ name: { contains: word, mode: 'insensitive' } })) },
    orderBy: [{ level: 'asc' }, { name: 'asc' }],
    take: 4,
    select: { name: true, slug: true, level: true, equipment: true },
  })
}

export function localCoachReply(question, { plan, logs, exercises }) {
  if (/\b(logs?|history|progress|recent|last|logged)\b/i.test(question)) {
    const recorded = logs.filter(log => log.loggedSetCount > 0)
    if (!recorded.length) return 'You have no logged sets in the last 14 days. Log a set on the Workout page to get started.'
    const completed = new Set(recorded.filter(log => log.completed).map(log=>log.date)).size
    const sets = recorded.reduce((total, log) => total + log.loggedSetCount, 0)
    return 'In the last 14 days you logged ' + sets + ' sets across ' + recorded.length +
      (recorded.length === 1 ? ' session.' : ' sessions.') + ' Completed training days: ' + completed + '. Your latest log was ' + recorded[0].date + '.' +
      (new Set(recorded.map(log => log.date)).size < 2
        ? ' One training day is too little to compare progress. Log another workout on a different day.'
        : ' Open History → Exercise progress and compare your last two entries for the same lift.')
  }
  if (/\b(plan|week|schedule|next session|what should i train)\b/i.test(question)) {
    if (!plan) return 'Finish onboarding to see your weekly split here.'
    const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    const days = plan.days.filter(day => day.exercises.length)
    if (!days.length) return 'Your plan has no scheduled workouts. Open Plan to see which preferences or restrictions apply.'
    return 'Your plan is ' + plan.name + ' (' + plan.sessionMinutes + ' min per session).\n\n' +
      days.map(day => week[day.index] + ' · ' + day.exercises.map(ex => ex.name).join(', ')).join('\n')
  }
  if (exercises.length) {
    return 'Here are matching exercises from LiftStreak. Open a result to see its instructions and equipment.'
  }
  return 'Try asking about your weekly plan, your food diary today, or how to log workout effort.'
}
