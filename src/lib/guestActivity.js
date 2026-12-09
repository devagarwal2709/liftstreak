// Has this browser got anything saved by a visitor who is not logged in?
// Used to decide which tabs make sense: a brand-new visitor has nothing behind Workout or History yet.
const EXACT = ['gf_profile', 'gf_diet_plan']
const PREFIXES = ['gf_session_', 'gf_custom_workout_', 'gf_diary_', 'gf_body_']

export function hasLocalActivity() {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) || ''
      if (EXACT.includes(key) || PREFIXES.some(prefix => key.startsWith(prefix))) return true
    }
  } catch {
    // Storage can be blocked in private windows. Treat that as a new visitor.
  }
  return false
}

// 'account'   - logged in: every tab
// 'returning' - not logged in, but has saved activity in this browser: every tab except Coach (needs an account)
// 'new'       - nothing saved yet: only the tabs that lead somewhere useful
export function visitorMode(user) {
  if (user) return 'account'
  return hasLocalActivity() ? 'returning' : 'new'
}

const ALL = [['/', 'Today'], ['/plan', 'Plan'], ['/workout', 'Workout'], ['/history', 'History'],
  ['/exercises', 'Exercises'], ['/nutrition', 'Nutrition'], ['/coach', 'Coach']]
const NEW_VISITOR = ['/home', '/plan', '/exercises', '/nutrition']

// The tab list for one visitor. The tab for the page you are on always stays visible, so you never lose your place.
export function navLinksFor(mode, pathname) {
  const first = mode === 'new' ? ['/home', 'Home'] : ALL[0]
  return [first, ...ALL.slice(1)].filter(([to]) => {
    if (mode === 'account') return true
    if (mode === 'returning') return to !== '/coach' || pathname.startsWith('/coach')
    return NEW_VISITOR.includes(to) || (to !== '/home' && pathname.startsWith(to))
  })
}

// The last known mode is remembered so the tab bar does not jump while the login check is still running.
const MODE_KEY = 'ls_nav_mode'
export function recallMode() {
  try { return localStorage.getItem(MODE_KEY) || visitorMode(null) } catch { return visitorMode(null) }
}
export function rememberMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode) } catch {
    // Not being able to remember it only means a small flicker next time.
  }
}
