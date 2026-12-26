// AppointmentMatrix: the studio's session lengths set the default slot length; a booking
// carries the page language (for the reminder email). Credits/booking logic is unchanged.
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import authFetch from '../utils/authFetch'
import AppointmentMatrix from './AppointmentMatrix'
import i18n from '../i18n'
import { getTimeRows } from '../utils/timeRows'

vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))
const respond = (body) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

beforeEach(() => { authFetch.mockReset(); i18n.changeLanguage('en') })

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
    fireEvent.click(await screen.findByText('0/1 · 1 cr')) // the slot cell
    await waitFor(() => expect(authFetch.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true))
    const [url, init] = authFetch.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(url).toMatch(/\/slots\/7\/book$/)
    expect(JSON.parse(init.body)).toEqual({ lang: 'he' })
    expect(init.headers['Content-Type']).toBe('application/json')
  })

  it("view: the studio's classes show in the calendar and book through /book", async () => {
    const at = new Date()
    at.setHours(23, 0, 0, 0) // later today: in this week and not yet past
    authFetch.mockImplementation((url, init = {}) => {
      if (init.method === 'POST') return respond({ ok: true })
      if (/\/classes$/.test(url)) {
        return respond({ classes: [{ id: 9, name: 'שיאצו', datetime: at.toISOString(), credit_cost: 0, capacity: 1, booked_count: 0, my_booking_id: null }] })
      }
      return respond({ slots: [] })
    })
    render(<AppointmentMatrix studioId={2} mode="view" userId="5" openingHour={9} closingHour={18} />)
    fireEvent.click(await screen.findByText('שיאצו')) // 23:00 is outside 9–18, so the rows stretched
    await waitFor(() => expect(authFetch.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true))
    const [url, init] = authFetch.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(url).toMatch(/\/book$/)
    expect(JSON.parse(init.body)).toEqual({ class_id: 9 })
  })

  it('manage: classes are shown read-only', async () => {
    const at = new Date()
    at.setHours(23, 0, 0, 0)
    authFetch.mockImplementation((url) => (/\/classes$/.test(url)
      ? respond({ classes: [{ id: 9, name: 'Shiatsu', datetime: at.toISOString(), credit_cost: 1, capacity: 1, booked_count: 1, my_booking_id: null }] })
      : respond({ slots: [] })))
    render(<AppointmentMatrix studioId={2} mode="manage" />)
    fireEvent.click(await screen.findByText('Shiatsu'))
    expect(authFetch.mock.calls.some(([, i]) => i?.method)).toBe(false) // no booking, no new slot
  })

  it('time rows stretch to fit sessions outside the opening hours', () => {
    const early = new Date(); early.setHours(8, 0, 0, 0)
    const late = new Date(); late.setHours(20, 30, 0, 0)
    expect(getTimeRows(9, 18)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17])
    expect(getTimeRows(9, 18, [{ datetime: early }, { datetime: late }])).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
  })

  it('view: speaks Hebrew on a Hebrew page; manage stays English', async () => {
    authFetch.mockImplementation(() => respond({ slots: [], classes: [] }))
    await i18n.changeLanguage('he')
    const { unmount } = render(<AppointmentMatrix studioId={2} mode="view" userId={5} lang="he" />)
    expect(screen.getByText('השבוע הבא')).toBeTruthy()
    expect(screen.getByText('פנוי')).toBeTruthy()
    expect(screen.queryByText('Next week')).toBeNull()
    unmount()
    render(<AppointmentMatrix studioId={2} mode="manage" />)
    expect(screen.getByText('Next week')).toBeTruthy()
    expect(screen.getByLabelText('Duration (min)')).toBeTruthy()
  })
})
