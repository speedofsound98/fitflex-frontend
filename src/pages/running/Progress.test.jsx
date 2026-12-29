import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import Progress from './Progress'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))
// it loads the plan itself; covered in PlanNext.test.jsx
vi.mock('../../components/running/PlanNext', () => ({ default: () => null }))

const ok = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })

const weekly = Array.from({ length: 12 }, (_, i) => ({
  week_start: new Date(Date.UTC(2026, 8, 21 + 7 * i)).toISOString().slice(0, 10),
  distance_m: 0, duration_s: 0, elevation_gain_m: 0, runs: 0,
}))
const STATS = {
  tz: 'UTC',
  weekly,
  this_week: {
    ...weekly[11],
    days: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${String(7 + i).padStart(2, '0')}`, distance_m: 0, runs: 0 })),
  },
  totals: {
    month: { distance_m: 0, runs: 0 }, ytd: { distance_m: 0, runs: 0 }, all: { distance_m: 0, runs: 0 },
    longest_m: null, best_pace_s_per_km: null,
  },
  prefs: { unit: 'km', weekly_goal_km: null },
}

const run = (id, started_at) => ({
  id, title: `Run ${id}`, started_at, distance_m: 5000, duration_s: 1500, elevation_gain_m: null,
  route_id: null, route_name: null, geometry: null, source: 'manual',
})
// 10 runs = one full page (PAGE in Progress.jsx), newest first; the last two share a timestamp.
const page1 = Array.from({ length: 10 }, (_, i) => run(20 - i, new Date(Date.UTC(2026, 10, 20 - Math.min(i, 8), 7)).toISOString()))

function renderProgress(ctx = {}) {
  const refresh = vi.fn()
  const savePrefs = vi.fn()
  const Shell = () => <Outlet context={{ stats: STATS, prefs: STATS.prefs, refresh, savePrefs, version: 0, ...ctx }} />
  render(
    <MemoryRouter initialEntries={['/running']}>
      <Routes>
        <Route path="/running" element={<Shell />}>
          <Route index element={<Progress />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return { refresh, savePrefs }
}

const getUrls = () => authFetch.mock.calls.filter(([, init]) => !init || !init.method || init.method === 'GET').map(([u]) => u)

beforeEach(() => {
  authFetch.mockReset()
  vi.spyOn(window, 'confirm')
})

describe('Progress', () => {
  it('shows the empty state when there are no runs', async () => {
    authFetch.mockReturnValue(ok({ activities: [] }))
    renderProgress()
    expect(await screen.findByText('running.emptyBody')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'running.logFirst' })).toHaveAttribute('href', '/running/log')
    expect(screen.queryByText('running.loadMore')).toBeNull()
    // the first request is the first page, with no cursor
    const q = new URL(getUrls()[0], 'http://x').searchParams
    expect(q.get('limit')).toBe('10')
    expect(q.has('before')).toBe(false)
    expect(q.has('before_id')).toBe(false)
  })

  it('shows skeleton cards until stats arrive', () => {
    authFetch.mockReturnValue(ok({ activities: [] }))
    const { container } = render(
      <MemoryRouter initialEntries={['/running']}>
        <Routes>
          <Route path="/running" element={<Outlet context={{ stats: null, prefs: STATS.prefs, refresh() {}, savePrefs() {}, version: 0 }} />}>
            <Route index element={<Progress />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(3)
  })

  it('"Load more" sends before + before_id from the last row', async () => {
    authFetch.mockReturnValueOnce(ok({ activities: page1 }))
    authFetch.mockReturnValueOnce(ok({ activities: [run(9, '2026-11-01T07:00:00.000Z')] }))
    renderProgress()
    fireEvent.click(await screen.findByText('running.loadMore'))
    await waitFor(() => expect(getUrls()).toHaveLength(2))
    const q = new URL(getUrls()[1], 'http://x').searchParams
    const last = page1.at(-1)
    expect(q.get('before')).toBe(last.started_at)
    expect(q.get('before_id')).toBe(String(last.id))
    expect(q.get('limit')).toBe('10')
    // the extra row is appended and, as it was a short page, "Load more" goes away
    expect(await screen.findByText('Run 9')).toBeInTheDocument()
    expect(screen.queryByText('running.loadMore')).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(11)
  })

  it('a short first page shows no "Load more"', async () => {
    authFetch.mockReturnValue(ok({ activities: page1.slice(0, 3) }))
    renderProgress()
    expect(await screen.findByText('Run 20')).toBeInTheDocument()
    expect(screen.queryByText('running.loadMore')).toBeNull()
  })

  it('delete asks first; cancelling sends no DELETE', async () => {
    authFetch.mockReturnValue(ok({ activities: page1.slice(0, 2) }))
    window.confirm.mockReturnValue(false)
    const { refresh } = renderProgress()
    fireEvent.click((await screen.findAllByRole('button', { name: 'running.delete' }))[0])
    expect(window.confirm).toHaveBeenCalledTimes(1)
    expect(authFetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('confirming sends one DELETE for that run and refreshes', async () => {
    authFetch.mockReturnValue(ok({ activities: page1.slice(0, 2) }))
    window.confirm.mockReturnValue(true)
    const { refresh } = renderProgress()
    fireEvent.click((await screen.findAllByRole('button', { name: 'running.delete' }))[1])
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    const dels = authFetch.mock.calls.filter(([, init]) => init?.method === 'DELETE')
    expect(dels).toHaveLength(1)
    expect(dels[0][0]).toMatch(new RegExp(`/running/activities/${page1[1].id}$`))
  })

  it('a failed DELETE doesn\'t refresh', async () => {
    authFetch.mockImplementation((url, init) => (init?.method === 'DELETE'
      ? Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ error: 'Run not found' }) })
      : ok({ activities: page1.slice(0, 1) })))
    window.confirm.mockReturnValue(true)
    const { refresh } = renderProgress()
    fireEvent.click(await screen.findByRole('button', { name: 'running.delete' }))
    await waitFor(() => expect(authFetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true))
    expect(refresh).not.toHaveBeenCalled()
  })

  it('run titles render as text, not markup', async () => {
    authFetch.mockReturnValue(ok({ activities: [{ ...page1[0], title: '<img src=x onerror=alert(1)>', route_name: '<b>r</b>' }] }))
    const { container } = (() => { renderProgress(); return { container: document.body } })()
    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(container.querySelector('li b')).toBeNull()
  })
})

describe('Progress: record cards', () => {
  it('the longest run and best pace cards open their runs', async () => {
    authFetch.mockReturnValue(ok({ activities: [] }))
    const stats = { ...STATS, totals: { ...STATS.totals, longest_m: 21100, longest_id: 9, best_pace_s_per_km: 270, best_pace_id: 4 } }
    renderProgress({ stats })
    expect((await screen.findByText('running.longestRun')).closest('a')).toHaveAttribute('href', '/running/runs/9')
    expect(screen.getByText('running.bestPace').closest('a')).toHaveAttribute('href', '/running/runs/4')
  })

  it('without runs the cards are not links', async () => {
    authFetch.mockReturnValue(ok({ activities: [] }))
    renderProgress()
    expect((await screen.findByText('running.longestRun')).closest('a')).toBeNull()
  })
})
