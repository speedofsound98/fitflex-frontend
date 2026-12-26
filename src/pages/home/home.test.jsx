import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { canRunWorld, pickMode } from './useHomeMode'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.returnObjects ? ['a', 'b', 'c'] : k), i18n: { language: 'en', dir: () => 'ltr', changeLanguage: vi.fn() } }),
}))
vi.mock('../../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('./world/HomeWorld', () => ({ default: () => <div data-testid="world" /> }))

// A fake window: which media queries match, data saver, WebGL2.
function fakeWin({ wide = true, fine = true, reduce = false, saveData = false, gl = true } = {}) {
  return {
    matchMedia: (q) => ({
      matches: q.includes('min-width') ? wide : q.includes('hover') ? fine : q.includes('reduced-motion') ? reduce : false,
    }),
    navigator: { connection: { saveData } },
    document: { createElement: () => ({ getContext: () => (gl ? {} : null) }) },
  }
}

describe('which home page', () => {
  it('the world only on wide screens with a mouse, motion allowed, no data saver, WebGL2', () => {
    expect(canRunWorld(fakeWin())).toBe(true)
    expect(canRunWorld(fakeWin({ wide: false }))).toBe(false)
    expect(canRunWorld(fakeWin({ fine: false }))).toBe(false) // touch tablets
    expect(canRunWorld(fakeWin({ reduce: true }))).toBe(false)
    expect(canRunWorld(fakeWin({ saveData: true }))).toBe(false)
    expect(canRunWorld(fakeWin({ gl: false }))).toBe(false)
    expect(canRunWorld(null)).toBe(false)
  })

  it('a saved choice wins, but the world is never forced onto a device that cannot draw it', () => {
    expect(pickMode(true, null)).toBe('world')
    expect(pickMode(true, 'simple')).toBe('simple')
    expect(pickMode(false, 'world')).toBe('simple')
  })
})

describe('the scroll page', () => {
  beforeEach(() => {
    localStorage.clear()
    globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ board: [{ rank: 1, name: 'Dana L.', time_ms: 15530 }] }) }))
  })
  afterEach(() => { vi.restoreAllMocks() })

  async function renderHome() {
    const { default: Home } = await import('../Home')
    render(<MemoryRouter><Home /></MemoryRouter>)
  }

  it('without a capable desktop, shows the scroll page: every kind of mover, with real links', async () => {
    await renderHome()
    expect(screen.queryByTestId('world')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'landing.scroll.tagline' })).toBeInTheDocument()
    for (const k of ['run', 'yoga', 'shiatsu', 'pilates', 'lift', 'pack', 'race', 'credits', 'studio']) {
      expect(screen.getByRole('heading', { level: 2, name: `landing.scroll.scenes.${k}.title` })).toBeInTheDocument()
    }
    const link = (name) => screen.getByRole('link', { name: new RegExp(name) })
    expect(link('landing.scroll.findClass')).toHaveAttribute('href', '/studios')
    expect(link('landing.scroll.scenes.yoga.cta')).toHaveAttribute('href', '/studios?q=yoga')
    expect(link('landing.scroll.scenes.shiatsu.cta')).toHaveAttribute('href', '/studios?q=shiatsu')
    expect(link('landing.scroll.scenes.pack.cta')).toHaveAttribute('href', '/groups')
    expect(link('landing.scroll.join')).toHaveAttribute('href', '/signup')
    expect(link('landing.scroll.nav.login')).toHaveAttribute('href', '/login')
    // phones don't get a button to the 3D version
    expect(screen.queryByRole('button', { name: 'landing.scroll.scenes.race.open' })).toBeNull()
  })

  it('the route down the side has a stop for the intro and each scene', async () => {
    await renderHome()
    const nav = screen.getByRole('navigation', { name: 'landing.scroll.scenesNav' })
    expect(nav.querySelectorAll('button')).toHaveLength(10)
    expect(nav.querySelector('[aria-current="step"]')).not.toBeNull()
  })

  it('shows the live race board, names only', async () => {
    await renderHome()
    await waitFor(() => expect(screen.getByText('Dana L.')).toBeInTheDocument())
    expect(screen.getByText('15.53')).toBeInTheDocument()
    expect(globalThis.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/race\/board\?course=track$/))
  })

  it('members get their dashboard instead of sign up', async () => {
    localStorage.setItem('userName', 'Dana')
    localStorage.setItem('userRole', 'user')
    await renderHome()
    expect(screen.getByRole('link', { name: /^landing.scroll.dashboard/ })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: /landing.scroll.nav.dashboard/ })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: /landing.scroll.scenes.run.cta/ })).toHaveAttribute('href', '/running')
  })
})
