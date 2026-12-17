import { useEffect, useRef, useState } from 'react'
import { useMotionAllowed } from './useMotionAllowed.js'

/** @param {number} target @param {{duration?:number}} options */
export function useCountUp(target, { duration = 700 } = {}) {
  const allowed = useMotionAllowed()
  const ref = useRef(/** @type {HTMLSpanElement|null} */ (null))
  const current = useRef(allowed ? 0 : target)
  const [value, setValue] = useState(current.current)
  useEffect(() => {
    const element = ref.current
    const from = current.current
    if (!allowed || !element || !window.IntersectionObserver || from === target) {
      current.current = target
      setValue(target)
      return
    }
    let frame = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      const start = performance.now()
      function tick() {
        const t = Math.min(1, (performance.now() - start) / duration)
        current.current = t === 1 ? target : target + (from - target) * (1 - t) ** 3
        setValue(current.current)
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    observer.observe(element)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [target, duration, allowed])
  return { ref, value: allowed ? value : target }
}
