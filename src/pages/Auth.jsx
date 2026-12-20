import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { useEffect, useRef, useState } from 'react'
import { useAccountData } from '../lib/accountData.jsx'
import { Navigate, Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Field } from '../ui/Controls.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { api } from '../lib/api.js'
import { returnDestination, routeWithReturn } from '../lib/routes.js'

const MODES = {
  login: { title: 'Log in', detail: 'Access your saved workouts, plans, and progress.', button: 'Log in', pending: 'Logging in…', email: true, password: true },
  register: { title: 'Create your account', detail: 'Save your LiftStreak records and access them on other devices.', button: 'Create account', pending: 'Creating account…', email: true, password: true },
  forgot: { title: 'Forgot your password?', detail: 'Enter the email you use for LiftStreak to request a reset link.', button: 'Send reset link', pending: 'Sending link…', email: true, password: false },
  reset: { title: 'Choose a new password', button: 'Save password', pending: 'Saving password…', email: false, password: true },
}

// Must match the rules in server/routes/auth.js (the server has the final say)
const RULES = [
  ['At least 8 characters', p => p.length >= 8],
  ['An uppercase letter', p => /[A-Z]/.test(p)],
  ['A lowercase letter', p => /[a-z]/.test(p)],
  ['A number', p => /[0-9]/.test(p)],
]

export default function Auth({ mode }) {
  const m = MODES[mode]
  const { user, loading, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { ready, pendingImport, profile } = useAccountData()
  const [invalid, setInvalid] = useState(false)
  const token = params.get('token') || ''
  const destination = returnDestination(params.get('returnTo'))
  const signingIn = mode === 'login' || mode === 'register'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [issues, setIssues] = useState({})
  function clearIssue(field) {
    setIssues(current => ({ ...current, [field]: '' }))
    setError('')
  }
  const [notice, setNotice] = useState(location.state?.notice || '')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const form = useRef(null)
  useEffect(() => {
    if (!busy && (error || Object.values(issues).some(Boolean)) && !form.current?.matches(":invalid")) {
      form.current?.querySelector('[aria-invalid="true"], .error[role="alert"]')?.focus()
    }
  }, [busy, error, issues])

  useEffect(() => {
    if (notice) form.current?.querySelector('.notice')?.focus()
  }, [notice])
  const needsStrongPassword = m.password && mode !== 'login'
  const passwordOk = !needsStrongPassword || RULES.every(([, test]) => test(password))

  async function submit(e) {
    e.preventDefault()
    if (submitting.current || (signingIn && loading) || !passwordOk || (mode === 'reset' && !token)) return
    submitting.current = true
    setError('')
    setNotice('')
    setBusy(true)
    try {
      if (mode === 'login') {
        await login(email, password)
        navigate(destination, { replace: true })
      } else if (mode === 'register') {
        await register(email, password, consent)
        navigate(location.pathname + location.search, { replace: true, state: { registered: true } })
      } else if (mode === 'forgot') {
        await api('POST', '/auth/forgot', { email })
        setNotice('If that email has an account, check your inbox for a reset link.')
      } else {
        await api('POST', '/auth/reset', { token, password })
        navigate('/login', { replace: true, state: { notice: 'Password updated. Log in with your new password.' } })
      }
    } catch (err) {
      if (err.code === 'INVALID_TOKEN') setInvalid(true)
      if (err.code === 'EMAIL_TAKEN') setIssues({ email: err.message })
      else if (err.code === 'INVALID_CREDENTIALS') setIssues({ password: err.message })
      else setError(err.message)
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  if (mode === 'reset' && (invalid || !/^[a-f0-9]{64}$/i.test(token))) {
    return <Layout pageClass="auth-page"><PageHeader title="Invalid or expired reset link" />
      <Link className="btn-primary" to="/forgot-password">Request a new link</Link> <Link className="btn-ghost" to="/login">Back to log in</Link></Layout>
  }
  if (user && mode === 'register' && location.state?.registered) {
    if (ready && !pendingImport) return <Navigate replace to={returnDestination(params.get('returnTo'), profile ? '/' : '/onboarding')} />
    return <Layout pageClass="auth-page"><PageHeader title="Account created" /></Layout>
  }
  // Already logged in? Don't show the login or register form again.
  if (user && signingIn) {
    return (
      <Layout back="/home" backLabel="Homepage" pageClass="auth-page">
        <div className="card auth-panel">
          <PageHeader title="You’re logged in" />
          <p className="muted">Signed in as <strong>{user.email}</strong>.</p>
          <Link to={destination} className="btn-primary">{destination === '/' ? 'Go to Today' : 'Continue to your page'} <Icon name="arrow" size={16} /></Link>
        </div>
      </Layout>
    )
  }

  return (
    <Layout back="/home" backLabel="Homepage" pageClass="auth-page">
      <div className="auth-layout">
      <section className="card auth-panel" aria-labelledby="account-title">
        <PageHeader className="auth-heading" id="account-title" title={m.title} description={mode === 'login' ? 'After login, return to ' + (destination === '/' ? 'Today' : destination.startsWith('/exercises/') ? 'your exercise' : destination.split('?')[0].slice(1).replaceAll('-', ' ')) + '.' : m.detail} />

        <form ref={form} className="auth-form" onSubmit={submit} onInvalid={event => {
          const { name, validationMessage } = event.target
          setIssues(current => ({ ...current, [name]: validationMessage }))
        }}>
          {notice && <div className="notice" tabIndex={-1} role="status">{notice}</div>}

          {m.email && (
            <Field id="account-email" label="Email" error={issues.email}>{attrs =>
              <input {...attrs} className="field-control" name="email" type="email" autoComplete="email" required value={email} onChange={e => { clearIssue("email"); setEmail(e.target.value) }} />
            }</Field>
          )}
          {m.password && (
            <>
              <Field id="account-password" error={issues.password} label={mode === 'reset' ? 'New password' : 'Password'}>{attrs =>
                <div className="password-field">
                  <input
                    {...attrs} className="field-control" name="password" type={visible ? 'text' : 'password'}
                    required value={password} onChange={e => { clearIssue("password"); setPassword(e.target.value) }}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    aria-describedby={[attrs['aria-describedby'], needsStrongPassword && 'password-rules'].filter(Boolean).join(' ') || undefined}
                  />
                  <button type="button" className="btn-ghost sm password-toggle" onClick={() => setVisible(value => !value)} aria-pressed={visible} aria-controls="account-password">
                    {visible ? 'Hide' : 'Show'}<span className="count-accessible"> password</span>
                  </button>
                </div>
              }</Field>
              {needsStrongPassword && (
                <ul className="pw-rules" id="password-rules">
                  {RULES.map(([label, test]) => (
                    <li key={label} className={test(password) ? 'ok' : ''}><span aria-hidden="true">{test(password) ? '✓' : '○'}</span> {label}</li>
                  ))}
                </ul>
              )}
              {needsStrongPassword && <span role="status" className="count-accessible">
                {password ? `${RULES.filter(([, test]) => test(password)).length} of ${RULES.length} password requirements met.` : ''}
              </span>}
            </>
          )}
          {mode === 'reset' && !token && <div className="error">This link is missing its token. Request a new one.</div>}
          <div className="auth-feedback">{error && <div className="error" tabIndex={-1} role="alert">{error}</div>}</div>

          {mode === 'register' && <p className="small">Guest records stay in this browser. If your account is empty, choose Import my data to copy them into your account or Skip to start fresh.</p>}
          {mode === 'register' && <label className="privacy-consent"><input type="checkbox" name="consent" required checked={consent} aria-invalid={!!issues.consent}
            aria-describedby={issues.consent ? 'consent-error' : undefined} onChange={e => { clearIssue('consent'); setConsent(e.target.checked) }} /> I agree to LiftStreak processing my workout and nutrition data as described in the <Link to="/privacy">privacy notice</Link>.</label>}
          {issues.consent && <p id="consent-error" role="alert" className="error">{issues.consent}</p>}
          <button className="btn-primary" aria-busy={busy} disabled={busy || (signingIn && loading) || !passwordOk || (mode === 'reset' && !token)}>
            {busy ? m.pending : m.button}
          </button>

          <div className="auth-links">
            {mode === 'login' && <><Link to={routeWithReturn('/register', destination)} className="amber-link">Create an account</Link><Link to="/forgot-password" className="amber-link">Forgot password?</Link></>}
            {mode === 'register' && <Link to={routeWithReturn('/login', destination)} className="amber-link">I already have an account</Link>}
            {mode === 'forgot' && <Link to="/login" className="amber-link">Back to log in</Link>}
            {mode === 'reset' && <Link to="/forgot-password" className="amber-link">Request a new link</Link>}
          </div>
        </form>
      </section>
      {mode === 'forgot' ? <aside className="card"><h2>Check your inbox</h2>
        <p>For a registered address, open the email and follow the link to choose a password. Check spam if it’s missing.</p>
        <p>Reset links expire in one hour.</p>
      </aside> : <aside className="auth-benefits">
        <div className="auth-emblem" aria-hidden="true"><i/><i/><i/></div>
        {['Plans that adapt to you', 'History saved across devices', 'A coach that reads your logs'].map(line =>
          <p key={line}><Icon name="check" />{line}</p>)}
      </aside>}
      </div>
    </Layout>
  )
}
