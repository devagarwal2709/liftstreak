import { Link, useLocation, useNavigate } from 'react-router-dom'
import { returnDestination } from '../lib/routes.js'

/** @type {Record<string, string>} */
const labels = {
  '/': 'Today', '/home': 'Homepage', '/plan': 'Plan', '/history': 'History', '/settings': 'Settings',
  '/onboarding': 'Setup', '/workout': 'Workout', '/exercises': 'Library', '/muscles': 'Muscle map',
  '/nutrition': 'Nutrition', '/body-progress': 'Body progress', '/coach': 'Coach', '/privacy': 'Privacy and account',
  '/register': 'Create an account', '/login': 'Log in', '/forgot-password': 'Forgot password',
}

// Only trust history entries seen by this app.
const entries = new Map()
/** @param {string} pathname @param {string} search */
export function rememberRoute(pathname, search) {
  // A manually entered hash has no router index. The next pushed route starts at 1.
  if (window.history.state?.idx == null) entries.clear()
  entries.set(window.history.state?.idx ?? 0, pathname + (pathname === '/reset-password' ? '' : search))
}

/** @param {{fallback: string, label: string, state?: unknown}} props */
export default function BackLink({ fallback, label, state }) {
  const location = useLocation()
  const navigate = useNavigate()
  const previous = entries.get(window.history.state?.idx - 1)
  const path = previous?.split('?')[0]
  const back = previous && previous !== location.pathname + location.search &&
    (Object.hasOwn(labels, path) || /^\/exercises\/[^/]+$/.test(path))
  const origin = returnDestination(location.state?.from, '')
  const to = back ? previous : (origin && origin.split('?')[0] !== fallback.split('?')[0] ? origin : fallback)
  const text = back ? labels[path] || 'Exercise guide' : labels[origin.split('?')[0]] || label
  return <Link to={to} state={state} className="nav-back" onClick={event => {
    if (!back || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(-1)
  }}>← {text}</Link>
}
