import { useSyncExternalStore } from 'react'

const system = matchMedia('(prefers-reduced-motion: reduce)')
const root = document.documentElement
const listeners = new Set()
const notify = () => listeners.forEach(fn => fn())
function visibility() {
  root.toggleAttribute('data-hidden', document.hidden)
  notify()
}
function restore() {
  let value
  try {
    value = localStorage.getItem('ls_motion') ??
      (localStorage.getItem('ls_reduce_motion') === 'true' ? 'reduced' : 'system')
  } catch {}
  root.dataset.motion = value === 'reduced' ? value : 'system'
  notify()
}
/** @param {string} value */
export function setMotion(value) {
  root.dataset.motion = value
  try { localStorage.setItem('ls_motion', value) } catch {}
  notify()
}

restore()
visibility()
system.addEventListener('change', notify)
document.addEventListener('visibilitychange', visibility)
window.addEventListener('storage', event => {
  if (!event.key || event.key === 'ls_motion') restore()
})

/** @param {() => void} fn */
function subscribe(fn) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const useVisible = () => useSyncExternalStore(subscribe, () => !document.hidden)
export const useMotionPreference = () => useSyncExternalStore(subscribe, () => root.dataset.motion)
const allowed = () => !document.hidden && !system.matches && root.dataset.motion !== 'reduced'
export const useMotionAllowed = () => useSyncExternalStore(subscribe, allowed)

/** @param {ViewTransition} transition */
export function watchTransition(transition) {
  const stop = subscribe(() => { if (!allowed()) transition.skipTransition() })
  transition.finished.then(stop, stop)
}
