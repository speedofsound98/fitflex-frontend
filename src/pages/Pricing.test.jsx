import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import authFetch from '../utils/authFetch'
import Pricing from './Pricing'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k, o) => (o?.price ? `${k}:${o.price}` : k), i18n: { language: 'en' } }) }))
vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))

const ok = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
const PACKS = [
  { id: 1, credits: 5, price_cents: 5000 },
  { id: 2, credits: 10, price_cents: 9000, popular: true },
  { id: 3, credits: 20, price_cents: 16000 },
]

function renderAt(url = '/pricing') {
  render(<MemoryRouter initialEntries={[url]}><Pricing open /></MemoryRouter>)
}
const packCards = () => within(screen.getByRole('main')).getAllByRole('listitem')

beforeEach(() => {
  authFetch.mockReset()
  authFetch.mockImplementation((url) => (url.endsWith('/credit-packs') ? ok({ packs: PACKS }) : ok({})))
  localStorage.clear()
})
afterEach(() => localStorage.clear())

describe('Pricing', () => {
  it('shows the poster title, every pack with its price, and how credits work', async () => {
    renderAt()
    await waitFor(() => expect(packCards()).toHaveLength(3))
    expect(authFetch.mock.calls[0][0]).toMatch(/\/credit-packs$/)
    expect(screen.getByRole('heading', { level: 1, name: 'pricing.title' })).toBeInTheDocument()
    for (const [credits, price] of [['5', '$50.00'], ['10', '$90.00'], ['20', '$160.00']]) {
      const card = screen.getByRole('heading', { level: 2, name: `${credits} pricing.credits` }).closest('li')
      expect(within(card).getByText(price)).toBeInTheDocument()
    }
    // Only the popular pack wears the sticker.
    expect(screen.getAllByText('pricing.mostPopular')).toHaveLength(1)
    expect(within(packCards()[1]).getByText('pricing.mostPopular')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'pricing.howCreditsWork' })).toBeInTheDocument()
    expect(screen.getByText('pricing.cancelDesc')).toBeInTheDocument()
    expect(screen.getByText('pricing.info2Desc')).toBeInTheDocument()
  })

  it('guests get a log-in link on every pack, no buy buttons', async () => {
    renderAt()
    await waitFor(() => expect(packCards()).toHaveLength(3))
    const links = screen.getAllByRole('link', { name: /pricing.loginToBuy/ })
    expect(links).toHaveLength(3)
    links.forEach(l => expect(l).toHaveAttribute('href', '/login'))
    expect(screen.queryByRole('button', { name: 'pricing.buyNow' })).toBeNull()
  })

  it('members get buy buttons that start the same Stripe checkout request', async () => {
    localStorage.setItem('userId', '42')
    localStorage.setItem('userRole', 'user')
    authFetch.mockImplementation((url) => (url.endsWith('/credit-packs')
      ? ok({ packs: PACKS })
      : Promise.resolve({ ok: false, json: () => Promise.resolve({ error: 'Card declined' }) })))
    renderAt()
    await waitFor(() => expect(packCards()).toHaveLength(3))
    expect(screen.queryByRole('link', { name: /pricing.loginToBuy/ })).toBeNull()
    const buttons = screen.getAllByRole('button', { name: 'pricing.buyNow' })
    expect(buttons).toHaveLength(3)
    fireEvent.click(buttons[1])
    await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(2))
    const [url, opts] = authFetch.mock.calls[1]
    expect(url).toMatch(/\/payments\/create-session$/)
    expect(opts.method).toBe('POST')
    expect(JSON.parse(opts.body)).toEqual({ pack_id: 2, user_id: 42 })
    expect(await screen.findByRole('status')).toHaveTextContent('Card declined')
  })

  it('a studio account sees the log-in link, not buy buttons', async () => {
    localStorage.setItem('userId', '7')
    localStorage.setItem('userRole', 'studio')
    renderAt()
    await waitFor(() => expect(packCards()).toHaveLength(3))
    expect(screen.queryByRole('button', { name: 'pricing.buyNow' })).toBeNull()
  })

  it('reports a finished payment from the address', async () => {
    renderAt('/pricing?payment=success')
    expect(await screen.findByRole('status')).toHaveTextContent('pricing.paySuccess')
  })

  it('reports a cancelled payment', async () => {
    renderAt('/pricing?payment=cancelled')
    expect(await screen.findByRole('status')).toHaveTextContent('pricing.payCancelled')
  })
})

describe('while buying credits is closed', () => {
  it('says it is under construction, points to classes, and loads no packs', async () => {
    const { default: Closed } = await import('./Pricing')
    authFetch.mockClear?.()
    render(<MemoryRouter><Closed /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'pricing.soonTitle' })).toBeInTheDocument()
    expect(screen.getByText('pricing.soonTag')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /pricing.soonCta/ })).toHaveAttribute('href', '/studios')
    expect(screen.queryByRole('button')).toBeNull()
    expect(authFetch).not.toHaveBeenCalledWith(expect.stringContaining('/credit-packs'))
  })
})

