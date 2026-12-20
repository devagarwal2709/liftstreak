import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAuth } from '../auth/middleware.js'
import { localDate, writeAccount } from '../account-data.js'
import { maxMealGrams, mealTypes, recentFoodPortions } from '../../src/lib/meals.js'
import { shiftDate } from '../../src/lib/bodyProgress.js'

const uuid = z.string().uuid()
const name = z.string().trim().min(1).max(512)
const food = z.object({ name, source: name, sourceId: name,
  values: z.record(z.string().regex(/^\d{1,6}$/), z.number().nonnegative()).refine(v => Object.keys(v).length <= 500) })
const item = z.object({ food, grams: z.number().positive().max(maxMealGrams) })
const entry = item.extend({ id: uuid })
const slot = z.object({ date: localDate, type: z.enum(mealTypes) })
const preset = z.object({ id: uuid, kind: z.enum(['food','meal']), name, items: z.array(item).min(1).max(100) })
  .refine(p => p.kind !== 'food' || (p.items.length === 1 && p.items[0].grams === 100))
export const diaryImport = z.object({
  entries: z.array(entry.extend(slot.shape)), presets: z.array(preset),
})

async function append(tx, userId, date, mealType, entries) {
  const log = await tx.mealLog.upsert({ where: { userId_date_mealType: { userId, date, mealType } },
    create: { userId, date, mealType }, update: {} })
  await tx.mealLogItem.createMany({ data: entries.map(({ id, food, grams }) => ({ logId: log.id, id, food, grams })), skipDuplicates: true })
}

export async function importDiary(tx, userId, diary) {
  if (!diary) return
  await tx.mealPreset.createMany({ data: diary.presets.map(p => ({ ...p, userId })) })
  const groups = new Map()
  for (const e of diary.entries) {
    const key = e.date + e.type
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(e)
  }
  for (const entries of groups.values()) await append(tx, userId, entries[0].date, entries[0].type, entries)
}

const router = Router()
const wrap = fn => (req, res, next) => fn(req, res).catch(next)
router.use(requireAuth)
router.get('/recent', wrap(async (req, res) => {
  const date = localDate.parse(req.query.date)
  const logs = await prisma.mealLog.findMany({
    where: { userId: req.userId, date: { gte: shiftDate(date, -14), lte: date } },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    select: { items: { take: 100, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { food: true, grams: true, createdAt: true } } },
  })
  const items = logs.flatMap(log => log.items).sort((a, b) => b.createdAt - a.createdAt)
  res.json({ items: recentFoodPortions(items) })
}))
router.get('/', wrap(async (req, res) => {
  const date = localDate.parse(req.query.date)
  const [logs, presets] = await Promise.all([
    prisma.mealLog.findMany({ where: { userId: req.userId, date }, include: { items: { orderBy: { id: 'asc' } } } }),
    prisma.mealPreset.findMany({ where: { userId: req.userId }, select: { id: true, kind: true, name: true, items: true }, orderBy: { name: 'asc' } }),
  ])
  res.json({ entries: logs.flatMap(l => l.items.map(({ id, food, grams }) => ({ id, food, grams, date, type: l.mealType }))), presets })
}))
router.post('/items', wrap(async (req, res) => {
  const { date, type, entries } = slot.extend({ entries: z.array(entry).min(1).max(100) }).parse(req.body)
  await writeAccount(req.userId, tx => append(tx, req.userId, date, type, entries))
  res.json({ ok: true })
}))
router.put('/items/:id', wrap(async (req, res) => {
  const id = uuid.parse(req.params.id)
  const { date, type, grams } = slot.extend({ grams: item.shape.grams }).parse(req.body)
  const result = await prisma.mealLogItem.updateMany({
    where: { id, log: { userId: req.userId, date, mealType: type } },
    data: { grams },
  })
  if (!result.count) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Food entry no longer available.' } })
  res.json({ ok: true })
}))
router.delete('/items/:id', wrap(async (req, res) => {
  const id = uuid.parse(req.params.id)
  const { date, type } = slot.parse(req.query)
  await prisma.mealLogItem.deleteMany({ where: { id, log: { userId: req.userId, date, mealType: type } } })
  res.json({ ok: true })
}))
router.post('/presets', wrap(async (req, res) => {
  const data = preset.parse(req.body)
  await writeAccount(req.userId, tx => tx.mealPreset.createMany({ data: [{ ...data, userId: req.userId }], skipDuplicates: true }))
  res.json({ ok: true })
}))
export default router
