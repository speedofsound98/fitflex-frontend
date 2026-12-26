import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import GroupProfile from './GroupProfile'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.count != null ? `${k}:${o.count}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../utils/authFetch', () => ({ default: (...a) => globalThis.fetch(...a) }))

const GROUP = { id: 3, name: 'Dune Runners', city: 'Haifa', sport_type: 'Running', member_count: 2, cover_emoji: '🏃', description: 'Sunday long runs' }
const MEMBERS = [{ id: 1, name: 'Ada Example', role: 'admin' }, { id: 2, name: 'Ben Sample', role: 'member' }]
const FUTURE = new Date(Date.now() + 86400000 * 3).toISOString()
const PAST = new Date(Date.now() - 86400000 * 3).toISOString()

function respond({ group = GROUP, events = [], posts = [] } = {}) {
  globalThis.fetch = vi.fn((url) => {
    let body = {}
    if (/\/groups\/3\/events$/.test(url)) body = { events }
    else if (/\/groups\/3\/posts$/.test(url)) body = { posts }
    else if (/\/groups\/3$/.test(url)) body = group ? { group, members: MEMBERS } : { error: 'not found' }
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
  })
}
const renderPage = () => render(
  <MemoryRouter initialEntries={['/groups/3']}>
    <Routes><Route path="/groups/:id" element={<GroupProfile />} /></Routes>
  </MemoryRouter>,
)

describe('group page', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it("the group's name is the one poster title, with tags for sport, place and members", async () => {
    respond()
    renderPage()
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Dune Runners' })
    expect(h1).toHaveClass('page-title')
    expect(h1).toHaveAttribute('dir', 'auto')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByText('groups.members:2')).toBeInTheDocument()
    expect(screen.getByText('groups.sports.Running')).toBeInTheDocument()
    expect(screen.getByText('Sunday long runs')).toHaveAttribute('dir', 'auto')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument() // the site footer
  })

  it('a member who is not in the group can join; the admin sees edit and delete', async () => {
    localStorage.setItem('userId', '9'); localStorage.setItem('userRole', 'user')
    respond()
    const { unmount } = renderPage()
    expect(await screen.findByRole('button', { name: 'groups.profile.join' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'groups.profile.delete' })).not.toBeInTheDocument()
    unmount()

    localStorage.setItem('userId', '1')
    respond()
    renderPage()
    expect(await screen.findByRole('button', { name: 'groups.profile.delete' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'groups.profile.edit' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'groups.profile.join' })).not.toBeInTheDocument()
  })

  it('no events: an empty state; with events: date, replies and past as tags', async () => {
    respond()
    const { unmount } = renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /groups.profile.events/ }))
    expect(screen.getByRole('heading', { level: 2, name: 'groups.profile.eventsEmpty' })).toBeInTheDocument()
    unmount()

    respond({ events: [
      { id: 11, title: 'Dawn tempo', datetime: FUTURE, going_count: 4, maybe_count: 1 },
      { id: 12, title: 'Old long run', datetime: PAST, going_count: 2, maybe_count: 0 },
    ] })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /groups.profile.events/ }))
    await waitFor(() => expect(screen.getByText('Dawn tempo')).toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Dawn tempo/ })).toHaveAttribute('href', '/events/11')
    expect(screen.getByText('groups.profile.going:4')).toBeInTheDocument()
    expect(screen.getByText('groups.profile.maybe:1')).toBeInTheDocument()
    expect(screen.getAllByText('groups.profile.past')).toHaveLength(1)
  })

  it('members tab marks the admin with a tag', async () => {
    respond()
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /groups.profile.members/ }))
    expect(screen.getByText('groups.profile.membersCount:2')).toBeInTheDocument()
    expect(screen.getByText('groups.admin')).toBeInTheDocument()
  })

  it('an unknown group shows the not-found empty state with a way back', async () => {
    respond({ group: null })
    renderPage()
    expect(await screen.findByRole('heading', { name: 'groups.profile.notFound' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /groups.profile.back/ })).toHaveAttribute('href', '/groups')
  })
})
