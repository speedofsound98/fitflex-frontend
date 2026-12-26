import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import Bookings from './Bookings'
import Overview from './Overview'
import BrowseClasses from './BrowseClasses'
import UserDashboardLayout from './UserDashboardLayout'
import ClassCard from '../../components/ClassCard'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k, o) => (o?.name != null ? `${k}:${o.name}` : o?.count != null ? `${k}:${o.count}` : k),
    i18n: { language: 'en' },
  }),
}))
vi.mock('../../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../../components/running/DashboardRunningCard', () => ({ default: () => <div data-testid="running-card" /> }))
const authFetch = vi.fn()
vi.mock('../../utils/authFetch', () => ({ default: (...a) => authFetch(...a) }))

const later = new Date(Date.now() + 3 * 864e5).toISOString()
const earlier = new Date(Date.now() - 3 * 864e5).toISOString()

function withContext(element, ctx, path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Outlet context={ctx} />}>
          <Route path="*" element={element} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}
const base = { classes: [], studios: [], bookings: [], bookedIds: new Set(), book: vi.fn(), cancelBooking: vi.fn() }

describe('bookings', () => {
  it('no bookings: an empty state with a way to find a class', () => {
    withContext(<Bookings />, base)
    expect(screen.getByRole('heading', { name: 'dashboard.noBookings' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /dashboard.browseClasses/ })).toHaveAttribute('href', '/dashboard/classes')
  })

  it('upcoming bookings can be cancelled, past ones show as completed', () => {
    const cancelBooking = vi.fn()
    withContext(<Bookings />, {
      ...base, cancelBooking,
      bookings: [
        { id: 7, class_name: 'Dawn Flow', studio_name: 'Flow House', datetime: later, sport_type: 'Yoga' },
        { id: 8, class_name: 'Old Lift', studio_name: 'Iron Room', datetime: earlier },
      ],
    })
    expect(screen.getByText('dashboard.upcoming')).toBeInTheDocument()
    expect(screen.getByText('dashboard.completed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'dashboard.cancelBookingFor:Old Lift' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.cancelBookingFor:Dawn Flow' }))
    expect(cancelBooking).toHaveBeenCalledWith(7)
  })
})

describe('class card', () => {
  const cls = { id: 3, name: 'Morning Flow', studio_id: 1, studio_name: 'Flow House', datetime: later, credit_cost: 2, sport_type: 'Yoga' }

  it('takes its kind from the sport type and books with a button', () => {
    const onBook = vi.fn()
    withContext(<ClassCard cls={cls} onBook={onBook} bookedIds={new Set()} />, base)
    expect(screen.getByText('studios.kinds.yoga')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.bookClass' }))
    expect(onBook).toHaveBeenCalledWith(3)
  })

  it("falls back to the studio's services, and shows Booked as a label", () => {
    withContext(<ClassCard cls={{ ...cls, sport_type: 'Mixed', studio_services: ['crossfit'] }} onBook={vi.fn()} bookedIds={new Set([3])} />, base)
    expect(screen.getByText('studios.kinds.lift')).toBeInTheDocument()
    expect(screen.getByText('dashboard.booked')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('overview', () => {
  it('empty: scenes for no next class and nothing to recommend', () => {
    withContext(<Overview />, base)
    expect(screen.getByRole('heading', { name: 'dashboard.noUpcomingClasses' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'dashboard.noRecommend' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /dashboard.browseStudios/ })).toHaveAttribute('href', '/dashboard/studios')
    expect(screen.getByTestId('running-card')).toBeInTheDocument()
  })

  it('shows the next booked class', () => {
    withContext(<Overview />, { ...base, bookings: [{ id: 1, class_id: 9, class_name: 'Track Night', studio_name: 'Fast Lane', datetime: later, sport_type: 'Running' }] })
    expect(screen.getByRole('heading', { name: 'Track Night' })).toBeInTheDocument()
    expect(screen.getByText('studios.kinds.run')).toBeInTheDocument()
  })
})

describe('browse classes', () => {
  it('no match: an empty state that clears the search', () => {
    withContext(<BrowseClasses />, { ...base, classes: [{ id: 1, name: 'Morning Flow', studio_name: 'Flow House', datetime: later, credit_cost: 1 }] })
    fireEvent.change(screen.getByRole('searchbox', { name: 'dashboard.searchClasses' }), { target: { value: 'zzz' } })
    expect(screen.getByRole('heading', { name: 'dashboard.noClassesMatch' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.clearSearch' }))
    expect(screen.getByRole('heading', { name: 'Morning Flow' })).toBeInTheDocument()
  })
})

describe('dashboard layout', () => {
  beforeEach(() => {
    localStorage.setItem('userRole', 'user')
    localStorage.setItem('userId', '5')
    localStorage.setItem('userName', 'Dana')
    const json = (d) => Promise.resolve({ ok: true, json: () => Promise.resolve(d) })
    authFetch.mockImplementation((url, opts) => {
      if (opts?.method === 'POST') return json({ ok: true })
      if (url.endsWith('/classes')) return json({ classes: [{ id: 3, name: 'Morning Flow', studio_id: 1, studio_name: 'Flow House', datetime: later, credit_cost: 2 }] })
      return json({ bookings: [] })
    })
    globalThis.fetch = vi.fn(() => json({ studios: [{ id: 1, name: 'Flow House', services: ['pilates'] }] }))
  })

  it('poster title, pill tabs with the current one marked, and a plain-words toast after booking', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard/classes']}>
        <Routes>
          <Route path="/dashboard" element={<UserDashboardLayout />}>
            <Route path="classes" element={<BrowseClasses />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'dashboard.welcomeBack:Dana' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'dashboard.tabClasses' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'dashboard.tabOverview' })).not.toHaveAttribute('aria-current')
    // the class takes its studio's kind once studios load
    await waitFor(() => expect(screen.getByText('studios.kinds.pilates')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.bookClass' }))
    expect(await screen.findByRole('status')).toHaveTextContent('dashboard.classBooked')
  })
})
