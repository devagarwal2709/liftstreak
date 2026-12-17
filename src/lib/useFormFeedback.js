import { useEffect } from 'react'

// Keep native validity checks and browser focus. Mirror the browser message for
// assistive technology without replacing existing hints or React validation.
export function useFormFeedback() {
  useEffect(() => {
    const messages = new Map()
    let sequence = 0
    function clear(field) {
      const message = messages.get(field)
      if (!message) return
      const remaining = (field.getAttribute('aria-describedby') || '').split(' ').filter(id => id !== message.id).join(' ')
      if (remaining) field.setAttribute('aria-describedby', remaining)
      else field.removeAttribute('aria-describedby')
      field.removeAttribute('aria-invalid')
      message.remove()
      messages.delete(field)
    }
    function invalid({ target }) {
      if (!target.form || target.form.matches('.auth-form') || !target.validationMessage) return
      clear(target)
      if (target.getAttribute('aria-invalid') === 'true') return
      const message = document.createElement('span')
      message.className = 'count-accessible'
      message.id = 'validation-message-' + ++sequence
      message.textContent = target.validationMessage
      target.form.append(message)
      messages.set(target, message)
      target.setAttribute('aria-invalid', 'true')
      target.setAttribute('aria-describedby', [target.getAttribute('aria-describedby'), message.id].filter(Boolean).join(' '))
    }
    const input = event => clear(event.target)
    document.addEventListener('invalid', invalid, true)
    document.addEventListener('input', input, true)
    return () => {
      document.removeEventListener('invalid', invalid, true)
      document.removeEventListener('input', input, true)
      messages.forEach((_, field) => clear(field))
    }
  }, [])
}
