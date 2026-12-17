import { describe, expect, it } from 'vitest'
import { returnDestination, routeWithReturn } from './routes.js'

describe('account navigation', () => {
  it('keeps the destination and its query through an account screen', () => {
    const destination = '/exercises?q=bench+press&favOnly=1'
    const login = new URL(routeWithReturn('/login', destination), 'https://liftstreak.example')
    expect(returnDestination(login.searchParams.get('returnTo'))).toBe(destination)
    expect(returnDestination('/exercises/Barbell_Bench_Press')).toBe('/exercises/Barbell_Bench_Press')
  })

  it('uses the supplied fallback only when the return path is invalid', () => {
    expect(returnDestination('/workout?mode=custom', '/onboarding')).toBe('/workout?mode=custom')
    for (const value of [null, undefined, 42, '/plan?x=%0A', '/register']) {
      expect(returnDestination(value, '/onboarding')).toBe('/onboarding')
    }
  })

  it('preserves a selected muscle', () => expect(returnDestination('/muscles?muscle=biceps')).toBe('/muscles?muscle=biceps'))

  it.each([
    '/plan?go=https://example.com', '/plan?x=//evil', '/plan?x=%5Cevil', '/plan?next=%2F%2Fevil', '/plan?x=%zz',
    'https://example.com', '//example.com', '/\\example.com', '/%2f%2fexample.com',
    '/workout/../login', '/login?returnTo=/coach', '/reset-password', '/not-a-page', '/#//example.com',
  ])('falls back to Today for %s', value => {
    expect(returnDestination(value)).toBe('/')
    expect(routeWithReturn('/login', value)).toBe('/login')
  })
})
