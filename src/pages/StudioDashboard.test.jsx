// The studio dashboard in the site's look: the studio's name as the page title, an empty class
// list with a way forward, appointment slots switched on with a real switch.
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import StudioDashboard from './StudioDashboard'

vi.mock('../components/NavBar', () => ({ default: () => null }))
vi.mock('../components/AppointmentMatrix', () => ({ default: () => <p>slots matrix</p> }))

let calls
function mockApi({ classes = [], studio = { id: 5, name: 'Cedar Studio', verified: true } } = {}) {
  calls = []
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    const u = new URL(url, 'http://x')
    calls.push({ path: u.pathname, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : undefined })
    if (u.pathname.endsWith('/studios/5/classes')) return { ok: true, status: 200, json: async () => ({ classes }) }
    if (u.pathname.endsWith('/studios/5/analytics')) return { ok: true, status: 200, json: async () => ({ totalBookings: 3, totalRevenue: 6, classes }) }
    if (u.pathname.endsWith('/studios/5')) return { ok: true, status: 200, json: async () => ({ studio }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
}
const page = () => render(<MemoryRouter><StudioDashboard /></MemoryRouter>)

beforeEach(() => {
  localStorage.setItem('userId', '5'); localStorage.setItem('userName', 'Cedar Studio')
  localStorage.setItem('userRole', 'studio'); localStorage.setItem('authToken', 't')
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

describe('StudioDashboard', () => {
  it('titles the page with the studio name and shows the verified sticker and the numbers', async () => {
    mockApi()
    page()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cedar Studio')
    expect(await screen.findByText('Verified')).toBeInTheDocument()
    expect(await screen.findByText('Total bookings')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Overview/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('an empty class list says so, and a class row has its actions', async () => {
    mockApi()
    const { unmount } = page()
    fireEvent.click(screen.getByRole('button', { name: /^Classes$/ }))
    expect(await screen.findByRole('heading', { name: 'No classes yet' })).toBeInTheDocument()
    unmount()

    mockApi({ classes: [{ id: 9, name: 'Morning Flow', datetime: '2030-01-07T07:00:00Z', sport_type: 'Yoga', credit_cost: 2, capacity: 12 }] })
    page()
    fireEvent.click(screen.getByRole('button', { name: /^Classes$/ }))
    expect(await screen.findByText('Morning Flow')).toBeInTheDocument()
    expect(screen.getByText('Yoga', { selector: 'span' })).toBeInTheDocument()
    for (const name of ['Edit', 'Roster', 'Message', 'Delete']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
  })

  it('appointment slots: an empty state until switched on, then the switch saves', async () => {
    mockApi()
    page()
    await screen.findByText('Verified') // the studio has loaded
    fireEvent.click(screen.getByRole('button', { name: /^Appointments$/ }))
    expect(screen.getByRole('heading', { name: /Enable appointment slots/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch', { name: 'Appointment slots' }))
    expect(await screen.findByText('slots matrix')).toBeInTheDocument()
    await waitFor(() => expect(calls.some(c => c.method === 'PATCH' && c.body?.offers_appointments === true)).toBe(true))
  })
})
