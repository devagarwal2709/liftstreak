import { Router } from 'express'
import argon2 from 'argon2'
import { z } from 'zod'
import { prisma } from '../db.js'
import { writeAccount } from '../account-data.js'
import { sendPasswordReset } from '../reset-email.js'
import { sha256, randomToken, signAccess, setAuthCookies, clearAuthCookies, REFRESH_DAYS } from '../auth/tokens.js'

const router = Router()
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next)
const fail = (res, status, code, message) => res.status(status).json({ error: { code, message } })
const hashPassword = pw => argon2.hash(pw, { type: argon2.argon2id })

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(254)
const newPassword = z.string()
  .min(8, 'Use at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[0-9]/, 'Include a number')

// Used so a wrong email takes as long to reject as a wrong password (no account-guessing by timing)
const DUMMY_HASH = await hashPassword('not-a-real-password')

async function createRefreshToken(db, userId) {
  const refresh = randomToken()
  await db.refreshToken.create({
    data: { userId, tokenHash: sha256(refresh), expiresAt: new Date(Date.now() + REFRESH_DAYS * 86400000) },
  })
  return refresh
}

async function startSession(res, userId) {
  const refresh = await createRefreshToken(prisma, userId)
  setAuthCookies(res, signAccess(userId), refresh)
}

// POST /api/v1/auth/register   { email, password }
router.post('/register', wrap(async (req, res) => {
  const body = z.object({ email, password: newPassword, consent: z.literal(true) }).strict().parse(req.body)
  if (await prisma.user.findUnique({ where: { email: body.email } })) {
    return fail(res, 409, 'EMAIL_TAKEN', 'An account with this email already exists')
  }
  const user = await prisma.user.create({ data: { email: body.email, privacyConsentAt: new Date(), passwordHash: await hashPassword(body.password) } })
  await startSession(res, user.id)
  res.status(201).json({ user: { id: user.id, email: user.email, privacyConsentAt: user.privacyConsentAt } })
}))

// POST /api/v1/auth/login   { email, password }
router.post('/login', wrap(async (req, res) => {
  const body = z.object({ email, password: z.string().min(1).max(128) }).parse(req.body)
  const user = await prisma.user.findUnique({ where: { email: body.email } })
  const ok = await argon2.verify(user ? user.passwordHash : DUMMY_HASH, body.password)
  if (!user || !ok) return fail(res, 401, 'INVALID_CREDENTIALS', 'Wrong email or password')
  await startSession(res, user.id)
  res.json({ user: { id: user.id, email: user.email, privacyConsentAt: user.privacyConsentAt } })
}))

// POST /api/v1/auth/refresh   (uses the refresh cookie)
// Every refresh token works once: using it swaps it for a brand-new one ("rotation").
router.post('/refresh', wrap(async (req, res) => {
  const raw = req.cookies.gf_refresh
  if (!raw) return fail(res, 401, 'UNAUTHORIZED', 'Please log in')

  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(raw) } })
  if (!record || record.expiresAt <= new Date()) {
    clearAuthCookies(res)
    return fail(res, 401, 'UNAUTHORIZED', 'Please log in')
  }
  if (record.revokedAt) {
    // An already-used token came back. A few seconds late = two tabs racing, so just refuse.
    // Much later = possibly stolen, so end every session for this user.
    if (Date.now() - record.revokedAt.getTime() > 10000) {
      await writeAccount(record.userId, tx => tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }))
      clearAuthCookies(res)
    } else {
      return fail(res, 401, 'REFRESH_CONFLICT', 'Session changed')
    }
    return fail(res, 401, 'UNAUTHORIZED', 'Please log in')
  }

  // Share the account lock with password resets. A stale read cannot win twice.
  const replacement = await writeAccount(record.userId, async tx => {
    const now = new Date()
    const claimed = await tx.refreshToken.updateMany({
      where: { id: record.id, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    })
    if (claimed.count !== 1) return null
    return createRefreshToken(tx, record.userId)
  })
  // A losing tab must not overwrite the winner's cookies.
  if (!replacement) return fail(res, 401, 'REFRESH_CONFLICT', 'Session changed')
  setAuthCookies(res, signAccess(record.userId), replacement)
  res.json({ ok: true })
}))

// POST /api/v1/auth/logout
router.post('/logout', wrap(async (req, res) => {
  const raw = req.cookies.gf_refresh
  if (raw) {
    await prisma.refreshToken.updateMany({ where: { tokenHash: sha256(raw), revokedAt: null }, data: { revokedAt: new Date() } })
  }
  clearAuthCookies(res)
  res.json({ ok: true })
}))

// POST /api/v1/auth/forgot   { email }
router.post('/forgot', wrap(async (req, res) => {
  const body = z.object({ email }).parse(req.body)
  const user = await prisma.user.findUnique({ where: { email: body.email } })
  if (user) {
    const token = randomToken()
    // The per-account lock prevents concurrent requests from bypassing the delivery cooldown.
    const reset = await writeAccount(user.id, async tx => {
      const recent = await tx.passwordReset.findFirst({
        where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60_000) } },
        select: { id: true },
      })
      if (recent) return null
      return tx.passwordReset.create({
        data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      })
    })
    if (reset) {
      try {
        await sendPasswordReset(user.email, token)
      } catch {
        // Keep the API response identical for all addresses without logging the link or recipient.
        console.error('Password reset email delivery failed')
      }
    }
  }
  // Same answer whether or not the account exists, so nobody can check who has an account
  res.json({ ok: true })
}))

// POST /api/v1/auth/reset   { token, password }
router.post('/reset', wrap(async (req, res) => {
  const body = z.object({ token: z.string().min(10).max(200), password: newPassword }).parse(req.body)
  const record = await prisma.passwordReset.findUnique({ where: { tokenHash: sha256(body.token) } })
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return fail(res, 400, 'INVALID_TOKEN', 'This reset link is invalid or has expired')
  }
  const passwordHash = await hashPassword(body.password)
  const changed = await writeAccount(record.userId, async tx => {
    const claimed = await tx.passwordReset.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    })
    if (claimed.count !== 1) return false
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } })
    await tx.passwordReset.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: new Date() } })
    await tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } })
    return true
  })
  if (!changed) return fail(res, 400, 'INVALID_TOKEN', 'This reset link is invalid or has expired')
  res.json({ ok: true })
}))

export default router