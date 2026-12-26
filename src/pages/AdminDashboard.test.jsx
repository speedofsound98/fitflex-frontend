// The admin dashboard: logs in with the secret, then shows tables with stickers and
// illustrated empty states.
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminDashboard from './AdminDashboard'

function mockApi({ users = [], studios = [], bookings = [] } = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    const u = new URL(url, 'http://x')
    if (init.headers?.['x-admin-secret'] !== 's3cret') return { ok: false, status: 403, json: async () => ({}) }
    if (u.pathname.endsWith('/admin/stats')) return { ok: true, status: 200, json: async () => ({ users: users.length, studios: studios.length, classes: 0, bookings: bookings.length }) }
    if (u.pathname.endsWith('/admin/users')) return { ok: true, status: 200, json: async () => ({ users }) }
    if (u.pathname.endsWith('/admin/studios')) return { ok: true, status: 200, json: async () => ({ studios }) }
    if (u.pathname.endsWith('/admin/bookings')) return { ok: true, status: 200, json: async () => ({ bookings }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
}
async function logIn(secret = 's3cret') {
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Admin secret'), { target: { value: secret } })
  fireEvent.click(screen.getByRole('button', { name: 'Enter Dashboard' }))
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('AdminDashboard', () => {
  it('a wrong secret is refused', async () => {
    mockApi()
    await logIn('nope')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid admin secret')
  })

  it('empty tables show an illustrated empty state', async () => {
    mockApi()
    await logIn()
    expect(await screen.findByText('Total Users')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Users$/ }))
    expect(await screen.findByRole('heading', { name: 'No users found' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Bookings$/ }))
    expect(screen.getByRole('heading', { name: 'No bookings found' })).toBeInTheDocument()
  })

  it('studios show verified as a sticker, with verify and delete actions', async () => {
    mockApi({ studios: [{ id: 3, name: 'Birch Yoga', slug: 'birch-yoga', email: 'birch@example.com', city: 'Haifa', verified: true }, { id: 4, name: 'Oak Gym', email: 'oak@example.com', verified: false }] })
    await logIn()
    await screen.findByText('Total Studios')
    fireEvent.click(screen.getByRole('button', { name: /^Studios$/ }))
    expect(await screen.findByText('Birch Yoga')).toBeInTheDocument()
    expect(screen.getByText('Verified', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByText('Unverified')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unverify' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2)
  })
})
