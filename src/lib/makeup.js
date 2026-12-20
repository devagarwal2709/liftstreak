import { dayIndex, plannedExercises, scheduledWorkout } from './workoutPlan.js'
import { shiftDate, dayNumber } from './bodyProgress.js'
import { mondayOf, recoveryWorkout } from './behaviour.js'
import { makeupPolicy as limits } from './makeupPolicy.js'

export const protectedReasons = ['sick','injured','travelling']
const lifts = workout => (workout?.exercises ?? []).filter(ex=>!ex.timed)
const muscles = ex => [...new Set([...(plannedExercises.get(ex.id)?.primary ?? (ex.muscles || '').split(' · ')), ...(plannedExercises.get(ex.id)?.secondary ?? [])].filter(Boolean))]
const total = exercises => exercises.reduce((sum,ex)=>sum+ex.sets,0)
const inDeload = (start,date) => (dayNumber(date)-dayNumber(start))%42 >= 35
const eligible = profile => profile?.age>=18 && profile.nutritionSafety==='standard' &&
  /^(none|no|no injuries|n\/a)?[.! ]*$/i.test(profile.injuries?.trim() ?? '')

export function decisionKey(choice) {
  return JSON.stringify([choice.kind,choice.changes.map(({date,workout})=>[date,workout.exercises.map(ex=>[ex.id,ex.sets,ex.reps,ex.restSeconds])])])
}

export function applyWeekChoices(plan,profile,decisions,pausedWeeks=[]) {
  if(!plan)return null
  const overrides={},makeupSources={}
  for(const decision of decisions) {
    if(decision.kind==='skip'){makeupSources[decision.source]='Skipped';continue}
    if (decision.version !== plan.version || !decision.upcoming && (
      !eligible(profile) || pausedWeeks.includes(mondayOf(decision.source)) ||
      decisions.some(d => mondayOf(d.source) === mondayOf(decision.source) && ['sick','injured'].includes(d.reason))
    )) continue
    makeupSources[decision.source]=({move:'Moved',spread:'Redistributed',easy:'Easy return planned'})[decision.kind]
    for(const {date,workout} of decision.changes) overrides[date]=workout
  }
  return {...plan,overrides,makeupSources}
}

export function upcomingMoves(today, plan, occupiedDates) {
  if (!plan) return []
  const dates = Array.from({ length: 7 - dayIndex(today) }, (_, index) => shiftDate(today, index))
    .filter(date => !occupiedDates.has(date) && !plan.makeupSources?.[date] && !plan.overrides?.[date])
  return dates.flatMap(source => {
    const workout = scheduledWorkout(plan, source)
    if (!workout) return []
    const used = new Set(lifts(workout).flatMap(muscles))
    const targets = dates.filter(date => {
      if (scheduledWorkout(plan, date)) return false
      // Keep the same weekly workload and avoid placing the same muscles on adjacent days.
      return [-1, 1].every(offset => {
        const neighbor = shiftDate(date, offset)
        return neighbor === source || (!occupiedDates.has(neighbor) &&
          !lifts(scheduledWorkout(plan, neighbor)).some(ex => muscles(ex).some(muscle => used.has(muscle))))
      })
    })
    return targets.length ? [{ source, workout, targets }] : []
  })
}

export function upcomingDecision(review, today, source, target, version) {
  const candidate = review.upcoming.find(option => option.source === source && option.targets.includes(target))
  if (!candidate) throw new Error('That move is no longer available. Refresh your training check-in.')
  const { workout } = candidate
  return { source, version, name: workout.name, kind: 'move', upcoming: true, reason: null, appliedOn: today,
    changes: [{ date: target, workout, details: lifts(workout).map(ex => ex.name + ' × ' + ex.sets + ' sets') }] }
}

export function currentWeekDays(plan,today){
  return plan?.days.map((day,index)=>{
    const date=shiftDate(mondayOf(today),index)
    const change=plan.makeupSources?.[date]
    return change ? {...day,name:change,change,exercises:[]} : {...day,...plan.overrides?.[date]}
  }) ?? []
}

export function reviewDays(sessions,decisions,today) {
  const excused=new Set(decisions.map(d=>d.source))
  for(const session of sessions) if(session.skipped && protectedReasons.includes(session.reason)) excused.add(session.date)
  const moved=decisions.filter(d=>d.kind==='move').flatMap(d=>d.changes)
    .filter(c=>c.date<=today && !sessions.some(s=>s.date===c.date)).map(c=>({date:c.date}))
  return [...moved,...sessions,...[...excused].map(date=>({date,excused:true}))]
}

export function makeupOffer({today,start,plan,profile,sessions,decisions=[],schedules=[],missedTwice=false}) {
  if(!plan || !start)return null
  const week=mondayOf(today)
  const byDate=new Map(sessions.map(s=>[s.date,s]))
  const choices=decisions.filter(d=>d.source>=week && d.source<=today)
  const easyReturn=choices.find(d=>d.kind==='easy')
  const protectedDates=new Set([...choices.map(c=>c.source),...sessions.filter(s=>s.skipped).map(s=>s.date)])
  const ordered=[...schedules].sort((a,b)=>a.date.localeCompare(b.date))
  const plannedOn=date=>{
    const schedule=ordered.filter(s=>s.date<=date).at(-1)
    return !schedule || schedule.weekdays.includes(dayIndex(date))
  }
  let source, missed
  for(let date=week;date<today;date=shiftDate(date,1)) {
    const saved=byDate.get(date)
    if(date<start || (easyReturn && date<=easyReturn.source) || protectedDates.has(date) ||
      saved?.completed || saved?.endedEarly || saved?.endedEarlyAt || !plannedOn(date))continue
    const workout=saved?.prescription ?? scheduledWorkout(plan,date)
    const remaining=lifts(workout).map(ex=>({...ex,sets:Math.max(0,ex.sets-(saved?.sets ?? []).filter(s=>s.done && s.exerciseSlug===ex.id).length)})).filter(ex=>ex.sets)
    if(remaining.length && !workout?.makeupFrom){source=date;missed={...workout,exercises:remaining}}
  }
  if(!source)return null
  const options=[]
  const offer={source,name:missed.name,options}
  const occupied=date=>byDate.has(date) || plan.overrides?.[date] || plan.makeupSources?.[date]
  const dates=Array.from({length:7-dayIndex(today)},(_,i)=>shiftDate(today,i))
  const proposed=new Map()
  const workoutAt=date=>proposed.get(date) ?? byDate.get(date)?.prescription ?? scheduledWorkout(plan,date)
  const weekBlocked=sessions.some(s=>s.date>=week && s.skipped && ['sick','injured'].includes(s.reason)) ||
    choices.some(c=>['sick','injured'].includes(c.reason))
  offer.note=!eligible(profile) ? 'Extra work needs an eligible adult profile without injury restrictions.' :
    weekBlocked ? 'This week includes an illness or injury. Keep the remaining workload unchanged.' :
    inDeload(start,source) || inDeload(start,today) ? 'This is a lighter training week.' : ''
  const safe=eligible(profile) && !weekBlocked && !inDeload(start,source) && !inDeload(start,today)
  function change(date,workout,kind,details){
    return {date,details,workout:{...workout,name:workout.name+' · '+kind,makeupFrom:source}}
  }
  function recovered(date,exercises) {
    const used=new Set(exercises.flatMap(muscles))
    if(!used.size)return false
    for(let gap=1;gap*24<limits.recoveryHours;gap++)for(const direction of [-1,1]){
      const near=shiftDate(date,gap*direction)
      const actual=byDate.get(near)
      if(near<today && !actual?.unknownMuscles && !actual?.sets?.some(set=>set.done) && !actual?.completed)continue
      if(actual?.unknownMuscles || lifts(workoutAt(near)).some(ex=>muscles(ex).some(m=>used.has(m))))return false
    }
    return true
  }
  const available=dates.filter(date=>!occupied(date) && !inDeload(start,date))
  if(safe && missedTwice){
    const date=available.find(date=>scheduledWorkout(plan,date))
    if(date){
      const easy=recoveryWorkout(scheduledWorkout(plan,date))
      options.push({kind:'easy',changes:[change(date,easy,'easy return',easy.exercises.map(ex=>ex.name+' × '+ex.sets))]})
    }
  }else if(safe){
    const restDays=Array.from({length:7},(_,i)=>shiftDate(week,i)).filter(date=>!workoutAt(date) && !occupied(date))
    const to=available.find(date=>restDays.includes(date) && recovered(date,missed.exercises))
    if (restDays.length <= limits.minRestDays) offer.note = 'Moving this session would leave too few rest days this week.'
    else if (!to) offer.note = 'No remaining rest day has enough recovery time between workouts for the same muscles.'
    if(to && restDays.length>limits.minRestDays) options.push({kind:'move',changes:[
      change(to,missed,'make-up',missed.exercises.map(ex=>ex.name+' × '+ex.sets))]})
    const changes=[]
    const left=missed.exercises.filter(ex=>!['core','accessory'].includes(ex.pattern)).map(ex=>({...ex,sets:Math.min(ex.sets,limits.extraSetsPerExercise)}))
    for(const date of available){
      const target=scheduledWorkout(plan,date)
      if(!target)continue
      const exercises=target.exercises.map(ex=>({...ex}))
      let space=Math.min(Math.floor(total(lifts(target))*limits.extraSessionFraction),Math.floor(limits.extraMinutes/limits.minutesPerSet))
      const details=[]
      for(const ex of left){
        if(!space || !ex.sets || !recovered(date,[ex]))continue
        const add=Math.min(space,limits.extraSetsPerExercise,ex.sets)
        const existing=exercises.find(x=>x.id===ex.id)
        if(existing)existing.sets+=add
        else exercises.push({...ex,sets:add})
        ex.sets-=add;space-=add;details.push(ex.name+' +'+add+' sets')
      }
      if(details.length){
        proposed.set(date,{...target,exercises})
        changes.push(change(date,{...target,exercises},'make-up',details))
      }
    }
    if(changes.length)options.push({kind:'spread',changes})
  }
  const budget=new Map(), projected=new Map()
  function add(map,ex,sets){
    for(const muscle of muscles(ex)) map.set(muscle,(map.get(muscle) ?? 0)+sets)
  }
  let unknown=false
  for(let i=0;i<7;i++){
    const date=shiftDate(week,i),saved=byDate.get(date)
    for(const ex of lifts(plan.days[i]))add(budget,ex,ex.sets)
    const workout=saved?.prescription ?? scheduledWorkout(plan,date)
    for(const ex of lifts(workout)){
      const done=(saved?.sets ?? []).filter(s=>s.done && s.exerciseSlug===ex.id).length
      add(projected,ex,date<today || saved?.skipped ? done : Math.max(done,ex.sets))
    }
    for(const set of saved?.customSets ?? []){
      const primary=plannedExercises.get(set.exerciseSlug)?.primary ?? set.exercise?.primary
      if(!primary?.length)unknown=true
      else for(const m of new Set([...primary,...(plannedExercises.get(set.exerciseSlug)?.secondary ?? [])]))projected.set(m,(projected.get(m) ?? 0)+1)
    }
  }
  for(const option of [...options]){
    if(option.kind==='easy')continue
    const totals=new Map(projected)
    for(const c of option.changes){
      for(const ex of lifts(scheduledWorkout(plan,c.date)))add(totals,ex,-ex.sets)
      for(const ex of lifts(c.workout))add(totals,ex,ex.sets)
    }
    if(unknown || [...totals].some(([m,n])=>n>(budget.get(m) ?? 0)*(1+limits.weeklyMuscleFraction)))
      options.splice(options.indexOf(option),1)
  }
  if (!offer.note && missedTwice) offer.note = options.length
    ? 'After two missed sessions, use a lighter return instead of adding more sets.'
    : 'After two missed sessions, there is no remaining scheduled day for a lighter return.'
  if(!offer.note && !missedTwice && !options.some(o=>o.kind==='move'))
    offer.note='Moving this workout would use the last rest day or leave too little recovery time or weekly capacity.'
  options.push({kind:'skip',changes:[]})
  return offer
}
