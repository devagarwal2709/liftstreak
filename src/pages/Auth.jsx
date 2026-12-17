import { useRef, useState } from 'react'
import { useAccountData } from '../lib/accountData.jsx'
import { Navigate, Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import FormField from '../components/FormField.jsx'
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
  const [notice, setNotice] = useState(location.state?.notice || '')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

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
        navigate('/login', { state: { notice: 'Password updated. Log in with your new password.' } })
      }
    } catch (err) {
      if (err.code === 'INVALID_TOKEN') setInvalid(true)
      setError(err.message)
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  if (mode === 'reset' && (invalid || !/^[a-f0-9]{64}$/i.test(token))) {
    return <Layout pageClass="auth-page"><h1>Invalid or expired reset link</h1>
      <Link className="btn-primary" to="/forgot-password">Request a new link</Link></Layout>
  }
  if (user && mode === 'register' && location.state?.registered) {
    if (ready && !pendingImport) return <Navigate replace to={returnDestination(params.get('returnTo'), profile ? '/' : '/onboarding')} />
    return <Layout pageClass="auth-page"><h1>Account created</h1></Layout>
  }
  // Already logged in? Don't show the login or register form again.
  if (user && signingIn) {
    return (
      <Layout back="/home" backLabel="Homepage" pageClass="auth-page">
        <div className="card auth-panel">
          <h1>You’re logged in</h1>
          <p className="muted">Signed in as <strong>{user.email}</strong>.</p>
          <Link to={destination} className="btn-primary">{destination === '/' ? 'Go to Today' : 'Continue to your page'} →</Link>
        </div>
      </Layout>
    )
  }

  return (
    <Layout back="/home" backLabel="Homepage" pageClass="auth-page">
      <section className="card auth-panel" aria-labelledby="account-title">
        <header><h1 id="account-title">{m.title}</h1>{m.detail && <p className="muted">{m.detail}</p>}</header>

        <form className="auth-form" onSubmit={submit}>
          {notice && <div className="notice" role="status">{notice}</div>}

          {m.email && (
            <FormField id="account-email" label="Email">
              <input id="account-email" className="field-control" name="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
            </FormField>
          )}
          {m.password && (
            <>
              <FormField id="account-password" label={mode === 'reset' ? 'New password' : 'Password'}>
                <div className="password-field">
                  <input
                    id="account-password" className="field-control" name="password" type={visible ? 'text' : 'password'}
                    required value={password} onChange={e => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    aria-describedby={needsStrongPassword ? 'password-rules' : undefined}
                  />
                  <button type="button" className="btn-ghost sm password-toggle" onClick={() => setVisible(value => !value)} aria-controls="account-password">
                    {visible ? 'Hide' : 'Show'}<span className="count-accessible"> password</span>
                  </button>
                </div>
              </FormField>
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
          {error && <div className="error" role="alert">{error}</div>}

          {mode === 'register' && <label className="privacy-consent"><input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} /> I agree to LiftStreak processing my workout and nutrition data as described in the <Link to="/privacy">privacy notice</Link>.</label>}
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
    </Layout>
  )
}
