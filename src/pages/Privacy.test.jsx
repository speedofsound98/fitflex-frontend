import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import fs from 'node:fs'
import path from 'node:path'
import { SiteFooter } from '../components/ui'
import Privacy from './Privacy'
import { PRIVACY } from './privacyText'

vi.mock('../hooks/useBlogLanguage', () => ({ useBlogListLanguage: () => {} }))
vi.mock('../components/NavBar', () => ({ default: () => null }))
const open = (at, el) => render(<HelmetProvider><MemoryRouter initialEntries={[at]}>{el}</MemoryRouter></HelmetProvider>)
beforeEach(() => localStorage.clear())

describe('privacy policy', () => {
  it('reads in the language of its address, with an address to write to', () => {
    open('/he/privacy', <Privacy />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(PRIVACY.he.title)
    expect(within(screen.getByRole('main')).getByRole('link')).toHaveAttribute('href', 'mailto:fitflex@nadavhardof.com')
  })
  it('says the same things in both languages', () => {
    const shape = (l) => PRIVACY[l].sections.map(s => [s.body?.length || 0, s.list?.length || 0])
    expect(shape('he')).toEqual(shape('en'))
  })
})

describe('footer', () => {
  const links = () => within(screen.getByRole('contentinfo')).getAllByRole('link').map(a => a.getAttribute('href'))
  it('every link is a real page', () => {
    const main = fs.readFileSync(path.resolve(__dirname, '../main.jsx'), 'utf8')
    const routes = [...main.matchAll(/path="([^"]+)"/g)].map(m => m[1])
    for (const role of [null, 'user', 'studio']) {
      if (role) localStorage.setItem('userRole', role); else localStorage.clear()
      const { unmount } = open('/', <SiteFooter />)
      for (const to of links().filter(x => x.startsWith('/'))) expect(routes.includes(to) || routes.includes(to.replace(/^\/(running|dashboard)\//, '')), to).toBe(true)
      unmount()
    }
  })
  it('offers visitors log in, and members their own pages', () => {
    const { unmount } = open('/', <SiteFooter />)
    expect(links()).toEqual(expect.arrayContaining(['/login', '/signup', '/privacy']))
    unmount()
    localStorage.setItem('userRole', 'user')
    open('/', <SiteFooter />)
    expect(links()).toContain('/dashboard/bookings')
    expect(links()).not.toContain('/login')
  })
})
