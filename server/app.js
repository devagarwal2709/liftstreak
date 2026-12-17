import privacy from './routes/privacy.js'
import { protect, reportFailure } from './security.js'
import express from 'express'
import { fileURLToPath } from 'node:url'
import { appOrigin, checkProductionConfig } from './reset-email.js'
import { z } from 'zod'
import { prisma } from './db.js'
import cookieParser from 'cookie-parser'
import behaviour from './routes/behaviour.js'
import bodyProgress from './routes/body-progress.js'
import dietPlans from './routes/diet-plans.js'
import meals from './routes/meals.js'
import foods from './routes/foods.js'
import exercises from './routes/exercises.js'
import auth from './routes/auth.js'
import me from './routes/me.js'
import customWorkouts from './routes/custom-workouts.js'
import sessions from './routes/sessions.js'
import coach from './routes/coach.js'
import plans from './routes/plans.js'

export function createApp({ serveFrontend = false } = {}) {
  checkProductionConfig()
  const production = process.env.NODE_ENV === 'production'
  const app = express()
  protect(app)
  app.disable('x-powered-by')
  if (production) {
    const origin = appOrigin()
    app.use('/api', (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      const source = req.get('Origin')
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (source !== origin || req.get('Sec-Fetch-Site') === 'cross-site')) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Request origin is not allowed' } })
      }
      next()
    })
  }
  app.use('/api/v1/me/local-import', express.json({ limit: '8mb' }))
  app.use('/api/v1/meals', express.json({ limit: '1mb' }))
  app.use(express.json())
  app.use(cookieParser())

  // Is the API up, and can it reach the database?
  app.get('/api/v1/health', async (req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      res.json({ status: 'ok', db: 'up' })
    } catch {
      res.status(503).json({ status: 'error', db: 'down' })
    }
  })

  app.use('/api/v1/meals', meals)
  app.use('/api/v1/foods', foods)
  app.use('/api/v1/exercises', exercises)
  app.use('/api/v1/auth', auth)
  app.use('/api/v1/privacy', privacy)
  app.use('/api/v1/me', me)
  app.use('/api/v1/custom-workouts', customWorkouts)
  app.use('/api/v1/sessions', sessions)
  app.use('/api/v1/coach', coach)
  app.use('/api/v1/plans', plans)
  app.use('/api/v1/behaviour', behaviour)
  app.use('/api/v1/body-progress', bodyProgress)
  app.use('/api/v1/diet-plans', dietPlans)

  // Anything else under /api is an unknown endpoint
  app.use('/api', (req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown endpoint' } })
  })

  if (serveFrontend) {
    const dist = fileURLToPath(new URL('../dist/', import.meta.url))
    app.use('/assets', express.static(dist + 'assets', { immutable: true, maxAge: '1y', fallthrough: false }))
    app.use(express.static(dist, { index: false }))
    app.get('*', (req, res, next) => {
      if (!req.accepts('html') || req.path.includes('.')) return next()
      const page = /^\/(?:home|muscles|settings|plan|onboarding|body-progress|history|workout|nutrition|coach|login|register|forgot-password|reset-password|privacy|exercises(?:\/[^/]+)?)?\/?$/.test(req.path)
      res.status(page ? 200 : 404).set('Cache-Control', 'no-cache').sendFile(dist + (page ? 'index.html' : '404.html'))
    })
  }

  // One error format for the whole API: { error: { code, message } }
  app.use((err, req, res, next) => {
    if (err.accountError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message } })
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid JSON' } })
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request is too large' } })
    }
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        error: { code: 'BAD_REQUEST', message: 'Invalid request', details: z.flattenError(err).fieldErrors },
      })
    }
    if (err.status === 404) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } })
    reportFailure(req)
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } })
  })

  return app
}
