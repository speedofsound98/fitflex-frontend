import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import authFetch, { safeNext } from './authFetch'
import { kindsOf, kindFromParams } from './kinds'

const reply = (status, body) => {
  const r = { status, ok: status < 400, json: () => Promise.resolve(body) }
  r.clone = () => r
  return Promise.resolve(r)
}

describe('a stale login', () => {
  let assign
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('userName', 'Dana')
    localStorage.setItem('userRole', 'user')
    localStorage.setItem('authToken', 'old-token')
    assign = vi.fn()
    vi.stubGlobal('location', { pathname: '/running/statistics', search: '?y=2026', assign })
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

  it('when the server says the login is gone: forget the session, go log in, come back after', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { error: 'Session expired', code: 'session_expired' })))
    const res = await authFetch('/api/notifications')
    expect(res.status).toBe(401)
    expect(localStorage.getItem('userName')).toBeNull()
    expect(localStorage.getItem('authToken')).toBeNull()
    expect(assign).toHaveBeenCalledWith('/login?expired=1&next=%2Frunning%2Fstatistics%3Fy%3D2026')
  })

  it('a wrong current password is a 401 too, but the member stays logged in', async () => {
    const { default: fresh } = await import('./authFetch')
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { error: 'Current password is incorrect' })))
    await fresh('/api/users/1/password', { method: 'PATCH' })
    expect(localStorage.getItem('userName')).toBe('Dana')
    expect(assign).not.toHaveBeenCalled()
  })

  it('guests are never redirected', async () => {
    const { default: fresh } = await import('./authFetch')
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { code: 'not_authenticated' })))
    await fresh('/api/notifications')
    expect(assign).not.toHaveBeenCalled()
  })

  it('sends the token it has', async () => {
    const f = vi.fn(() => reply(200, {}))
    vi.stubGlobal('fetch', f)
    await authFetch('/api/x', { headers: { 'X-A': '1' } })
    expect(f.mock.calls[0][1].headers).toEqual({ 'X-A': '1', Authorization: 'Bearer old-token' })
  })
})

describe('where to come back to after logging in', () => {
  it('only paths on this site', () => {
    expect(safeNext('/running?x=1')).toBe('/running?x=1')
    expect(safeNext('//evil.example')).toBeNull()
    expect(safeNext('/\\evil.example')).toBeNull()
    expect(safeNext('https://evil.example')).toBeNull()
    expect(safeNext('/login?next=/x')).toBeNull()
    expect(safeNext(null)).toBeNull()
  })
})

describe('kinds of mover', () => {
  it('a studio belongs to the kinds of its services', () => {
    expect(kindsOf({ services: ['shiatsu'] }).map(k => k.id)).toEqual(['shiatsu'])
    expect(kindsOf({ services: ['hiit', 'yoga'] }).map(k => k.id)).toEqual(['yoga', 'lift'])
    expect(kindsOf({ services: ['dance'] })).toEqual([])
    expect(kindsOf({})).toEqual([])
  })
  it('links ask for a kind with ?kind=, and the older ?q= links still work', () => {
    expect(kindFromParams(new URLSearchParams('kind=pilates'))).toBe('pilates')
    expect(kindFromParams(new URLSearchParams('kind=__proto__'))).toBeNull()
    expect(kindFromParams(new URLSearchParams('q=Strength'))).toBe('lift')
    expect(kindFromParams(new URLSearchParams('q=yoga'))).toBe('yoga')
    expect(kindFromParams(new URLSearchParams('q=tel aviv'))).toBeNull()
  })
})
