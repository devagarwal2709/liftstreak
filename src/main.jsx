import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './lib/AuthProvider.jsx'
import { AccountDataProvider } from './lib/accountData.jsx'
import './styles/tokens.css'
import './styles.css'
import './styles/touch-targets.css'
import './styles/motion.css'

import './lib/useMotionAllowed.js'

// Upgrade old bookmarks and email links before the router reads the URL.
if (location.hash.startsWith('#/')) {
  const target = new URL(location.origin + location.hash.slice(1))
  history.replaceState(history.state, '', target.href)
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js?v=' + encodeURIComponent(new URL(import.meta.url).pathname)).catch(() => {})
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter useTransitions={false}>
    <AuthProvider>
      <AccountDataProvider>
        <App />
      </AccountDataProvider>
    </AuthProvider>
  </BrowserRouter>
)
