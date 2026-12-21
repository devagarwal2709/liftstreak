import { PageHeader } from './ui/Layout.jsx'
import { Skeleton } from './ui/Feedback.jsx'
import { Component, lazy, Suspense, useLayoutEffect } from 'react'
import { Link, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './lib/AuthProvider.jsx'
import { returnDestination, routeWithReturn } from './lib/routes.js'
import { rememberRoute } from './ui/BackLink.jsx'
import { usePageTitle } from './lib/usePageTitle.js'
import Settings from './pages/Settings.jsx'
import Privacy from './pages/Privacy.jsx'
import Layout from './components/Layout.jsx'
import Home, { PublicHome } from './pages/Home.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Plan from './pages/Plan.jsx'
import Workout from './pages/Workout.jsx'
import Exercise from './pages/Exercise.jsx'
import Auth from './pages/Auth.jsx'
import Exercises from './pages/Exercises.jsx'
const Nutrition = lazy(() => import('./pages/Nutrition.jsx'))
const Coach = lazy(() => import('./pages/Coach.jsx'))

const MuscleExplorer = lazy(() => import('./pages/MuscleExplorer.jsx'))
const BodyProgress = lazy(() => import('./pages/BodyProgress.jsx'))
const History = lazy(() => import('./pages/History.jsx'))

const pages = {
  '/': ['Today', 'Build a beginner training plan, log workouts and meals, and track progress.'],
  '/home': ['Home', 'Explore workout plans, the exercise library, and food tracking.'],
  '/plan': ['Training plan', 'See your training schedule and upcoming workouts.'],
  '/workout': ['Workout', 'Log sets, reps and weights for your current session.'],
  '/history': ['Workout history', 'Review past sessions and completed lifts.'],
  '/body-progress': ['Body progress', 'Review body measurements and trends over time.'],
  '/nutrition': ['Nutrition', 'Plan meals, log portions and review daily nutrition.'],
  '/coach': ['Coach', 'Ask about your saved workouts, meals and training progress.'],
  '/muscles': ['Muscle Target Map', 'Explore front and back anatomy and discover exercises by muscle group.'],
  '/exercises': ['Exercise library', 'Find exercises by muscle group, equipment and experience level.'],
  '/onboarding': ['Build your plan', 'Choose your goals, schedule and equipment to build a training plan.'],
  '/login': ['Log in', 'Log in to access your saved LiftStreak data.'],
  '/register': ['Create an account', 'Create an account to sync your training across devices.'],
  '/forgot-password': ['Forgot password', 'Request a password reset email for your LiftStreak account.'],
  '/reset-password': ['Reset password', 'Choose a new password for your LiftStreak account.'],
  ...(import.meta.env.DEV ? {
    '/dev/ui': ['Interface gallery', 'Shared LiftStreak controls and states.'],
    '/dev/audit-fixtures': ['Audit fixtures', 'Layout detection examples.'],
  } : {}),
  '/settings': ['Settings','Manage your profile and reset selected records.'],
  '/privacy': ['Privacy and account', 'Review data use, export your records or delete your account.'],
}

function PendingPage({ label, children, list = true }) {
  return <Suspense fallback={<main className="page">
    <h1 className="count-accessible">{label}</h1>
    <Skeleton label={label} shape={list ? 'list' : 'text'} rows={list ? 6 : 1} />
  </main>}>{children}</Suspense>
}

function NotFound() {
  return <Layout><PageHeader title="Page not found" /><p>This link does not lead to a LiftStreak page.</p>
    <div className="btn-row">
      <Link className="btn-primary" to="/">Go to Today</Link>
    </div>
  </Layout>
}
function ScrollTop() {
  const { pathname, search } = useLocation()
  const [title, description] = pages[pathname.replace(/\/$/, '') || '/'] ||
    (/^\/exercises\/[^/]+\/?$/.test(pathname) ? ['Exercise guide', 'Learn the movement and muscles worked.'] :
      ['Page not found', 'Return to LiftStreak to find your plan or browse exercises.'])
  usePageTitle(title === 'Exercise guide' ? null : title)
  useLayoutEffect(() => { rememberRoute(pathname, search) }, [pathname, search])
  useLayoutEffect(() => {
    document.querySelector('meta[name="description"]').content = description
    const canonical = document.querySelector('link[rel="canonical"]')
    if (canonical) canonical.href = new URL(canonical.href).origin + (pathname === '/home' ? '/' : pathname)
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

// If a page crashes, show the error instead of a blank screen
class Boundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error(error, info) }
  render() {
    if (this.state.error) {
      return (
        <main style={{ padding: 24, color: '#F0EFED', fontFamily: 'monospace' }}>
          <h1>Something broke on this page</h1>
          <p>Reload the page to try again.</p>
          <a href={window.location.href} style={{ color: 'var(--color-accent)' }}>Reload</a>
        </main>
      )
    }
    return this.props.children
  }
}

const AuditFixtures = import.meta.env.DEV ? lazy(() => import('./pages/AuditFixtures.jsx')) : null
const Gallery = import.meta.env.DEV ? lazy(() => import('./ui/Gallery.jsx')) : null

export default function App() {
  const { pathname, search } = useLocation()
  const { user } = useAuth()
  const path = pathname.replace(/\/$/, '')
  if (user?.privacyConsentAt === null && path !== '/privacy') {
    const destination = path === '/login' || path === '/register'
      ? returnDestination(new URLSearchParams(search).get('returnTo'))
      : pathname + search
    return <Navigate to={routeWithReturn('/privacy', destination)} replace />
  }
  return (
    <>
      <div id="page-announcement" className="count-accessible" aria-live="polite" aria-atomic="true" />
      <ScrollTop />
      <Boundary key={pathname}>
        <Routes>
          {AuditFixtures && <Route path="/dev/audit-fixtures" element={<Suspense fallback={null}><AuditFixtures /></Suspense>} />}
          {Gallery && <Route path="/dev/ui" element={<Suspense fallback={null}><Gallery /></Suspense>} />}
          <Route path="/settings" element={<Settings />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<PublicHome />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/plan" element={<Plan />} />
          <Route path="/body-progress" element={<PendingPage label="Loading progress…"><BodyProgress /></PendingPage>} />
          <Route path="/history" element={<PendingPage label="Loading history…"><History /></PendingPage>} />
          <Route path="/workout" element={<Workout />} />
          <Route path="/muscles" element={<PendingPage label="Opening muscle explorer…"><MuscleExplorer /></PendingPage>} />
          <Route path="/exercises" element={<Exercises />} />
          <Route path="/exercises/:slug" element={<Exercise />} />
          <Route path="/nutrition" element={<PendingPage label="Opening nutrition…"><Nutrition /></PendingPage>} />
          <Route path="/coach" element={<PendingPage label="Opening Coach…" list={false}><Coach /></PendingPage>} />
          <Route path="/login" element={<Auth key="login" mode="login" />} />
          <Route path="/register" element={<Auth key="register" mode="register" />} />
          <Route path="/forgot-password" element={<Auth key="forgot" mode="forgot" />} />
          <Route path="/reset-password" element={<Auth key="reset" mode="reset" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Boundary>
    </>
  )
}
