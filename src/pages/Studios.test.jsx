import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import Studios from './Studios'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (k.startsWith('services.') ? k.slice(9) : o?.count != null ? `${k}:${o.count}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))

const STUDIOS = [
  { id: 1, slug: 'calm-hands', name: 'Calm Hands', city: 'Haifa', services: ['shiatsu'] },
  { id: 2, slug: 'iron-room', name: 'Iron Room', city: 'Tel Aviv', services: ['crossfit', 'hiit'] },
  { id: 3, slug: 'flow-house', name: 'Flow House', city: 'Tel Aviv', services: ['yoga'], about: 'Morning classes' },
]

let where
function Where() { where = useLocation(); return null }
function renderAt(url) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/studios" element={<><Studios /><Where /></>} /></Routes>
    </MemoryRouter>,
  )
}
const names = () => screen.queryAllByRole('heading', { level: 3 }).map(h => h.textContent)

describe('studio directory', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ studios: STUDIOS }) }))
  })

  it('shows every studio, with the poster title and the kinds to choose from', async () => {
    renderAt('/studios')
    await waitFor(() => expect(names()).toHaveLength(3))
    expect(screen.getByRole('heading', { level: 1, name: 'studios.findYourStudio' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'studios.kinds.all', pressed: true })).toBeInTheDocument()
    for (const k of ['run', 'yoga', 'shiatsu', 'pilates', 'lift']) expect(screen.getByRole('button', { name: `studios.kinds.${k}` })).toBeInTheDocument()
  })

  it('a kind filters by services and goes into the address', async () => {
    renderAt('/studios')
    await waitFor(() => expect(names()).toHaveLength(3))
    fireEvent.click(screen.getByRole('button', { name: 'studios.kinds.lift' }))
    expect(names()).toEqual(['Iron Room'])
    expect(where.search).toBe('?kind=lift')
    fireEvent.click(screen.getByRole('button', { name: 'studios.kinds.all' }))
    expect(names()).toHaveLength(3)
    expect(where.search).toBe('')
  })

  it("the home page's ?q=yoga links open on the yoga kind, not a text search", async () => {
    renderAt('/studios?q=yoga')
    await waitFor(() => expect(names()).toEqual(['Flow House']))
    expect(screen.getByRole('button', { name: 'studios.kinds.yoga', pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('search looks in services and places too', async () => {
    renderAt('/studios')
    await waitFor(() => expect(names()).toHaveLength(3))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'shiatsu' } })
    expect(names()).toEqual(['Calm Hands'])
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tel aviv' } })
    expect(names()).toEqual(['Iron Room', 'Flow House'])
  })

  it('nothing found: an illustrated empty state with a way back to everything', async () => {
    renderAt('/studios?kind=pilates')
    await waitFor(() => expect(screen.getByText('studios.emptyTitle')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'studios.seeAll' }))
    expect(names()).toHaveLength(3)
  })
})

describe("a member's kinds of mover", () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ studios: STUDIOS }) }))
    localStorage.setItem('userKinds', JSON.stringify(['shiatsu', 'yoga']))
  })
  afterEach(() => localStorage.clear())

  it('opens on their first kind, and All is one tap away', async () => {
    renderAt('/studios')
    await waitFor(() => expect(names()).toEqual(['Calm Hands']))
    expect(screen.getByRole('button', { name: 'studios.kinds.shiatsu', pressed: true })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'studios.kinds.all' }))
    expect(names()).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'studios.kinds.all', pressed: true })).toBeInTheDocument()
  })

  it('a kind or search in the address wins over theirs', async () => {
    renderAt('/studios?kind=lift')
    await waitFor(() => expect(names()).toEqual(['Iron Room']))
    cleanup()
    renderAt('/studios?q=haifa')
    await waitFor(() => expect(names()).toEqual(['Calm Hands']))
    expect(screen.getByRole('button', { name: 'studios.kinds.all', pressed: true })).toBeInTheDocument()
  })
})
