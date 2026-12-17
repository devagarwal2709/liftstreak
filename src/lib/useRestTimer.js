import { useCallback, useEffect, useState } from 'react'
import { useVisible } from './useMotionAllowed.js'
import { read, write } from './storage.js'

const alertsKey = 'gf_rest_alerts'
export const restAlertsEnabled = () => read(alertsKey, true) !== false
export const saveRestAlerts = enabled => write(alertsKey, enabled)

function ring() {
  try {
    const audio = new (window.AudioContext || window.webkitAudioContext)()
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    tone.connect(gain).connect(audio.destination)
    tone.frequency.value = 880
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5)
    tone.onended = () => audio.close().catch(() => {})
    tone.start()
    tone.stop(audio.currentTime + 0.5)
  } catch {}
  navigator.vibrate?.(30)
}

export function useRestTimer(key, enabled = true) {
  const visible = useVisible()
  const storageKey = 'gf-rest-timer-' + key
  const [now, setNow] = useState(Date.now)
  const [timer, setTimer] = useState(() => {
    if (!enabled) return null
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey))
      return saved?.pausedSeconds > 0 || Number.isFinite(saved?.endsAt) ? saved : null
    } catch { return null }
  })
  const left = timer?.pausedSeconds ?? (timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0)
  const running = Boolean(timer && !timer.pausedSeconds && left > 0)
  const stop = useCallback(() => {
    setTimer(null)
    if (enabled) {
      try { sessionStorage.removeItem(storageKey) } catch {}
    }
  }, [enabled, storageKey])

  useEffect(() => {
    if (!enabled) return
    try {
      if (timer) sessionStorage.setItem(storageKey, JSON.stringify(timer))
      else sessionStorage.removeItem(storageKey)
    } catch {}
  }, [enabled, storageKey, timer])

  useEffect(() => {
    if (!running || !visible) return
    const refresh = () => setNow(Date.now())
    refresh()
    const tick = setInterval(refresh, 250)
    return () => clearInterval(tick)
  }, [running, visible])

  useEffect(() => {
    if (!enabled || !timer || left > 0 || timer.notified) return
    setTimer(current => current === timer ? { ...current, notified: true } : current)
    if (restAlertsEnabled()) ring()
  }, [enabled, timer, left])

  return {
    timer, left,
    start(seconds, next) {
      if (!enabled) return
      const start = Date.now()
      setNow(start)
      setTimer({ endsAt: start + seconds * 1000, duration: seconds, next })
    },
    stop,
    togglePause() {
      const time = Date.now()
      setNow(time)
      setTimer(current => {
        if (!current) return current
        if (current.pausedSeconds) return { ...current, pausedSeconds: null, endsAt: time + current.pausedSeconds * 1000 }
        const remaining = Math.ceil((current.endsAt - time) / 1000)
        return remaining > 0 ? { ...current, pausedSeconds: remaining } : current
      })
    },
    extend(seconds) {
      const time = Date.now()
      setNow(time)
      setTimer(current => {
        if (!current) return current
        const remaining = current.pausedSeconds ?? Math.ceil((current.endsAt - time) / 1000)
        if (remaining <= 0) return current
        const updated = Math.max(1, Math.min(600, remaining + seconds))
        return { ...current, duration: Math.max(current.duration, updated),
          ...(current.pausedSeconds ? { pausedSeconds: updated } : { endsAt: time + updated * 1000 }) }
      })
    },
  }
}
