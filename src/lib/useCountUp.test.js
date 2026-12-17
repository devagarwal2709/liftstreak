import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { useCountUp } from './useCountUp.js'
import { useMotionAllowed } from './useMotionAllowed.js'

vi.mock('./useMotionAllowed.js', () => ({ useMotionAllowed: vi.fn() }))

function Counter() {
  const { ref, value } = useCountUp(42)
  return createElement('span', { ref }, value)
}

// Static rendering captures the first value before effects or animation frames.
it.each([[false, 42], [true, 0]])('first count when motion allowed is %s', (allowed, expected) => {
  useMotionAllowed.mockReturnValue(allowed)
  expect(renderToStaticMarkup(createElement(Counter))).toBe('<span>' + expected + '</span>')
})
