import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import { localToday } from '../../utils/trainingPlan'
import PlanNext from './PlanNext'

vi.mock('react-i18next', () => {
  const v = { t: (k) => k, i18n: { language: 'en' } }
  return { useTranslation: () => v }
})
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const ok = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
const show = (props) => render(<MemoryRouter><PlanNext {...props} /></MemoryRouter>)
beforeEach(() => { authFetch.mockReset() })

describe('PlanNext', () => {
  it('without a plan: a plain link to it where `always` is set, nothing elsewhere', async () => {
    authFetch.mockImplementation(() => ok({ plans: [], main_id: null }))
    const { unmount } = show({ always: true })
    expect(screen.getByRole('link', { name: 'nav.trainingPlan' })).toHaveAttribute('href', '/running/plan')
    unmount()
    show()
    await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('names the next session of the main plan', async () => {
    const session = { id: 'a', type: 'easy', km: 5, min: null, slot: null, day: 0, note: '', date: localToday(), result: null }
    const plan = { id: 7, start_date: localToday(), days: [], weeks: [{ phase: '', note: '', sessions: [session] }] }
    authFetch.mockImplementation((url) => ok(url.includes('/7?') ? { plan } : { plans: [{ id: 7 }], main_id: 7 }))
    show({ always: true })
    expect(await screen.findByText('running.plan.types.easy')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/running/plan')
  })
})
