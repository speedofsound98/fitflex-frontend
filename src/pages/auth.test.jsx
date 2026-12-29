import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import Login from './Login'
import Signup from './Signup'
import ForgotPassword from './ForgotPassword'
import KindsSettings from '../components/KindsSettings'
import { inputClass } from '../components/AuthShell'
import { clearSession } from '../utils/authFetch'
import { readUserKinds } from '../utils/userKinds'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }),
}))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))

const API = import.meta.env.VITE_API_URL
let where
function Where() { where = useLocation(); return null }
function renderAt(url, element, path) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={path} element={<>{element}<Where /></>} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
}
const reply = (status, body) => Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve(body) })
const sent = (call) => JSON.parse(call[1].body)
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => localStorage.clear())
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('log in', () => {
  it('a poster title, no eyebrow badge, the expired-login notice, and back to ?next after', async () => {
    const f = vi.fn(() => reply(200, { user: { id: 7, name: 'Test Mover', role: 'user', kinds: ['yoga', 'run'] }, token: 'tok' }))
    vi.stubGlobal('fetch', f)
    renderAt('/login?expired=1&next=%2Frunning%2Fstatistics', <Login />, '/login')
    expect(screen.getByRole('heading', { level: 1, name: 'auth.loginTitle' })).toHaveClass('page-title')
    expect(screen.getByRole('status')).toHaveTextContent('auth.sessionExpired')
    type('auth.email', 'mover@test.dev')
    type('auth.password', 'abcdefg1')
    fireEvent.click(screen.getByRole('button', { name: 'auth.login' }))
    await waitFor(() => expect(where.pathname).toBe('/running/statistics'))
    expect(f.mock.calls[0][0]).toBe(`${API}/login`)
    expect(sent(f.mock.calls[0])).toEqual({ email: 'mover@test.dev', password: 'abcdefg1' })
    expect(localStorage.getItem('authToken')).toBe('tok')
    expect(readUserKinds()).toEqual(['yoga', 'run'])
  })

  it('an error shows as an alert block; a studio goes to /studio and keeps no kinds', async () => {
    localStorage.setItem('userKinds', '["run"]')
    vi.stubGlobal('fetch', vi.fn()
      .mockReturnValueOnce(reply(401, { error: 'Invalid credentials' }))
      .mockReturnValueOnce(reply(200, { user: { id: 3, name: 'Test Studio', role: 'studio' } })))
    renderAt('/login', <Login />, '/login')
    type('auth.email', 'studio@test.dev')
    type('auth.password', 'abcdefg1')
    fireEvent.click(screen.getByRole('button', { name: 'auth.login' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials')
    fireEvent.click(screen.getByRole('button', { name: 'auth.login' }))
    await waitFor(() => expect(where.pathname).toBe('/studio'))
    expect(localStorage.getItem('userKinds')).toBeNull()
  })
})

describe('sign up', () => {
  const fill = () => {
    type('auth.name', 'Test Mover')
    type('auth.email', 'mover@test.dev')
    type('auth.password', 'abcdefg1')
  }

  it('members can pick kinds of mover; they are sent and remembered', async () => {
    const f = vi.fn(() => reply(201, { user: { id: 9, name: 'Test Mover', role: 'user', kinds: ['pilates', 'lift'] }, token: 't' }))
    vi.stubGlobal('fetch', f)
    renderAt('/signup', <Signup />, '/signup')
    expect(screen.getByRole('heading', { level: 2, name: 'auth.kinds.question' })).toBeInTheDocument()
    const pilates = screen.getByRole('button', { name: /studios\.kinds\.pilates/ })
    fireEvent.click(pilates)
    fireEvent.click(screen.getByRole('button', { name: /studios\.kinds\.lift/ }))
    expect(pilates).toHaveAttribute('aria-pressed', 'true')
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'auth.signupAsMember' }))
    await waitFor(() => expect(where.pathname).toBe('/dashboard'))
    expect(f.mock.calls[0][0]).toBe(`${API}/signup/user`)
    expect(sent(f.mock.calls[0])).toEqual({ name: 'Test Mover', email: 'mover@test.dev', password: 'abcdefg1', kinds: ['pilates', 'lift'] })
    expect(readUserKinds()).toEqual(['pilates', 'lift'])
  })

  it('kinds are optional: none picked, none sent', async () => {
    const f = vi.fn(() => reply(201, { user: { id: 9, name: 'Test Mover', role: 'user' }, token: 't' }))
    vi.stubGlobal('fetch', f)
    renderAt('/signup', <Signup />, '/signup')
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'auth.signupAsMember' }))
    await waitFor(() => expect(where.pathname).toBe('/dashboard'))
    expect(sent(f.mock.calls[0])).toEqual({ name: 'Test Mover', email: 'mover@test.dev', password: 'abcdefg1' })
    expect(localStorage.getItem('userKinds')).toBeNull()
  })

  it('a server without kinds still signs the member up, and the picks are kept in the browser', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(201, { user: { id: 9, name: 'Test Mover', role: 'user' }, token: 't' })))
    renderAt('/signup', <Signup />, '/signup')
    fireEvent.click(screen.getByRole('button', { name: /studios\.kinds\.run/ }))
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'auth.signupAsMember' }))
    await waitFor(() => expect(where.pathname).toBe('/dashboard'))
    expect(readUserKinds()).toEqual(['run'])
  })

  it('?role=studio opens on the studio form: location, no kinds, studio endpoint', async () => {
    const f = vi.fn(() => reply(201, { user: { id: 2, name: 'Test Studio', role: 'studio' }, token: 't' }))
    vi.stubGlobal('fetch', f)
    renderAt('/signup?role=studio', <Signup />, '/signup')
    expect(screen.getByRole('button', { name: 'auth.imStudio', pressed: true })).toBeInTheDocument()
    expect(screen.queryByText('auth.kinds.question')).toBeNull()
    type('auth.studioName', 'Test Studio')
    type('auth.location', 'Haifa')
    type('auth.email', 'studio@test.dev')
    type('auth.password', 'abcdefg1')
    fireEvent.click(screen.getByRole('button', { name: 'auth.signupAsStudio' }))
    await waitFor(() => expect(where.pathname).toBe('/studio'))
    expect(f.mock.calls[0][0]).toBe(`${API}/signup/studio`)
    expect(sent(f.mock.calls[0])).toEqual({ name: 'Test Studio', location: 'Haifa', email: 'studio@test.dev', password: 'abcdefg1' })
  })

  it('a weak password is refused before anything is sent', () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    renderAt('/signup', <Signup />, '/signup')
    type('auth.name', 'Test Mover')
    type('auth.email', 'mover@test.dev')
    type('auth.password', 'short')
    fireEvent.click(screen.getByRole('button', { name: 'auth.signupAsMember' }))
    expect(screen.getByRole('alert')).toHaveTextContent('auth.pwInvalid')
    expect(f).not.toHaveBeenCalled()
  })
})

describe('forgot password', () => {
  it('shows the sent notice as a status block', async () => {
    vi.stubEnv('VITE_API_URL', 'http://api.test/api')   // the page reads it; CI has no .env
    vi.stubGlobal('fetch', vi.fn(() => reply(200, { ok: true })))
    renderAt('/forgot', <ForgotPassword />, '/forgot')
    type('auth.email', 'mover@test.dev')
    fireEvent.click(screen.getByRole('button', { name: 'auth.sendResetLink' }))
    expect(await screen.findByRole('status')).toHaveTextContent('auth.resetSent')
  })
})

describe('kinds in settings', () => {
  beforeEach(() => {
    localStorage.setItem('userId', '5')
    localStorage.setItem('userRole', 'user')
    localStorage.setItem('userKinds', '["yoga"]')
  })

  it('changes and clears them through PATCH /users/:id/kinds', async () => {
    const f = vi.fn((url, opts) => reply(200, { kinds: JSON.parse(opts.body).kinds }))
    vi.stubGlobal('fetch', f)
    render(<KindsSettings />)
    expect(screen.getByRole('button', { name: /studios\.kinds\.yoga/, pressed: true })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /studios\.kinds\.run/ }))
    fireEvent.click(screen.getByRole('button', { name: 'auth.kinds.save' }))
    expect(await screen.findByText('auth.kinds.saved')).toBeInTheDocument()
    expect(f.mock.calls[0][0]).toBe(`${API}/users/5/kinds`)
    expect(f.mock.calls[0][1].method).toBe('PATCH')
    expect(sent(f.mock.calls[0])).toEqual({ kinds: ['yoga', 'run'] })
    expect(readUserKinds()).toEqual(['yoga', 'run'])
    fireEvent.click(screen.getByRole('button', { name: 'auth.kinds.clear' }))
    expect(await screen.findByText('auth.kinds.cleared')).toBeInTheDocument()
    expect(sent(f.mock.calls[1])).toEqual({ kinds: [] })
    expect(localStorage.getItem('userKinds')).toBeNull()
  })

  it('a failed save says so and keeps what was saved', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(404, { error: 'Not found' })))
    render(<KindsSettings />)
    fireEvent.click(screen.getByRole('button', { name: /studios\.kinds\.lift/ }))
    fireEvent.click(screen.getByRole('button', { name: 'auth.kinds.save' }))
    expect(await screen.findByText('auth.kinds.failed')).toBeInTheDocument()
    expect(readUserKinds()).toEqual(['yoga'])
  })

  it('is not shown to studios', () => {
    localStorage.setItem('userRole', 'studio')
    const { container } = render(<KindsSettings />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('the session', () => {
  it('clearSession forgets the kinds too', () => {
    localStorage.setItem('userKinds', '["run"]')
    localStorage.setItem('userName', 'Test Mover')
    clearSession()
    expect(localStorage.getItem('userKinds')).toBeNull()
  })

  it('only known kinds are read back from storage', () => {
    localStorage.setItem('userKinds', '["run","__proto__","run","dance",3,"lift"]')
    expect(readUserKinds()).toEqual(['run', 'lift'])
    localStorage.setItem('userKinds', 'not json')
    expect(readUserKinds()).toEqual([])
  })

  it('inputClass is the studio search look, rounded-2xl on textareas', () => {
    for (const c of ['bg-surface', 'border-2', 'border-ink-200', 'focus:border-ink-900', 'rounded-full', '[&:is(textarea)]:rounded-2xl']) {
      expect(inputClass.split(' ')).toContain(c)
    }
  })
})
