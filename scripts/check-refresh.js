import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import cookieParser from 'cookie-parser'
import { prisma } from '../server/db.js'
import auth from '../server/routes/auth.js'
import { randomToken, sha256 } from '../server/auth/tokens.js'

if (!['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname) ||
    process.env.GYMFORGE_TEST_DATABASE !== 'disposable') throw new Error('Use a disposable local test database')

// Exercise the real routes without the application-wide IP throttle.
const app = express().use(express.json(), cookieParser(), auth)
app.use((_err, _req, res, _next) => res.sendStatus(500))
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const post = (path, cookie = '', body) => fetch('http://127.0.0.1:' + server.address().port + path, {
  method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})
const cookieFor = res => res.headers.getSetCookie().find(value => value.startsWith('gf_refresh=')).split(';')[0]
const credentials = { email: randomToken() + '@example.test', password: 'Test1' + randomToken() }
const login = async () => {
  const response = await post('/login', '', credentials)
  assert.equal(response.status, 200)
  return cookieFor(response)
}
const transaction = prisma.$transaction.bind(prisma)
try {
  const registration = await post('/register', '', { ...credentials, consent: true })
  assert.equal(registration.status, 201)
  const userId = (await registration.json()).user.id
  const original = cookieFor(registration)
  const active = () => prisma.refreshToken.count({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } } })

  // Both routes must reach the transaction after their initial reads.
  const gate = Promise.withResolvers()
  let arrived = 0
  prisma.$transaction = async (...args) => {
    if (++arrived === 2) gate.resolve()
    await gate.promise
    return transaction(...args)
  }
  const timeout = setTimeout(() => gate.reject(new Error('Concurrent refresh timed out')), 5000)
  const pair = await Promise.all([post('/refresh', original), post('/refresh', original)])
  clearTimeout(timeout)
  prisma.$transaction = transaction
  assert.deepEqual(pair.map(r => r.status).sort(), [200, 401])
  assert.equal(pair.find(r => r.status === 401).headers.has('set-cookie'), false)
  assert.equal(await active(), 1)
  const next = cookieFor(pair.find(r => r.status === 200))
  assert.equal((await post('/refresh', original)).status, 401)
  assert.equal(await active(), 1)

  // Fail after both writes, before PostgreSQL commits.
  prisma.$transaction = (fn, options) => transaction(async tx => {
    await fn(tx)
    throw new Error('Simulated rollback')
  }, options)
  const failed = await post('/refresh', next)
  prisma.$transaction = transaction
  assert.equal(failed.status, 500)
  assert.equal(failed.headers.has('set-cookie'), false)
  assert.equal(await prisma.refreshToken.count({ where: { userId } }), 2)
  const retry = await post('/refresh', next)
  assert.equal(retry.status, 200)
  const current = cookieFor(retry)
  assert.equal((await post('/logout', current)).status, 200)
  assert.equal((await post('/refresh', current)).status, 401)

  const expired = await login()
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { expiresAt: new Date(0) } })
  assert.equal((await post('/refresh', expired)).status, 401)
  await login()
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: { not: null } }, data: { revokedAt: new Date(0) } })
  assert.equal((await post('/refresh', original)).status, 401)
  assert.equal(await active(), 0)

  const beforeReset = await login()
  const stale = randomToken()
  await prisma.passwordReset.create({ data: { userId, tokenHash: sha256(stale), expiresAt: new Date(0) } })
  const rejected = await post('/reset', '', { token: stale, password: 'New1' + randomToken() })
  assert.equal(rejected.status, 400)
  assert.equal((await rejected.json()).error.code, 'INVALID_TOKEN')
  const token = randomToken()
  await prisma.passwordReset.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60000) } })
  assert.equal((await post('/reset', '', { token, password: 'New1' + randomToken() })).status, 200)
  assert.equal((await post('/refresh', beforeReset)).status, 401)
  assert.equal(await active(), 0)
  console.log('Refresh concurrency, rollback, retry, logout, expiry, replay and reset passed')
} finally {
  prisma.$transaction = transaction
  server.close()
  await prisma.$disconnect()
}
