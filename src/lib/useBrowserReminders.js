import { useEffect } from 'react'
import { useAuth } from './AuthProvider.jsx'
import { read, write } from './storage.js'

export function browserReminderKey(owner) {
  return 'gf-browser-reminders-' + owner
}

export function useBrowserReminders(notification, due, path) {
  const { user } = useAuth()
  const owner = user?.id ?? 'guest'
  useEffect(() => {
    if (!due || !notification || globalThis.Notification?.permission !== 'granted' || !read(browserReminderKey(owner))) return
    const key = browserReminderKey(owner) + '-last'
    const occurrence = [notification.date, notification.minute, notification.snoozedUntil ?? null].join(':')
    let active = true
    async function show() {
      if (!active || read(key) === occurrence) return
      const registration = await navigator.serviceWorker?.getRegistration()
      if (!active || read(key) === occurrence) return
      const options = { body: 'Open LiftStreak to log your workout.', tag: 'liftstreak-training', data: { route: path } }
      if (registration?.active) await registration.showNotification('Training reminder', options)
      else {
        const notice = new Notification('Training reminder', options)
        notice.onclick = () => { window.focus(); window.location.assign(path); notice.close() }
      }
      write(key, occurrence)
    }
    const task = navigator.locks ? navigator.locks.request(key, show) : show()
    task.catch(() => {})
    return () => { active = false }
  }, [notification, due, owner, path])
}
