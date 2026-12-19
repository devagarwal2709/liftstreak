import { afterEach, expect, it, vi } from 'vitest'
import { hasLocalActivity, visitorMode, navLinksFor } from './guestActivity.js'

afterEach(() => vi.unstubAllGlobals())

function storage(...keys) {
  vi.stubGlobal('localStorage', { length: keys.length, key: i => keys[i] })
}

it.each(['gf_profile', 'gf_diet_plan', 'gf_session_today', 'gf_custom_workout_1', 'gf_diary_today', 'gf_body_weight'])(
  'recognises saved activity for %s', key => {
    storage('ls_nav_mode', key)
    expect(hasLocalActivity()).toBe(true)
  })

it('ignores preferences and unrelated keys', () => {
  storage('ls_motion', 'gf_profile_old', 'other_gf_session_1')
  expect(hasLocalActivity()).toBe(false)
})

it('handles blocked browser storage', () => {
  vi.stubGlobal('localStorage', { get length() { throw new Error('blocked') } })
  expect(hasLocalActivity()).toBe(false)
  expect(visitorMode(null)).toBe('new')
})

const tabs = (mode, path = '/') => navLinksFor(mode, path).map(([to]) => to)
const returning = ['/home', '/', '/plan', '/workout', '/history', '/exercises', '/nutrition']

it('shows starter tabs and keeps the current workout tab for new guests', () => {
  storage()
  expect(visitorMode(null)).toBe('new')
  expect(tabs('new')).toEqual(['/home', '/plan', '/exercises', '/nutrition'])
  expect(tabs('new', '/workout')).toEqual(['/home', '/plan', '/workout', '/exercises', '/nutrition'])
})

it('keeps Coach visible for returning guests only on that route', () => {
  storage('gf_profile')
  expect(visitorMode(null)).toBe('returning')
  expect(tabs('returning')).toEqual(returning)
  expect(tabs('returning', '/coach')).toEqual([...returning, '/coach'])
})

it('shows all tabs for accounts even with guest data', () => {
  storage('gf_profile')
  expect(visitorMode({ id: 1 })).toBe('account')
  expect(tabs('account')).toEqual([...returning, '/coach'])
})
