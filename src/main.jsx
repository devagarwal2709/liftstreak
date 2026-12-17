import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './lib/AuthProvider.jsx'
import { AccountDataProvider } from './lib/accountData.jsx'
import './styles/tokens.css'
import './styles.css'
import './styles/touch-targets.css'
import './styles/motion.css'

try {
  document.documentElement.toggleAttribute('data-reduce-motion', localStorage.getItem('ls_reduce_motion') === 'true')
} catch {}

// Keep direct page links and the back button consistent with HashRouter.
if (location.pathname !== '/' && !location.hash.startsWith('#/')) {
  history.replaceState(null, '', '/#' + location.pathname + location.search)
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js?v=' + encodeURIComponent(new URL(import.meta.url).pathname)).catch(() => {})
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <HashRouter>
    <AuthProvider>
      <AccountDataProvider>
        <App />
      </AccountDataProvider>
    </AuthProvider>
  </HashRouter>
)
