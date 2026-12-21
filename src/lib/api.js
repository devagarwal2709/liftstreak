// Small fetch wrapper for the LiftStreak API: JSON in, JSON out. Cookies are sent automatically.
let refreshing = null
let refreshVersion = 0

function refreshOnce() {
  refreshing ??= send('POST', '/auth/refresh')
    .catch(async err => {
      if (err.code !== 'REFRESH_CONFLICT') throw err
      // Another tab may have just rotated the shared cookies. Check the session
      // before replaying a write, without starting a second rotation.
      await new Promise(resolve => setTimeout(resolve, 150))
      await send('GET', '/me')
    })
    .then(() => { refreshVersion++ })
    .catch(err => {
      if (err.status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('liftstreak:session-expired'))
      }
      throw err
    })
    .finally(() => { refreshing = null })
  return refreshing
}

async function send(method, path, body, signal, owner) {
  const res = await fetch(`/api/v1${path}`, {
    method,
    signal,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(owner ? { 'X-Workout-Owner': owner } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    const fieldErrors = data?.error?.details
    const firstFieldError = fieldErrors && Object.values(fieldErrors).flat()[0]
    const err = new Error(firstFieldError || data?.error?.message || `Request failed (${res.status})`)
    err.status = res.status
    err.code = data?.error?.code
    throw err
  }
  return res
}

export async function authenticatedFetch(method, path, body, signal, owner) {
  const version = refreshVersion
  try {
    return await send(method, path, body, signal, owner)
  } catch (err) {
    // Access token expired? Get a fresh one (once, even if several requests fail together), then retry.
    if (err.status === 401 && !path.startsWith('/auth/')) {
      // A slower response may arrive after a sibling already refreshed the cookies.
      if (version === refreshVersion) await refreshOnce()
      return send(method, path, body, signal, owner)
    }
    throw err
  }
}
export async function api(method, path, body, owner) {
  const response = await authenticatedFetch(method, path, body, undefined, owner)
  return response.json().catch(() => null)
}
