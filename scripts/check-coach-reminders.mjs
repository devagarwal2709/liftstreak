// Run with node scripts/check-coach-reminders.mjs. PostgreSQL binaries must be on PATH or in PG_BIN.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as pause } from 'node:timers/promises'
import { reminderClock } from '../src/lib/trainingCheckin.js'

const listener = createServer().listen(0, '127.0.0.1')
await once(listener, 'listening')
const port = listener.address().port
listener.close()
const root = mkdtempSync(join(tmpdir(), 'liftstreak-check-'))
const data = join(root, 'data')
const password = randomUUID()
const dbUrl = 'postgresql://tester:' + password + '@127.0.0.1:' + port + '/postgres'
const pg = (command, ...args) => execFileSync(join(process.env.PG_BIN || '', command), args, {
  windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PGPASSWORD: password },
})
let running = false
try {
  writeFileSync(join(root, 'password'), password, { mode: 0o600 })
  pg('initdb', '-U', 'tester', '-A', 'scram-sha-256', '--pwfile=' + join(root, 'password'), '-D', data, '-E', 'UTF8', '--locale=C')
  pg('pg_ctl', '-D', data, '-l', join(root, 'postgres.log'), '-o', '-h 127.0.0.1 -p ' + port, '-w', 'start')
  running = true
  for (const dir of readdirSync('prisma/migrations', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()) {
    pg('psql', '-X', '-q', '-h', '127.0.0.1', '-p', String(port), '-U', 'tester', '-d', 'postgres',
      '-v', 'ON_ERROR_STOP=1', '-f', join('prisma/migrations', dir, 'migration.sql'))
  }
  Object.assign(process.env, { DATABASE_URL: dbUrl, JWT_SECRET: randomUUID(), CRON_SECRET: randomUUID(),
    SENTRY_DSN: '', COACH_GROQ_API_KEY: '', COACH_OPENAI_API_KEY: 'test-provider-key', COACH_MONTHLY_BUDGET_CENTS: '100', NODE_ENV: 'test' })
  const { prisma } = await import('../server/db.js')
  const { createApp } = await import('../server/app.js')
  const { signAccess } = await import('../server/auth/tokens.js')
  const { reserveReply } = await import('../server/routes/coach.js')
  const app = createApp().listen(0, '127.0.0.1')
  await once(app, 'listening')
  const base = 'http://127.0.0.1:' + app.address().port + '/api/v1'
  const http = globalThis.fetch
  try {
    for (const id of ['alice', 'bob']) {
      await prisma.user.create({ data: { id, email: id + '@example.test', passwordHash: 'unused', privacyConsentAt: new Date(),
        profile: { create: { goal: 'build_muscle', experience: 'never', days: '3', equipment: 'bodyweight',
          unit: 'kg', bodyweightKg: 70, injuries: '', sessionMinutes: 45 } } } })
    }
    const request = (path, user = 'alice', body) => http(base + path, {
      headers: { Cookie: 'gf_access=' + signAccess(user), 'Content-Type': 'application/json' },
      method: body ? 'POST' : 'GET', body: JSON.stringify(body),
    })
    const reserve = date => reserveReply(prisma, 10000, 2500, new Date(date))
    const attempts = await Promise.all(Array.from({ length: 12 }, () => reserve('2099-12-31T23:59:59Z')))
    assert.equal(attempts.filter(Boolean).length, 4)
    assert.equal(await reserve('2100-01-01T00:00:00Z'), true)
    console.log('Atomic reservations and UTC rollover passed')

    let calls = 0
    let mode = 'ok'
    let release
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://api.openai.com/v1/responses')
      calls++
      if (mode === 'error') throw Error('private request test-provider-key')
      if (mode === 'timeout') throw new DOMException('private request', 'TimeoutError')
      if (mode === 'wait') await new Promise(resolve => { release = resolve })
      return Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text',
        text: mode === 'invalid' ? { private: 'test-provider-key' } : 'Provider reply' }] }] })
    }
    const ask = (conversationId, user) => request('/coach/messages', user, { text: 'Show my recent workout logs', conversationId })
    const read = async response => {
      assert.equal(response.status, 200)
      const body = await response.text()
      assert.doesNotMatch(body, /test-provider-key|private request|TimeoutError|\[object Object\]/)
      return body.trim().split('\n').map(line => JSON.parse(line))
    }
    const [start, reply] = await read(await ask())
    assert.equal(reply.message.text, 'Provider reply')
    const id = start.conversationId
    for (mode of ['error', 'timeout', 'invalid']) {
      const [, fallback] = await read(await ask(id))
      assert.match(fallback.message.text, /no logged sets/)
    }
    assert.equal(calls, 4)
    assert.equal((await request('/coach/conversations/' + id, 'bob')).status, 404)
    assert.equal((await ask(id, 'bob')).status, 404)
    mode = 'wait'
    const pending = await ask(id)
    try {
      assert.equal((await ask(id)).status, 409)
      await pending.body.cancel()
    } finally {
      for (let i = 0; !release && i < 100; i++) await pause(20)
      release()
    }
    const chat = () => prisma.coachConversation.findUniqueOrThrow({ where: { id } })
    for (let i = 0; i < 100 && (await chat()).pendingMessageId; i++) await pause(20)
    assert.equal((await chat()).pendingUntil, null)
    assert.equal(calls, 5)
    assert.equal((await prisma.coachBudget.findUniqueOrThrow({ where: { month: new Date().toISOString().slice(0, 7) } })).reservedMicros, 12500)
    process.env.COACH_MONTHLY_BUDGET_CENTS = '1'
    assert.match((await read(await ask(id)))[1].message.text, /no logged sets/)
    assert.equal(calls, 5)
    await prisma.coachMessage.createMany({ data: Array.from({ length: 6 }, () => ({ conversationId: id, role: 'user', text: 'test' })) })
    const limit = await ask(id)
    assert.equal(limit.status, 429)
    assert.match((await limit.json()).error.message, /12 coach messages/)
    console.log('Coach fallback, ownership, limits and disconnect passed')

    const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
    const cron = config.crons.find(job => job.path === '/api/v1/behaviour/schedule')
    assert.equal(cron.schedule, '0 0 * * *')
    const run = token => http(base + '/behaviour/schedule', { headers: token ? { Authorization: 'Bearer ' + token } : {} })
    assert.equal((await run()).status, 401)
    assert.equal((await run('wrong')).status, 401)
    const settings = [['alice', 'Pacific/Kiritimati'], ['bob', 'Pacific/Pago_Pago']]
    for (const [userId, zone] of settings) {
      const { weekday } = reminderClock(zone)
      await prisma.reminderSettings.create({ data: { userId, zone, minute: 100, weekdays: [weekday], minutesByDay: { [weekday]: 0 } } })
    }
    const schedule = async () => {
      const res = await run(process.env.CRON_SECRET)
      assert.equal(res.status, 200)
      return (await res.json()).count
    }
    assert.equal(await schedule(), 2)
    assert.equal(await schedule(), 0)
    for (const [userId, zone] of settings) {
      const { date } = reminderClock(zone)
      const where = { userId_date: { userId, date } }
      assert.equal((await prisma.notification.findUniqueOrThrow({ where })).minute, 0)
      await prisma.notification.delete({ where })
      const res = await request('/behaviour?' + new URLSearchParams({ today: date, zone }), userId)
      assert.equal(res.status, 200)
      assert.equal((await res.json()).notification.date, date)
    }
    assert.equal(await schedule(), 0)
    console.log('Cron authorization, local dates, duplicates and Plan recovery passed')
  } finally {
    globalThis.fetch = http
    app.close()
    app.closeAllConnections()
    await prisma.$disconnect()
  }
} finally {
  if (running) pg('pg_ctl', '-D', data, '-m', 'fast', '-w', 'stop')
  rmSync(root, { recursive: true, force: true, maxRetries: 3 })
}

