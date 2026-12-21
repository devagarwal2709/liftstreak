import { useFormFeedback } from '../lib/useFormFeedback.js'
import { Icon } from '../ui/Icon.jsx'
import { PageContainer } from '../ui/Layout.jsx'
import { useEffect, useRef, useState } from 'react'
import TrainingNotice from './TrainingNotice.jsx'
import { PageLink as Link, PageNavLink as NavLink } from './MotionLink.jsx'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider.jsx'
import { useAccountData } from '../lib/accountData.jsx'
import { routeWithReturn } from '../lib/routes.js'
import { navLinksFor, recallMode, rememberMode, visitorMode } from '../lib/guestActivity.js'
import BackLink from '../ui/BackLink.jsx'
import Modal from './Modal.jsx'


export default function Layout({ showingLanding = false, back, backLabel, backState, right, pageClass = '', children }) {
  useFormFeedback()
  const { pathname, search, key } = useLocation()
  const navigate = useNavigate()
  const content = useRef(null)
  useEffect(() => {
    if (key === "default" && document.activeElement === document.body) return
    if (document.activeElement === document.body || document.activeElement?.closest('.site-nav')) {
      content.current?.focus({ preventScroll: true })
    }
  }, [pathname])
  // Sticky side panels sit below the header, whatever height it has at this width.
  useEffect(() => {
    const nav = document.querySelector('.site-nav')
    if (!nav) return undefined
    const publish = () => document.documentElement.style.setProperty('--site-nav-h', nav.getBoundingClientRect().height + 'px')
    publish()
    const watcher = new ResizeObserver(publish)
    watcher.observe(nav)
    return () => watcher.disconnect()
  }, [])
  // Some phone keyboards resize only the visual viewport.
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    function updateViewport() {
      const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
      const covered = editing && viewport.scale === 1 && window.innerHeight - viewport.height > 100
      root.toggleAttribute('data-keyboard', Boolean(covered))
      if (covered) {
        root.style.setProperty('--visible-height', viewport.height + 'px')
        root.style.setProperty('--visible-top', viewport.offsetTop + 'px')
      }
    }
    const events = [[viewport, 'resize'], [viewport, 'scroll'], [document, 'focusin'], [document, 'focusout']]
    events.forEach(([target, event]) => target.addEventListener(event, updateViewport))
    return () => {
      events.forEach(([target, event]) => target.removeEventListener(event, updateViewport))
      root.removeAttribute('data-keyboard')
      root.style.removeProperty('--visible-height')
      root.style.removeProperty('--visible-top')
    }
  }, [])
  const setupSection = pathname === '/onboarding'
    ? new URLSearchParams(search).get('setup') === 'nutrition' ? '/nutrition' : '/plan'
    : null
  const { user, loading, logout } = useAuth()
  const { data, error, reload, notice, pendingImport, decideImport, importBusy, importError } = useAccountData()
  // Which tabs to show. While we are still checking the login, reuse what this tab showed last time so the bar does not jump.
  const mode = loading ? recallMode() : visitorMode(user)
  useEffect(() => { if (!loading) rememberMode(mode) }, [loading, mode])
  const links = navLinksFor(mode, pathname)
  if (pathname === '/' && !showingLanding && mode === 'new') links.splice(1, 0, ['/', 'Today'])
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const importCounts = pendingImport && [
    [pendingImport.sessions.length, 'scheduled workout'], [pendingImport.custom.length, 'custom workout record'],
    [pendingImport.diary?.entries.length, 'food log item'], [pendingImport.metrics.length, 'body measurement'],
    [pendingImport.favourites.length, 'favourite'],
  ].filter(([count]) => count)

  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)
  const accountMenu = useRef(null)
  const bell = useRef(null)
  useEffect(() => {
    function dismiss({ target }) {
      for (const panel of [accountMenu.current, bell.current]) {
        if (panel?.open && !panel.contains(target) && !confirming) panel.open = false
      }
      if (!menuButton.current?.contains(target) && !target.closest('#site-links')) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [confirming])
  function cancelLogout() {
    setConfirming(false)
    if (accountMenu.current) {
      accountMenu.current.open = false
      const summary = accountMenu.current.querySelector('summary')
      requestAnimationFrame(() => summary?.focus())
    }
  }
  const [logoutError, setLogoutError] = useState('')
  const doLogout = async () => {
    try { await logout(); navigate('/home', { replace: true }) }
    catch { setLogoutError('Could not log out. Check your connection and try again.') }
  }

  return (
    <>
      <a className="skip-content" href="#main-content" onClick={e => {
        e.preventDefault()
        setMenuOpen(false)
        if (accountMenu.current) accountMenu.current.open = false
        content.current?.focus()
      }}>Skip to content</a>
      <nav onKeyDown={event => {
        if (event.key !== 'Escape') return
        if (bell.current?.open) {
          bell.current.open = false
          bell.current.querySelector('summary').focus()
        } else if (accountMenu.current?.open) {
          accountMenu.current.open = false
          accountMenu.current.querySelector('summary')?.focus()
        } else if (menuOpen) { setMenuOpen(false); menuButton.current?.focus() }
      }} className={'site-nav' + (pathname === '/muscles' ? ' atlas-navigation' : '')} aria-label="Primary">
        <div className="site-bar">
          <Link to="/home" className="logo site-brand" aria-label="LiftStreak homepage"><i className="brand-mark" aria-hidden="true" />LIFT<span>STREAK</span></Link>
          <button type="button" ref={menuButton} className="account-link menu-toggle" aria-expanded={menuOpen}
            aria-controls="site-links" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu"><span className="menu-bars" aria-hidden="true" /></button>
          <div id="site-links" className={'site-links' + (menuOpen ? ' menu-open' : '')}>
            {links.map(([to, label]) =>
              to === setupSection || (showingLanding && to === '/home') || (pathname === '/muscles' && to === '/exercises')
                ? <Link className="active" aria-current="page" to={to} key={to} onClick={() => setMenuOpen(false)}>{label}</Link>
                : <NavLink end={to === '/'} onClick={() => setMenuOpen(false)} key={to} to={to}>{label}</NavLink>
            )}
          </div>
          <div className="site-account">
            {pathname === '/muscles' && <details ref={bell} className="account-menu"><summary className="account-link atlas-reminders" aria-label="In-app reminders">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8M10 20h4" />
              </svg>
            </summary><div className="account-panel"><Link to="/settings?reminders=1">Reminder settings</Link></div></details>}
            {user
              ? <details ref={accountMenu} className="account-menu">
                  <summary className="account-link">Account</summary>
                  <div className="account-panel">
                    <p>{user.email}</p>
                    <NavLink to="/settings" onClick={() => { accountMenu.current.open = false }}>Settings</NavLink>
                    <NavLink to="/privacy" onClick={() => { accountMenu.current.open = false }}>Privacy and account</NavLink>
                    <button type="button" onClick={() => { setLogoutError(''); setConfirming(true) }}>Log out</button>
                  </div>
                </details>
              : !loading && <Link to={routeWithReturn('/login', pathname === '/home' ? '' : pathname + search)} className="account-link">
                  Log in <span aria-hidden="true"><Icon name="arrow" size={16} /></span>
                </Link>}
          </div>
        </div>
        {(pageClass === 'home-page' || pageClass === 'exercise-guide-page') && <div className="reading-progress" aria-hidden="true" />}
      </nav>
      {!['/','/home','/plan','/privacy','/login','/register','/forgot-password','/reset-password','/onboarding'].includes(pathname) && <TrainingNotice/>}
      <PageContainer main ref={content} className={'page ' + pageClass}
        variant={['/login','/register','/forgot-password','/reset-password'].includes(pathname) ? 'narrow'
          : ['/onboarding','/settings','/privacy','/coach'].includes(pathname) || pathname.startsWith('/exercises/') ? 'reading' : 'app'}>
        {(back || right) && <div className="page-tools">
          {back && <BackLink fallback={back} label={backLabel} state={backState} />}
          {right}
        </div>}
        {error && <p className="error" role="alert">{error} <button className="amber-link" onClick={reload}>Try again</button></p>}
        {data.sync && notice.startsWith('Sync pending') ? <div className="workout-sync sync-queue">
          <span role="status">{syncing ? 'Syncing…' : notice}</span>
          <button className="amber-link" disabled={syncing} onClick={async () => {
            setSyncing(true)
            setSyncError('')
            try { await data.sync() }
            catch { setSyncError('Couldn’t check offline storage. Reopen this tab to retry.') }
            finally { setSyncing(false) }
          }}>Try sync again</button>
          {syncError && <span role="alert">{syncError}</span>}
          <details><summary>Sync options</summary>
          <button className="btn-ghost is-destructive" disabled={syncing} onClick={async () => {
          if (window.confirm('Discard all unsynced changes for this account on this device and reload your saved workout?')) {
            await data.discardPending()
            window.location.reload()
          }
        }}>Discard unsynced changes</button></details>
        </div> : notice && <p className="notice" role="status">{notice}</p>}
        {children}
      </PageContainer>
      <footer className="site-footer">
        <div className="site-bar">
          <Link to="/home" className="logo site-brand" aria-label="LiftStreak homepage"><i className="brand-mark" aria-hidden="true" />LIFT<span>STREAK</span></Link>
          <small>© {new Date().getFullYear()} LiftStreak</small>
          <Link to="/settings" className="nav-link">Settings</Link>
          <Link to="/privacy" className="nav-link">Privacy and account</Link>
          <Link to="/exercises" className="nav-link">Exercise library</Link>
          <Link to="/muscles" className="nav-link">Muscle map</Link>
        </div>
      </footer>

      <Modal open={confirming} titleId="logout-title" descriptionId="logout-copy" onClose={cancelLogout}>
        {logoutError && <p role="alert" className="error">{logoutError}</p>}
        <h2 className="lg" id="logout-title">Log out?</h2>
        <p id="logout-copy" className="muted small">You'll need to log in again to get back to your account.</p>
        <div className="btn-row">
          <button className="btn-primary is-destructive grow" onClick={doLogout}>Yes, log out</button>
          <button className="btn-ghost" data-initial-focus onClick={cancelLogout}>Cancel</button>
        </div>
      </Modal>

      <Modal open={Boolean(pendingImport && user?.privacyConsentAt !== null)} titleId="local-import-title" descriptionId="local-import-description">
        <h2 className="lg" id="local-import-title">Copy your browser data to this account?</h2>
        <p id="local-import-description" className="muted small">Bring your saved profile, workouts, meals, measurements, favourites and training preferences into this empty account. You can then access them on other devices.</p>
        {importCounts?.length > 0 && <p className="muted small">Ready to copy · {importCounts.map(([count, label]) =>
          count + ' ' + label + (count === 1 ? '' : 's')).join(' · ')}</p>}
        <p className="muted small">Import is available while the account is empty. Your browser copy stays here either way. LiftStreak remembers your choice for this account.</p>
        {importError && <p className="error" role="alert">{importError}</p>}
        <div className="btn-row">
          <button className="btn-primary grow" disabled={importBusy} onClick={() => decideImport('import')}>Import my data</button>
          <button className="btn-ghost" disabled={importBusy} onClick={() => decideImport('skip')}>Skip import</button>
        </div>
      </Modal>
    </>
  )
}
