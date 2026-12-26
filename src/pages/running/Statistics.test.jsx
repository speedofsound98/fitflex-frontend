import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import Statistics from './Statistics'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k, o) => (o?.year ? `${k}:${o.year}` : k), i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const ok = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
const KEYS = [['400m', 400], ['1k', 1000], ['1mi', 1609.344], ['5k', 5000], ['10k', 10000], ['15k', 15000], ['20k', 20000], ['hm', 21097.5], ['fm', 42195]]
const effort = (activity_id, time_s, title) => ({ activity_id, time_s, title, started_at: '2026-11-02T06:00:00Z' })
const BESTS = {
  tz: 'UTC',
  year: 2026,
  distances: KEYS.map(([key, meters]) => ({
    key, meters,
    all_time: key === '5k' ? [effort(7, 1200, 'Old PR'), effort(9, 1350, 'Tempo'), effort(11, 1380, 'Parkrun')] : [],
    ytd: key === '5k' ? [effort(9, 1350, 'Tempo')] : [],
  })),
  totals: {
    ytd: { runs: 40, distance_m: 412000, duration_s: 140000, elevation_gain_m: 3200, longest: { activity_id: 9, distance_m: 21100 } },
    all: { runs: 900, distance_m: 9100000, duration_s: 3100000, elevation_gain_m: 81000, longest: { activity_id: 3, distance_m: 42300 } },
  },
}

function renderStats() {
  const Shell = () => <Outlet context={{ prefs: { unit: 'km' }, version: 0 }} />
  render(
    <MemoryRouter initialEntries={['/running/statistics']}>
      <Routes>
        <Route path="/running" element={<Shell />}>
          <Route path="statistics" element={<Statistics />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => { authFetch.mockReset() })

describe('Statistics', () => {
  it('shows this year by default: totals, every distance, and efforts that open their run', async () => {
    authFetch.mockReturnValue(ok(BESTS))
    renderStats()
    expect(await screen.findByText('running.stats.bestEfforts')).toBeInTheDocument()
    expect(authFetch.mock.calls[0][0]).toMatch(/\/running\/bests\?tz=/)
    expect(screen.getByRole('button', { name: 'running.stats.thisYear:2026' })).toHaveAttribute('aria-pressed', 'true')
    for (const [key] of KEYS) expect(screen.getByText(`running.stats.dist.${key}`)).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
    const effortLinks = screen.getAllByRole('link', { name: 'running.stats.openRun' })
    expect(effortLinks).toHaveLength(1)
    expect(effortLinks[0]).toHaveAttribute('href', '/running/runs/9')
    expect(within(effortLinks[0]).getByText('22:30')).toBeInTheDocument()
    expect(within(effortLinks[0]).getByText('4:30 /km')).toBeInTheDocument()
    // The fastest effort carries the PR sticker.
    expect(within(effortLinks[0]).getByText('running.stats.pr')).toBeInTheDocument()
    // The longest run this year links to it.
    expect(screen.getByRole('link', { name: /running.longestRun/ })).toHaveAttribute('href', '/running/runs/9')
  })

  it('all time: the top 3, and the all-time longest run', async () => {
    authFetch.mockReturnValue(ok(BESTS))
    renderStats()
    fireEvent.click(await screen.findByRole('button', { name: 'running.allTime' }))
    const links = screen.getAllByRole('link', { name: 'running.stats.openRun' })
    expect(links.map(l => l.getAttribute('href'))).toEqual(['/running/runs/7', '/running/runs/9', '/running/runs/11'])
    expect(within(links[0]).getByText('20:00')).toBeInTheDocument()
    expect(screen.getAllByText('running.stats.pr')).toHaveLength(1) // only the 1st place is the PR
    expect(screen.getByRole('link', { name: /running.longestRun/ })).toHaveAttribute('href', '/running/runs/3')
    expect(screen.getByText('900')).toBeInTheDocument()
  })

  it('shows an error when the stats cannot load', async () => {
    authFetch.mockReturnValue(Promise.resolve({ ok: false, json: () => Promise.resolve({ error: 'x' }) }))
    renderStats()
    expect(await screen.findByText('running.loadError')).toBeInTheDocument()
  })

  it('with no runs at all: an empty state that leads to logging a run', async () => {
    const zero = { runs: 0, distance_m: 0, duration_s: 0, elevation_gain_m: 0, longest: null }
    authFetch.mockReturnValue(ok({ ...BESTS, distances: BESTS.distances.map(d => ({ ...d, all_time: [], ytd: [] })), totals: { ytd: zero, all: zero } }))
    renderStats()
    expect(await screen.findByText('running.stats.emptyTitle')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'running.tabLog' })).toHaveAttribute('href', '/running/log')
    expect(screen.queryByText('running.stats.bestEfforts')).toBeNull()
  })
})
