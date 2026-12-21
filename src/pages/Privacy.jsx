import { PageHeader } from '../ui/Layout.jsx'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import Modal from '../components/Modal.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { api } from '../lib/api.js'
import { clearOffline } from '../lib/offlineWorkout.js'
import { returnDestination } from '../lib/routes.js'

export default function Privacy() {
  const { user, acceptPrivacy } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [params] = useSearchParams()
  const [error,setError] = useState('')
  const [accepting,setAccepting] = useState(false)
  async function consent() {
    setAccepting(true)
    setError('')
    try {
      await acceptPrivacy()
      navigate(returnDestination(params.get('returnTo')), { replace: true })
    } catch (err) { setError(err.message) }
    finally { setAccepting(false) }
  }
  return <Layout back={user?.privacyConsentAt === null ? null : "/"} backLabel="Today" pageClass="privacy-page"><PageHeader title="Privacy and account" />
    <p>Guest records stay in this browser. Log in to sync account records across devices.</p>
    <p>LiftStreak stores your email for login and password recovery. Your profile, body measurements, meals, workouts and Coach chats support your plans and progress.</p>
    <p>Vercel hosts the app, Neon stores account records and Brevo delivers reset emails.</p>
    <h2>What Coach shares</h2>
    <p>LiftStreak can answer questions locally. When AI is enabled and used for a reply, we send your question to a separate AI provider (OpenAI or Groq, depending on configuration) to generate the answer.</p>
    <p>Depending on your question and available records, this may include recent chat messages, your workout plan, recent sets and weights, matching exercises and a summary of how often you completed planned workouts. Food or nutrition questions may also include relevant meal and nutrient summaries.</p>
    <h2>Storage and deletion</h2>
    <p>Workout sets saved offline stay on this device until they sync. Use your own browser for private training. Account deletion removes live records. Encrypted backup copies expire under the backup retention schedule.</p>
    {user?.privacyConsentAt === null && <button className="btn-primary" disabled={accepting} onClick={consent}>
      {accepting ? 'Saving your preference…' : 'I agree to this use of my data'}
    </button>}
    {error && <p role="alert" className="error">{error}</p>}
    {user ? <AccountControls /> : <p role="status">{state?.deletionNotice}</p>}
  </Layout>
}

export function AccountControls() {
  const { user, forgetSession } = useAuth()
  const navigate = useNavigate()
  const [password,setPassword] = useState('')
  const [message,setMessage] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [deleting,setDeleting] = useState(false)
  const [exporting,setExporting] = useState(false)
  async function remove(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('DELETE','/privacy',{password})
      let notice = 'Account deleted.'
      try {
        await clearOffline(user.id)
        const ownerPrefix = JSON.stringify([user.id]).slice(0, -1) + ','
        for (const key of Object.keys(sessionStorage)) {
          if (['gf-routine-draft-', 'gf-food-drafts-'].some(prefix => key === prefix + user.id) ||
            ['gf-set-draft-', 'gf-rest-timer-', 'gf-exercise-timer-'].some(prefix => key.startsWith(prefix + ownerPrefix))) {
            sessionStorage.removeItem(key)
          }
        }
      } catch { notice = 'Account deleted. This browser couldn’t clear its offline account data.' }
      navigate('/privacy', { replace: true, state: { deletionNotice: notice } })
      forgetSession()
    } catch (err) { setError(err.message) }
    finally { setPassword(''); setBusy(false) }
  }
  async function download() {
    setExporting(true); setError(''); setMessage('')
    try {
      const account = await api('GET','/privacy/export')
      const url = URL.createObjectURL(new Blob([JSON.stringify(account,null,2)],{type:'application/json'}))
      const link = document.createElement('a')
      link.href = url
      link.download = 'liftstreak-account.json'
      link.click()
      setMessage('Your account download has started.')
      setTimeout(() => URL.revokeObjectURL(url),1000)
    } catch (err) { setError(err.message) }
    finally { setExporting(false) }
  }
  if (!user) return null
  return <>
    <section className="card stack"><h2>Export account data</h2>
      <p>The JSON download includes your account profile, plans, logs, measurements, favourites, reminders and Coach chats.</p>
      <p className="muted small">Sync offline sets first to include them in your download.</p>
      <button className="btn-ghost" disabled={exporting} onClick={download}>{exporting ? 'Preparing download…' : 'Download my data'}</button>
      <p role="status" className={message ? 'notice' : 'count-accessible'}>{message}</p>
      {!deleting && error && <p role="alert" className="error">{error}</p>}
    </section>
    <section className="card stack"><h2>Delete account</h2>
      <p>Deletion permanently removes your account and saved records. Download a copy first.</p>
      <button className="btn-ghost is-destructive" type="button" disabled={exporting} onClick={() => {
        setError(''); setDeleting(true)
      }}>Delete my account</button>
    </section>
    <Modal open={deleting} titleId="account-delete-title" descriptionId="account-delete-copy" onClose={busy ? undefined : () => {
      setPassword(''); setDeleting(false); setError('')
    }}>
      <h2 id="account-delete-title">Permanently delete your account?</h2>
      <p id="account-delete-copy">This permanently deletes your account, plans, workouts, food diary, measurements, favourites, reminders and Coach chats. Guest records stay in this browser. Enter your current password to confirm.</p>
      <form className="stack" onSubmit={remove}>
        <label>Current password<input className="search-input" type="password" autoComplete="current-password"
          required maxLength={128} disabled={busy} value={password} onChange={event => setPassword(event.target.value)} /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="btn-row modal-actions">
          <button className="btn-primary is-destructive" disabled={busy}>{busy ? 'Deleting…' : 'Delete account permanently'}</button>
          <button className="btn-ghost" type="button" data-initial-focus disabled={busy} onClick={() => {
            setPassword(''); setDeleting(false); setError('')
          }}>Cancel</button>
        </div>
      </form>
    </Modal>
    </>
}
