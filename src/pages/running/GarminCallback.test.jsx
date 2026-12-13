import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import GarminCallback from './GarminCallback'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k, d) => (typeof d === 'string' ? d : k), i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const respond = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })
const STATE = 'Qm9ndXNTdGF0ZVZhbHVlXzAxMjM0NTY3ODk'

// The component reads window.location (Garmin redirects the real browser here), not the router's location.
function visit(search, { strict = true } = {}) {
  window.history.replaceState(null, '', `/running/devices/callback${search}`)
  const tree = (
    <MemoryRouter initialEntries={['/running/devices/callback']}>
      <Routes>
        <Route path="/running/devices" element={<div>devices page</div>} />
        <Route path="/running/devices/callback" element={<GarminCallback />} />
      </Routes>
    </MemoryRouter>
  )
  return render(strict ? <React.StrictMode>{tree}</React.StrictMode> : tree)
}

beforeEach(() => {
  authFetch.mockReset()
  window.history.replaceState(null, '', '/')
})

describe('GarminCallback', () => {
  it('POSTs { code, state } exactly once under React.StrictMode, then returns to Devices', async () => {
    authFetch.mockReturnValue(respond(200, { connected: true }))
    visit(`?code=auth-code-123&state=${STATE}`)
    expect(await screen.findByText('devices page')).toBeInTheDocument()
    expect(authFetch).toHaveBeenCalledTimes(1)
    const [url, init] = authFetch.mock.calls[0]
    expect(url).toMatch(/\/garmin\/business\/callback$/)
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(init.body)).toEqual({ code: 'auth-code-123', state: STATE })
  })

  it('strips code and state from the address bar before anything else', async () => {
    let seenSearch = null
    authFetch.mockImplementation(() => { seenSearch = window.location.search; return respond(200, {}) })
    visit(`?code=auth-code-123&state=${STATE}`)
    await waitFor(() => expect(authFetch).toHaveBeenCalled())
    expect(seenSearch).toBe('')
    expect(window.location.search).toBe('')
  })

  it.each([
    ['no code', `?state=${STATE}`],
    ['no state', '?code=abc'],
    ['nothing', ''],
    ['empty values', '?code=&state='],
    ['user denied', `?error=access_denied&state=${STATE}`],
    ['denied with a code', `?error=access_denied&code=abc&state=${STATE}`],
  ])('%s → shows the error and sends nothing', async (_label, search) => {
    visit(search)
    expect(await screen.findByRole('alert')).toHaveTextContent('Garmin sign-in was cancelled or did not complete.')
    expect(screen.getByRole('link', { name: 'Back to Devices' })).toHaveAttribute('href', '/running/devices')
    expect(authFetch).not.toHaveBeenCalled()
    expect(window.location.search).toBe('')
  })

  it('a rejected state shows the server\'s message as text and stays on the page', async () => {
    authFetch.mockReturnValue(respond(400, { error: 'Sign-in could not be verified. <img src=x onerror=alert(1)>' }))
    const { container } = visit(`?code=abc&state=${STATE}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in could not be verified.')
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(screen.queryByText('devices page')).toBeNull()
    expect(authFetch).toHaveBeenCalledTimes(1)
  })

  it('a non-JSON error and a network failure both show a friendly message', async () => {
    authFetch.mockReturnValue(Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new SyntaxError('html')) }))
    const first = visit(`?code=abc&state=${STATE}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not connect. Please try again.')
    first.unmount()
    authFetch.mockReset()
    authFetch.mockReturnValue(Promise.reject(new TypeError('Failed to fetch')))
    visit(`?code=abc&state=${STATE}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error. Please try again.')
  })

  it('without StrictMode it also POSTs exactly once', async () => {
    authFetch.mockReturnValue(respond(200, {}))
    visit(`?code=abc&state=${STATE}`, { strict: false })
    await screen.findByText('devices page')
    expect(authFetch).toHaveBeenCalledTimes(1)
  })
})
