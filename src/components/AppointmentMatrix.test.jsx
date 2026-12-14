// AppointmentMatrix: the studio's session lengths set the default slot length; a booking
// carries the page language (for the reminder email). Credits/booking logic is unchanged.
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import authFetch from '../utils/authFetch'
import AppointmentMatrix from './AppointmentMatrix'

vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))
const respond = (body) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

beforeEach(() => authFetch.mockReset())

describe('AppointmentMatrix', () => {
  it('manage: the first session length is the default, and every length is offered', async () => {
    authFetch.mockImplementation(() => respond({ slots: [] }))
    const { rerender } = render(<AppointmentMatrix studioId={2} mode="manage" />)
    const select = screen.getByLabelText('Duration (min)')
    expect(select.value).toBe('60')
    rerender(<AppointmentMatrix studioId={2} mode="manage" sessionMinutes={[50, 75]} />) // loaded later
    await waitFor(() => expect(screen.getByLabelText('Duration (min)').value).toBe('50'))
    expect([...select.options].map((o) => o.value)).toEqual(['30', '45', '50', '60', '75', '90', '120'])
  })

  it('view: booking sends the page language', async () => {
    const start = new Date() // today: always in the week shown
    start.setHours(10, 0, 0, 0)
    authFetch.mockImplementation((url, init = {}) => (init.method === 'POST'
      ? respond({ ok: true })
      : respond({ slots: [{ id: 7, datetime: start.toISOString(), duration_minutes: 60, capacity: 1, credit_cost: 1, booked_count: 0 }] })))
    render(<AppointmentMatrix studioId={2} mode="view" userId="5" lang="he" openingHour={0} closingHour={24} />)
    fireEvent.click(await screen.findByText('0/1 · 1cr')) // the slot cell
    await waitFor(() => expect(authFetch.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true))
    const [url, init] = authFetch.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(url).toMatch(/\/slots\/7\/book$/)
    expect(JSON.parse(init.body)).toEqual({ lang: 'he' })
    expect(init.headers['Content-Type']).toBe('application/json')
  })
})
