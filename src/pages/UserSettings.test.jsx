import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import UserSettings from './UserSettings'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.count != null ? `${k}:${o.count}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../components/NutritionProfileForm', () => ({ default: () => <div data-testid="nutrition-form" /> }))
const authFetch = vi.fn()
vi.mock('../utils/authFetch', () => ({ default: (...a) => authFetch(...a) }))

const json = (d, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(d) })
const S = 'dashboard.settings.'

function setup(purchases = []) {
  authFetch.mockImplementation((url, opts) => {
    if (opts?.method === 'PATCH') return json({ user: { name: 'Dana Test', credits: 12 } })
    if (url.endsWith('/purchases')) return json({ purchases })
    return json({ user: { name: 'Dana Test', email: 'dana@example.com', credits: 12, public_fields: 'name' } })
  })
  render(<MemoryRouter><UserSettings /></MemoryRouter>)
}

describe('member settings', () => {
  beforeEach(() => {
    localStorage.setItem('userRole', 'user')
    localStorage.setItem('userId', '5')
    authFetch.mockReset()
  })

  it('poster title, tabs as a tablist, credit balance and labelled switches', async () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: `${S}title` })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: `${S}tabProfile`, selected: true })).toBeInTheDocument()
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'settings-tab-profile')
    await waitFor(() => expect(screen.getByText('dana@example.com')).toBeInTheDocument())
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: `${S}displayName` })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('switch', { name: `${S}fieldBookings` })).toHaveAttribute('aria-checked', 'false')
  })

  it('arrow keys move between tabs', () => {
    setup()
    fireEvent.keyDown(screen.getByRole('tab', { name: `${S}tabProfile` }), { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: `${S}tabCredits`, selected: true })).toHaveFocus()
  })

  it('credits tab: no purchases shows an empty state', async () => {
    setup()
    fireEvent.click(screen.getByRole('tab', { name: `${S}tabCredits` }))
    expect(screen.getByRole('heading', { name: `${S}noPurchases` })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /buyCredits/ })).toHaveAttribute('href', '/pricing')
  })

  it('password tab still checks the new passwords match', () => {
    setup()
    fireEvent.click(screen.getByRole('tab', { name: `${S}tabPassword` }))
    fireEvent.change(screen.getByLabelText(`${S}newPassword`), { target: { value: 'abcdefgh' } })
    fireEvent.change(screen.getByLabelText(`${S}confirmPassword`), { target: { value: 'abcdefgx' } })
    fireEvent.click(screen.getByRole('button', { name: `${S}updatePassword` }))
    expect(screen.getByRole('alert')).toHaveTextContent(`${S}pwMismatch`)
  })

  it('saving the profile shows a plain confirmation', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: `${S}saveProfile` }))
    expect(await screen.findByRole('status')).toHaveTextContent(`${S}profileSaved`)
  })
})
