import { nutritionStatus } from '../../src/lib/nutrition.js'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAuth } from '../auth/middleware.js'
import { accountError, exerciseSlug, localDate, recordId, writeAccount } from '../account-data.js'
import { coachBoundary, recentWindow, reviewCoachReply } from '../coach/safety.js'
import { coachConfig } from '../coach/provider.js'
import { adherence, coachIntent, knowledge, nutritionAnswer, nutritionContext, proposePlanChange, searchFoods } from '../coach/tools.js'
import { getProfile, getPlan, getRecentLogs, searchExercises, localCoachReply, contextualCoachReply } from '../coach/context.js'

const router = Router()
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next)
const MAX_DAILY_MESSAGES = 12
const timezoneField = z.string().max(80).refine(value => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}, 'Invalid time zone')
const replyLimit = z.object({
  text: z.string().trim().min(1).max(600),
  conversationId: recordId.optional(),
  timezone: timezoneField.optional(),
  context: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('change'), date: localDate }),
    z.object({ kind: z.enum(['why', 'next']), date: localDate, slug: exerciseSlug }),
  ]).optional(),
})
const summary = { id: true, title: true, updatedAt: true }
const messageFields = { id: true, role: true, text: true, proposal: true }

router.use(requireAuth)

router.get('/conversations', wrap(async (req, res) => {
  const conversations = await prisma.coachConversation.findMany({
    where: { userId: req.userId }, select: summary, orderBy: { updatedAt: 'desc' }, take: 30,
  })
  res.json({ conversations, aiEnabled: Boolean(coachConfig()) })
}))

router.get('/conversations/:id', wrap(async (req, res) => {
  const id = recordId.parse(req.params.id)
  const conversation = await prisma.coachConversation.findFirst({
    where: { id, userId: req.userId },
    select: { ...summary, messages: { select: messageFields, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 80 } },
  })
  if (!conversation) throw accountError(404, 'NOT_FOUND', 'Conversation not found')
  res.json({ ...conversation, messages: conversation.messages.reverse() })
}))

export async function reserveReply(tx, cap, reserve, now) {
  if (cap < reserve) return false
  const month = now.toISOString().slice(0, 7)
  const reserved = await tx.$queryRaw`
    INSERT INTO "ai_budgets" ("month", "reservedMicros") VALUES (${month}, ${reserve})
    ON CONFLICT ("month") DO UPDATE
      SET "reservedMicros" = "ai_budgets"."reservedMicros" + EXCLUDED."reservedMicros"
      WHERE "ai_budgets"."reservedMicros" + EXCLUDED."reservedMicros" <= ${cap}
    RETURNING "month"
  `
  return reserved.length > 0
}

router.post('/messages', wrap(async (req, res) => {
  const { text, conversationId, timezone, context: requestedContext } = replyLimit.parse(req.body)
  const userId = req.userId
  const provider = coachConfig()
  const now = new Date()
  const turn = await writeAccount(userId, async tx => {
    const profile = await getProfile(tx, userId)
    const count = await tx.coachMessage.count({
      where: { role: 'user', createdAt: { gte: new Date(now.getTime() - 86_400_000) }, conversation: { userId } },
    })
    if (count >= MAX_DAILY_MESSAGES) throw accountError(429, 'COACH_LIMIT', 'You’ve used your 12 coach messages for the past 24 hours.')
    const conversation = conversationId
      ? await tx.coachConversation.findFirst({ where: { id: conversationId, userId } })
      : await tx.coachConversation.create({ data: { userId, title: text.slice(0, 65) } })
    if (!conversation) throw accountError(404, 'NOT_FOUND', 'Conversation not found')
    if (conversation.pendingUntil > now) throw accountError(409, 'COACH_BUSY', 'A reply is already in progress for this chat.')
    const history = await tx.coachMessage.findMany({
      where: { conversationId: conversation.id }, select: messageFields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 8,
    })
    const boundary = coachBoundary(text, profile, history.length > 0)
    const useAI = !boundary && !requestedContext && coachIntent(text) === 'training' && provider && await reserveReply(tx, provider.monthlyMicros, provider.reserveMicros, now)
    const message = await tx.coachMessage.create({
      data: { conversationId: conversation.id, role: 'user', text }, select: messageFields,
    })
    await tx.coachConversation.update({
      where: { id: conversation.id },
      data: { pendingMessageId: message.id, pendingUntil: new Date(now.getTime() + 45_000) },
    })
    return { id: conversation.id, message, profile, history: history.reverse(), boundary, useAI }
  })

  res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
  const emit = (type, data) => {
    if (!res.destroyed) res.write(JSON.stringify({ type, ...data }) + '\n')
  }
  emit('started', { conversationId: turn.id, message: turn.message })
  try {
    let answer = turn.boundary
    let exercises = [], proposal
    if (!answer) {
      const intent = coachIntent(text)
      const today = recentWindow(now, timezone).lte
      if (requestedContext) {
        answer = await contextualCoachReply(prisma, userId, requestedContext, today)
      } else if (intent === 'proposal') {
        const result = proposePlanChange(text, turn.profile)
        answer = result.answer
        proposal = result.proposal
      } else if (intent === 'food') {
        answer = nutritionAnswer(intent, null, await searchFoods(prisma, text))
      } else if (intent === 'diet' || intent === 'intake') {
        answer = nutritionAnswer(intent, await nutritionContext(prisma, userId, turn.profile, today))
      } else {
        const [plan, logs, matches, notes] = await Promise.all([
          getPlan(prisma, userId,today), getRecentLogs(prisma, userId, timezone), searchExercises(prisma, text), knowledge(prisma, text),
        ])
        const review = await adherence(prisma, userId, today, timezone)
        if (/make.?up|missed|compensat|reschedul/i.test(text) && (review.active.length || review.offer)) {
          answer=review.active.map(d=>d.source+' · '+d.name+' · '+d.kind+' '+d.changes.map(c=>c.date+' '+c.details.join(', ')).join('; ')).join('\n')
          if(review.offer) answer+=(answer?'\n':'')+'You can review options for '+review.offer.name+' ('+review.offer.source+') on Plan.'
        }else if (intent === 'adherence') {
          answer = review.planned ? `Across the last 14 days you completed ${review.completed} of ${review.planned} scheduled sessions (${Math.round(100 * review.completed / review.planned)}%). Rest days are excluded. Open Plan to review the next scheduled session.` : 'There are no scheduled sessions to score yet. Open Plan to check your training days.'
        } else {
          exercises = matches
          const context = { plan, logs, exercises }
          if (turn.useAI) {
            const history = turn.history.filter(m => !coachBoundary(m.text, turn.profile, true)).map(m => ({role:m.role, text:m.text.slice(0,500)}))
            try {
              const nutrition = /meal|food|fuel|intake|protein|carbs?/i.test(text) && nutritionStatus(turn.profile) === 'ready'
                ? await nutritionContext(prisma, userId, turn.profile, today) : undefined
              answer = reviewCoachReply(await provider.answer({ ...context, notes, nutrition, adherence: { completed: review.completed, planned: review.planned },
                logs: logs.map(log => ({ ...log, sets: log.sets.slice(0, 5) })) }, history, text))
            } catch { /* A local answer is available when the provider is unavailable. */ }
          }
          if (!answer) {
            const facts = localCoachReply(text, context)
            answer = notes.length ? ([...( /logs?|history|schedule|progress|recent|logged/i.test(text) ? [facts] : []), ...notes.map(n => n.text + ' (' + n.source + ')')]).join('\n\n') : facts
          }
        }
      }
    }
    const reply = await writeAccount(userId, async tx => {
      const claimed = await tx.coachConversation.updateMany({
        where: { id: turn.id, userId, pendingMessageId: turn.message.id },
        data: { pendingMessageId: null, pendingUntil: null },
      })
      if (claimed.count !== 1) return null
      return tx.coachMessage.create({
        data: { conversationId: turn.id, role: 'assistant', text: answer, ...(proposal ? { proposal } : {}) }, select: messageFields,
      })
    })
    if (reply) emit('reply', { message: reply, exercises })
    else emit('error', { message: 'This reply expired. Send your question again.' })
  } catch {
    emit('error', { message: 'The coach couldn’t finish this reply. Try again in a moment.' })
  } finally {
    try {
      await prisma.coachConversation.updateMany({
        where: { id: turn.id, userId, pendingMessageId: turn.message.id },
        data: { pendingMessageId: null, pendingUntil: null },
      })
    } catch {
      // The lease expires automatically if the database is temporarily unavailable.
    }
    res.end()
  }
}))

router.post('/proposals/:id', wrap(async (req, res) => {
  const id = recordId.parse(req.params.id)
  const { approve } = z.object({ approve: z.boolean() }).parse(req.body)
  const message = await writeAccount(req.userId, async tx => {
    const row = await tx.coachMessage.findFirst({ where: { id, role:'assistant', conversation: {userId:req.userId} }, select: messageFields })
    const p = row?.proposal
    if (p?.kind !== 'sessionMinutes') throw accountError(404, 'NOT_FOUND', 'Proposal not found')
    if (p.status !== 'pending') return row
    let status = 'declined'
    if (approve) {
      const changed = await tx.profile.updateMany({ where: { userId:req.userId, sessionMinutes:p.from }, data: { sessionMinutes:p.to } })
      status = changed.count ? 'approved' : 'expired'
    }
    return tx.coachMessage.update({ where:{id}, data:{proposal:{...p,status}}, select:messageFields })
  })
  res.json({message})
}))

export default router
