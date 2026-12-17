const returnPaths = new Set([
  '/', '/home', '/onboarding', '/plan', '/workout', '/history', '/body-progress',
  '/muscles', '/exercises', '/nutrition', '/coach', '/settings', '/privacy',
])

/** @param {unknown} value */
export function returnDestination(value, fallback = '/') {
  if (typeof value !== 'string' || !value.startsWith('/') || value.includes('//') ||
      /[\\#\x00-\x20\x7f]/.test(value)) return fallback

  try {
    const decoded = decodeURIComponent(value)
    if (decoded.includes('//') || /[\\\x00-\x1f\x7f]/.test(decoded)) return fallback
  } catch { return fallback }
  const path = value.split('?')[0].replace(/\/$/, '') || '/'
  if (!returnPaths.has(path) && !/^\/exercises\/[a-z0-9_-]+$/i.test(path)) return fallback
  return value
}

/** @param {string} path @param {string} destination */
export function routeWithReturn(path, destination) {
  const returnTo = returnDestination(destination, '')
  return returnTo && returnTo !== '/' ? path + '?' + new URLSearchParams({ returnTo }) : path
}
