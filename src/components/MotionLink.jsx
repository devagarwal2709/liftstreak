import { forwardRef } from 'react'
import { flushSync } from 'react-dom'
import { Link, NavLink, useLocation, useNavigate, useResolvedPath } from 'react-router-dom'
import { useMotionAllowed, watchTransition } from '../lib/useMotionAllowed.js'

function useViewTransitionNavigate(to, { state, replace, onClick }) {
  const navigate = useNavigate()
  const allowed = useMotionAllowed()
  const current = useLocation()
  const next = useResolvedPath(to)
  return event => {
    onClick?.(event)
    if (!event.detail || !allowed || !document.startViewTransition || current.pathname === next.pathname ||
        event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || event.currentTarget.target) return
    event.preventDefault()
    const transition = document.startViewTransition(() =>
      flushSync(() => navigate(to, { state, replace })))
    watchTransition(transition)
    transition.ready.catch(() => {}) // A second navigation can skip the first transition.
  }
}

const wrap = Component => forwardRef(function MotionLink(props, ref) {
  const click = useViewTransitionNavigate(props.to, props)
  return <Component {...props} ref={ref} onClick={click} />
})
export const PageLink = wrap(Link)
export const PageNavLink = wrap(NavLink)
