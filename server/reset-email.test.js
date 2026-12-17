import { afterEach, expect, it, vi } from 'vitest'
import { appOrigin, checkProductionConfig, sendPasswordReset } from './reset-email.js'

const env = {
  NODE_ENV: 'production', RENDER_EXTERNAL_URL: 'https://gymforge.example',
  DATABASE_URL: 'postgresql://example', JWT_SECRET: 'test',
  BREVO_API_KEY: 'test-key', BREVO_SENDER_EMAIL: 'gymforge-owner@gmail.com',
}

afterEach(() => vi.unstubAllGlobals())

it('requires a public HTTPS origin and configured sender in production', () => {
  expect(appOrigin(env)).toBe('https://gymforge.example')
  expect(() => checkProductionConfig(env)).not.toThrow()
  expect(() => appOrigin({ ...env, APP_URL: 'http://localhost:4000' })).toThrow('HTTPS')
  expect(() => checkProductionConfig({ ...env, BREVO_SENDER_EMAIL: '' })).toThrow('BREVO_SENDER_EMAIL')
})

it('uses the stable Vercel project URL in production and the deployment URL for previews', () => {
  const vercel = {
    ...env,
    VERCEL_PROJECT_PRODUCTION_URL: 'gymforge.vercel.app',
    VERCEL_URL: 'gymforge-preview.vercel.app',
    VERCEL_ENV: 'production',
  }
  expect(appOrigin(vercel)).toBe('https://gymforge.vercel.app')
  expect(appOrigin({ ...vercel, VERCEL_ENV: 'preview' })).toBe('https://gymforge-preview.vercel.app')
  expect(appOrigin({ ...vercel, APP_URL: 'https://gym.example.com' })).toBe('https://gym.example.com')
})

it('uses the Vercel project host for a password-reset link', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', request)
  await sendPasswordReset('athlete@example.com', 'sample-token', {
    ...env, VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'gymforge.vercel.app',
  })
  expect(JSON.parse(request.mock.calls[0][1].body).textContent)
    .toContain('https://gymforge.vercel.app/reset-password?token=sample-token')
})

it('sends a reset link to the stored address through the provider', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', request)
  await sendPasswordReset('athlete@example.com', 'token & value', env)
  const [endpoint, options] = request.mock.calls[0]
  const payload = JSON.parse(options.body)
  expect(endpoint).toBe('https://api.brevo.com/v3/smtp/email')
  expect(options.headers['api-key']).toBe('test-key')
  expect(payload.sender).toEqual({ name: 'LiftStreak', email: 'gymforge-owner@gmail.com' })
  expect(payload.to).toEqual([{ email: 'athlete@example.com' }])
  expect(payload.textContent).toContain('https://gymforge.example/reset-password?token=token%20%26%20value')
})

it('reports a rejected message to the caller', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }))
  await expect(sendPasswordReset('athlete@example.com', 'token', env)).rejects.toThrow('429')
})

it.each(['https://gymforge-w857.vercel.app/', 'https://gymforge-v3qx.onrender.com'])('retires the former production origin %s', async old => {
  const config = { ...env, VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'liftstreak.vercel.app', APP_URL: old }
  expect(appOrigin(config)).toBe('https://liftstreak.vercel.app')
  const request = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', request)
  await sendPasswordReset('athlete@example.com', 'sample-token', config)
  expect(JSON.parse(request.mock.calls[0][1].body).textContent).toContain('https://liftstreak.vercel.app/reset-password')
})
