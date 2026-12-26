import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import Runners from './Runners'
import RunnerView from './RunnerView'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const ok = (body) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
const PEOPLE = [
  { id: 2, name: 'Dana', i_follow: true, follows_me: true, can_view: true },
  { id: 3, name: 'Fan', i_follow: false, follows_me: true, can_view: false },
]

function renderAt(path, ctx = {}) {
  const savePrefs = vi.fn(() => Promise.resolve({}))
  const prefs = { unit: 'km', weekly_goal_km: null, visibility: 'private', ...ctx.prefs }
  const Shell = () => <Outlet context={{ prefs, savePrefs }} />
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/running" element={<Shell />}>
          <Route path="people" element={<Runners />} />
          <Route path="u/:id" element={<RunnerView />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
  return { savePrefs }
}

beforeEach(() => { authFetch.mockReset() })

describe('Runners', () => {
  it('shows the current visibility and saves a new choice', async () => {
    authFetch.mockImplementation(() => ok({ people: PEOPLE }))
    const { savePrefs } = renderAt('/running/people')
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(radios[0]).toHaveAttribute('aria-checked', 'true') // private by default
    fireEvent.click(screen.getByText('running.share.friends', { selector: 'button div' }))
    await waitFor(() => expect(savePrefs).toHaveBeenCalledWith({ visibility: 'friends' }))
  })

  it('lists people, links only the ones who share with you, and offers follow back', async () => {
    authFetch.mockImplementation(() => ok({ people: PEOPLE }))
    renderAt('/running/people')
    expect(await screen.findByRole('link', { name: /Dana/ })).toHaveAttribute('href', '/running/u/2')
    expect(screen.queryByRole('link', { name: /Fan/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /running.share.followBack/ }))
    await waitFor(() => expect(authFetch).toHaveBeenCalledWith(expect.stringMatching(/\/users\/3\/follow$/), { method: 'POST' }))
  })
})

describe('Runners empty states', () => {
  it('with nobody to show: an illustrated empty state', async () => {
    authFetch.mockImplementation(() => ok({ people: [] }))
    renderAt('/running/people')
    expect(await screen.findByRole('heading', { name: 'running.share.emptyTitle' })).toBeInTheDocument()
    expect(screen.getByText('running.share.emptyBody')).toBeInTheDocument()
  })

  it('a search with no matches says so, without the illustration', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      authFetch.mockImplementation(() => ok({ people: [] }))
      renderAt('/running/people')
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Zz' } })
      await vi.advanceTimersByTimeAsync(400)
      expect(await screen.findByText('running.share.noMatches')).toBeInTheDocument()
      expect(screen.queryByText('running.share.emptyTitle')).toBeNull()
    } finally { vi.useRealTimers() }
  })
})

describe('RunnerView', () => {
  it('shows the "not shared" state on 404, without revealing why', async () => {
    authFetch.mockImplementation(() => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ error: 'Not available' }) }))
    renderAt('/running/u/9')
    expect(await screen.findByText('running.share.notAvailable')).toBeInTheDocument()
  })
})
