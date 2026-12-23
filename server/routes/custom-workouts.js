import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAuth } from '../auth/middleware.js'
import { accountWorkoutPlan } from '../workout-plans.js'
import { scheduledWorkout } from '../../src/lib/workoutPlan.js'
import { accountError, localDate, writeAccount } from '../account-data.js'
import { appendWorkoutExercise } from '../../src/lib/customWorkoutData.js'

const router = Router()
router.use(requireAuth)
const wrap = fn => (req,res,next) => fn(req,res).catch(next)
const name = z.string().trim().min(1).max(100)
const mode = z.enum(['reps','weight','time','distance'])
const metric = z.enum(['reps','weightKg','seconds','distanceKm'])
const movement = z.object({
  slug: z.string().min(1).max(200), name, mode,
  metrics: z.array(metric).min(1).max(4).optional(),
  primary: z.array(z.string().min(1).max(60)).max(12).optional(),
}).strict()
const measuredSet = z.object({
  loggedAt:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), sessionId: z.string().uuid(), sessionName: name, exercise: movement,
  reps: z.number().int().min(1).max(10000).optional(),
  weightKg: z.number().min(0).max(2000).optional(),
  seconds: z.number().int().min(1).max(86400).optional(),
  distanceKm: z.number().positive().max(1000).optional(),
}).strict().superRefine((set,ctx) => {
  const fields = set.exercise.metrics?.length
    ? set.exercise.metrics
    : { reps:['reps'], weight:['reps','weightKg'], time:['seconds'], distance:['seconds','distanceKm'] }[set.exercise.mode]
  for (const key of ['reps','weightKg','seconds','distanceKm']) {
    if ((set[key] !== undefined) !== fields.includes(key)) ctx.addIssue({code:'custom',path:[key],message:'Enter the measurements for this exercise.'})
  }
})
const base = z.object({ id:z.string().uuid(), date:localDate })
export const customEntry = z.discriminatedUnion('kind',[
  base.extend({kind:z.literal('set'), payload:measuredSet}),
  base.extend({kind:z.literal('routine'), payload:z.object({name, exercises:z.array(movement).min(1).max(40)})}),
  base.extend({kind:z.literal('credit'),payload:z.object({sessionId:z.string().uuid()})}),
  base.extend({kind:z.literal('movement'), payload:movement}),
])
const fields = {id:true, kind:true, date:true, payload:true}
router.get('/',wrap(async (req,res) => {
  const {kind,from,to}=z.object({kind:z.enum(['routine','movement','set','credit']),from:localDate.optional(),to:localDate.optional()}).parse(req.query)
  if(kind==='set' && (!from || !to || from>to)) return res.status(400).json({error:{code:'BAD_RANGE',message:'Choose a workout date range.'}})
  const rows=await prisma.customWorkoutEntry.findMany({where:{userId:req.userId,kind,...(from && to ? {date:{gte:from,lte:to}} : {})},select:fields,orderBy:[{createdAt:'asc'},{id:'asc'}]})
  res.json({rows})
}))
router.post('/',wrap(async (req,res)=>{
  const row=customEntry.parse(req.body)
  await writeAccount(req.userId, async tx => {
    if(row.kind==='credit'){
      const previous=await tx.customWorkoutEntry.findFirst({where:{userId:req.userId,date:row.date,kind:'credit',NOT:{id:row.id}}})
      if(previous && await tx.customWorkoutEntry.count({where:{userId:req.userId,date:row.date,kind:'set',payload:{path:['sessionId'],equals:previous.payload.sessionId}}}))
        throw accountError(409,'DAY_CREDITED','Another custom workout already counts for this date.')
      if(previous) await tx.customWorkoutEntry.delete({where:{userId_id:{userId:req.userId,id:previous.id}}})
      const hasSet=await tx.customWorkoutEntry.count({where:{userId:req.userId,date:row.date,kind:'set',payload:{path:['sessionId'],equals:row.payload.sessionId}}})
      const {plan}=await accountWorkoutPlan(tx,req.userId,{draft:true})
      if(!hasSet || !scheduledWorkout(plan,row.date)) throw accountError(400,'INVALID_DAY','Choose a scheduled training day with a logged custom set.')
    }
    await tx.customWorkoutEntry.createMany({data:[{...row,userId:req.userId}],skipDuplicates:true})
  })
  const saved=await prisma.customWorkoutEntry.findUniqueOrThrow({where:{userId_id:{userId:req.userId,id:row.id}},select:fields})
  res.json(saved)
}))
router.post('/reset',wrap(async(req,res)=>{
  const {date,sessionId,count}=z.object({date:localDate,sessionId:z.string().uuid(),count:z.number().int().positive()}).parse(req.body)
  const removed=await writeAccount(req.userId,async tx=>{
    const where={userId:req.userId,date,payload:{path:['sessionId'],equals:sessionId},kind:{in:['credit','set']}}
    const rows=await tx.customWorkoutEntry.findMany({where,select:{id:true,kind:true,date:true}})
    if(rows.filter(row=>row.kind==='set').length!==count) throw accountError(409,'WORKOUT_CHANGED','The set count changed. Refresh before resetting.')
    await tx.customWorkoutEntry.deleteMany({where})
    return rows
  })
  res.json({removed})
}))
router.patch('/:id',wrap(async(req,res)=>{
  const row=customEntry.parse(req.body)
  if(row.id!==req.params.id || !['set','routine'].includes(row.kind)) throw accountError(400,'BAD_REQUEST','Invalid workout edit.')
  const saved=await writeAccount(req.userId,async tx=>{
    const where={userId_id:{userId:req.userId,id:row.id}}
    const old=await tx.customWorkoutEntry.findUnique({where})
    if(!old || old.kind!==row.kind || old.date!==row.date) throw accountError(404,'NOT_FOUND','Workout record not found.')
    const payload=row.kind==='set'?{...row.payload,loggedAt:old.payload.loggedAt,sessionId:old.payload.sessionId,sessionName:old.payload.sessionName,exercise:old.payload.exercise}:row.payload
    customEntry.parse({...row,payload})
    return tx.customWorkoutEntry.update({where,data:{payload},select:fields})
  })
  res.json(saved)
}))
router.post('/:id/exercises', wrap(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id)
  const exercise = movement.parse(req.body)
  const saved = await writeAccount(req.userId, async tx => {
    const where = { userId_id: { userId: req.userId, id } }
    const routine = await tx.customWorkoutEntry.findUnique({ where, select: fields })
    if (routine?.kind !== 'routine') throw accountError(404, 'NOT_FOUND', 'Workout routine not found.')
    let exercises
    try { exercises = appendWorkoutExercise(routine.payload.exercises, exercise) }
    catch (err) { throw accountError(409, 'ROUTINE_FULL', err.message) }
    if (exercises === routine.payload.exercises) return routine
    return tx.customWorkoutEntry.update({ where, data: { payload: { ...routine.payload, exercises } }, select: fields })
  })
  res.json(saved)
}))
router.delete('/:id',wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id)
  await writeAccount(req.userId,tx=>tx.customWorkoutEntry.deleteMany({where:{userId:req.userId,id,kind:{in:['routine','set']}}}))
  res.json({deleted:true})
}))
export default router
