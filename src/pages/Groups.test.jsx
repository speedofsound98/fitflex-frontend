import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Groups from './Groups'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.count != null ? `${k}:${o.count}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../utils/authFetch', () => ({ default: (...a) => globalThis.fetch(...a) }))

const GROUPS = [
  { id: 1, name: 'Dune Runners', city: 'Haifa', sport_type: 'Running', member_count: 1, cover_emoji: '🏃', description: 'Sunday long runs' },
  { id: 2, name: 'Quiet Mats', city: 'Tel Aviv', sport_type: 'Yoga', member_count: 7, is_private: true },
]
const respond = (groups, mine = []) => {
  globalThis.fetch = vi.fn((url) => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ groups: /\/users\//.test(url) ? mine : groups }),
  }))
}
const renderPage = () => render(<MemoryRouter><Groups /></MemoryRouter>)
const names = () => screen.queryAllByRole('heading', { level: 3 }).map(h => h.textContent)

describe('communities list', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it('shows the poster title and each group as a card with a member count tag', async () => {
    respond(GROUPS)
    renderPage()
    await waitFor(() => expect(names()).toEqual(['Dune Runners', 'Quiet Mats']))
    expect(screen.getByRole('heading', { level: 1, name: 'groups.title' })).toBeInTheDocument()
    expect(screen.getByText('groups.members:1')).toBeInTheDocument()
    expect(screen.getByText('groups.members:7')).toBeInTheDocument()
    expect(screen.getByText('groups.private')).toBeInTheDocument()
    expect(screen.getByText('Sunday long runs')).toHaveAttribute('dir', 'auto')
    expect(screen.getByRole('link', { name: /Dune Runners/ })).toHaveAttribute('href', '/groups/1')
  })

  it('a member sees Joined on their groups and Join only on public groups they are not in', async () => {
    localStorage.setItem('userId', '5'); localStorage.setItem('userRole', 'user')
    respond(GROUPS, [])
    renderPage()
    await waitFor(() => expect(names()).toHaveLength(2))
    expect(screen.getByRole('button', { name: 'groups.list.joinName' })).toBeInTheDocument() // only Dune Runners: Quiet Mats is private
    expect(screen.getAllByRole('button', { name: 'groups.list.joinName' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: /groups.list.create/ })).toBeInTheDocument()
  })

  it('their own groups show under My groups with a Joined tag and Leave', async () => {
    localStorage.setItem('userId', '5'); localStorage.setItem('userRole', 'user')
    respond(GROUPS, [GROUPS[0]])
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'groups.list.myGroups' })).toBeInTheDocument())
    expect(screen.getAllByText('groups.joinedTag')).toHaveLength(2) // the card under My groups and under All groups
    expect(screen.getAllByRole('button', { name: 'groups.list.leaveName' })).toHaveLength(2)
  })

  it('an empty list shows the pack empty state', async () => {
    respond([])
    renderPage()
    expect(await screen.findByRole('heading', { level: 2, name: 'groups.list.emptyTitle' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'groups.list.clearFilters' })).not.toBeInTheDocument()
  })

  it('a search with no match offers to clear it', async () => {
    respond(GROUPS)
    renderPage()
    await waitFor(() => expect(names()).toHaveLength(2))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByText('groups.list.results:0')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'groups.list.clearFilters' }))
    expect(names()).toHaveLength(2)
  })
})
