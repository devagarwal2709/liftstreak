import { afterEach, expect, it, vi } from 'vitest'
import { api } from './api.js'

const denied = code => Response.json({ error: { code } }, { status: 401 })
afterEach(() => vi.unstubAllGlobals())

it('shares an in-flight refresh and reuses it for late unauthorized responses', async () => {
  const refresh = Promise.withResolvers()
  const late = Promise.withResolvers()
  const send = vi.fn()
    .mockResolvedValueOnce(denied()).mockResolvedValueOnce(denied())
    .mockReturnValueOnce(late.promise).mockReturnValueOnce(refresh.promise)
    .mockImplementation(() => Response.json({ ok: true }))
  vi.stubGlobal('fetch', send)
  const requests = ['/a','/b','/c'].map(path => api('GET', path))
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(4))
  refresh.resolve(Response.json({ ok: true }))
  await Promise.all(requests.slice(0, 2))
  late.resolve(denied())
  expect(await requests[2]).toEqual({ ok: true })
  expect(send.mock.calls.filter(([url]) => url.endsWith('/refresh'))).toHaveLength(1)
})

it('checks shared cookies after a two-tab conflict before retrying', async () => {
  const send = vi.fn().mockResolvedValueOnce(denied()).mockResolvedValueOnce(denied('REFRESH_CONFLICT'))
    .mockResolvedValueOnce(Response.json({ user: {} })).mockResolvedValueOnce(Response.json({ ok: true }))
  vi.stubGlobal('fetch', send)
  await api('POST', '/example', {})
  expect(send.mock.calls.map(([url]) => url)).toEqual(['/api/v1/example','/api/v1/auth/refresh','/api/v1/me','/api/v1/example'])
})

it('reports expired sessions once, releases the lock and preserves offline state on network failure', async () => {
  const dispatchEvent = vi.fn()
  vi.stubGlobal('window', { dispatchEvent })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(denied()).mockResolvedValueOnce(denied())
    .mockResolvedValueOnce(denied()).mockRejectedValueOnce(new TypeError('Offline')))
  await expect(api('GET','/me')).rejects.toMatchObject({ status: 401 })
  await expect(api('GET','/me')).rejects.toThrow('Offline')
  expect(dispatchEvent).toHaveBeenCalledTimes(1)
})
