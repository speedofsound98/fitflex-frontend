import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import EventDetail from './EventDetail'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.count != null ? `${k}:${o.count}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../utils/authFetch', () => ({ default: (...a) => globalThis.fetch(...a) }))

const FUTURE = new Date(Date.now() + 86400000 * 3).toISOString()
const PAST = new Date(Date.now() - 86400000 * 3).toISOString()
const event = (over = {}) => ({ id: 11, title: 'Dawn tempo', datetime: FUTURE, location: 'Beach path', description: 'Easy pace', group_id: 3, group_name: 'Dune Runners', creator_name: 'Ada Example', ...over })

function respond(ev, rsvps = []) {
  globalThis.fetch = vi.fn((url, opts) => {
    if (opts?.method) return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
    return Promise.resolve({ ok: true, json: () => Promise.resolve(ev ? { event: ev, rsvps } : { error: 'not found' }) })
  })
}
const renderPage = () => render(
  <MemoryRouter initialEntries={['/events/11']}>
    <Routes><Route path="/events/:eventId" element={<EventDetail />} /></Routes>
  </MemoryRouter>,
)

describe('event page', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it("the event title is the poster title; replies show as tags and attendees' names keep their direction", async () => {
    respond(event(), [{ user_id: 1, name: 'Ada Example', status: 'going' }, { user_id: 2, name: 'Ben Sample', status: 'maybe' }])
    renderPage()
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Dawn tempo' })
    expect(h1).toHaveClass('page-title')
    expect(screen.getByText('groups.profile.going:1')).toBeInTheDocument()
    expect(screen.getByText('groups.profile.maybe:1')).toBeInTheDocument()
    expect(screen.getByText('groups.event.going')).toBeInTheDocument()
    expect(screen.getByText('groups.event.maybe')).toBeInTheDocument()
    expect(screen.getByText('Ben Sample')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('Easy pace')).toHaveAttribute('dir', 'auto')
    expect(screen.getByRole('link', { name: /Dune Runners/ })).toHaveAttribute('href', '/groups/3')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('a member replies, then sees their reply as a tag', async () => {
    localStorage.setItem('userId', '5'); localStorage.setItem('userRole', 'user'); localStorage.setItem('userName', 'Cal Test')
    respond(event())
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'groups.event.going' }))
    await waitFor(() => expect(screen.getByText('groups.event.yourReply')).toBeInTheDocument())
    expect(globalThis.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/events\/11\/rsvp$/), expect.objectContaining({ method: 'POST', body: JSON.stringify({ status: 'going' }) }))
    expect(screen.getByRole('button', { name: 'groups.event.remove' })).toBeInTheDocument()
    expect(screen.getByText('Cal Test')).toBeInTheDocument()
  })

  it('a past event gets a Past tag and no reply buttons', async () => {
    localStorage.setItem('userId', '5'); localStorage.setItem('userRole', 'user')
    respond(event({ datetime: PAST }))
    renderPage()
    expect(await screen.findByText('groups.profile.past')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'groups.event.going' })).not.toBeInTheDocument()
  })

  it('an unknown event shows the not-found empty state', async () => {
    respond(null)
    renderPage()
    expect(await screen.findByRole('heading', { name: 'groups.event.notFound' })).toBeInTheDocument()
  })
})
