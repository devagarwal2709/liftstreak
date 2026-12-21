import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// Wrap the app in this once. Any component can then call useAuth() to get { user, login, register, logout }.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const initialAccount = useRef(null)

  // On every page load, ask the server who we are (the cookie answers it)
  useEffect(() => {
    api('GET', '/me')
      .then(d => { sessionStorage.setItem('gf-offline-owner', d.user.id); initialAccount.current = d; setUser(d.user) })
      .catch(err => {
        const id = sessionStorage.getItem('gf-offline-owner')
        if (err instanceof TypeError && id) setUser({ id })
        else if (err.status === 401 || err instanceof TypeError) {
          sessionStorage.removeItem('gf-offline-owner')
          setUser(null)
        } else setError('Couldn’t check your sign-in status.')
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const d = await api('POST', '/auth/login', { email, password })
    sessionStorage.setItem('gf-offline-owner', d.user.id)
    initialAccount.current = null
    setError('')
    setUser(d.user)
  }
  const register = async (email, password, consent) => {
    const d = await api('POST', '/auth/register', { email, password, consent })
    sessionStorage.setItem('gf-offline-owner', d.user.id)
    initialAccount.current = null
    setError('')
    setUser(d.user)
  }
  const forgetSession = () => {
    initialAccount.current = null
    try {
      sessionStorage.removeItem('gf-offline-owner')
      sessionStorage.removeItem('gf-offline-workout-profile')
    } catch {}
    setUser(null)
  }
  useEffect(() => {
    window.addEventListener('liftstreak:session-expired', forgetSession)
    return () => window.removeEventListener('liftstreak:session-expired', forgetSession)
  }, [])

  const logout = async () => {
    await api('POST', '/auth/logout')
    forgetSession()
  }

  const acceptPrivacy = async () => {
    await api('POST', '/privacy/consent', { consent: true })
    setUser(current => current ? { ...current, privacyConsentAt: new Date().toISOString() } : current)
  }

  return <AuthContext.Provider value={{ user, initialAccount, loading, error, login, register, logout, forgetSession, acceptPrivacy }}>{children}</AuthContext.Provider>
}
