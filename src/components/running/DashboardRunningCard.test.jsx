import React from 'react'
import { it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import DashboardRunningCard from './DashboardRunningCard'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))
vi.mock('./PlanNext', () => ({ default: () => null }))

const run = { id: 5, title: 'Run', started_at: '2026-12-29T05:00:00Z', distance_m: 10000, duration_s: 3000 }
const show = (now) => {
  vi.useFakeTimers({ now, toFake: ['Date'] })
  authFetch.mockImplementation((url) => Promise.resolve({ ok: true, json: () => Promise.resolve(/activities/.test(url)
    ? { activities: [run] } : { prefs: { unit: 'km' }, this_week: { distance_m: 10000, runs: 1, days: [] }, weekly: [], totals: { all: { runs: 1 } } }) }))
  render(<MemoryRouter><DashboardRunningCard /></MemoryRouter>)
}
afterEach(() => vi.useRealTimers())

it('links to the yearly Wrapped while it is in season, and not after', async () => {
  show(new Date(2026, 11, 30, 12))
  expect(await screen.findByRole('link', { name: 'running.wrapped.banner' })).toHaveAttribute('href', '/running/wrapped/2026')
})
it('has no Wrapped link out of season', async () => {
  show(new Date(2027, 1, 10, 12))
  await screen.findByText('Run')
  expect(screen.queryByRole('link', { name: 'running.wrapped.banner' })).toBeNull()
})
