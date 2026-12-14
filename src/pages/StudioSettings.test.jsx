// Studio settings, Public Profile tab: the new page fields, validation messages, checklist.
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import authFetch from '../utils/authFetch'
import StudioSettings from './StudioSettings'
import { SITE_URL, SLUG_RULE } from '../utils/studioPage'

vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))
vi.mock('../components/NavBar', () => ({ default: () => null }))

const STUDIO = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', name_he: null, tagline_he: null, about_he: null,
  location_he: null, city_he: null, city: 'Jerusalem', location: 'Efraim 2', about: '', phone: '', website: '',
  instagram: '', services: [], cover_photo: null, verified: true,
}
const respond = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })

function setup({ studio = STUDIO, onPatch = (body) => respond(200, { studio: { ...studio, ...body } }) } = {}) {
  authFetch.mockImplementation((url, init = {}) => {
    if (init.method === 'PATCH') return onPatch(JSON.parse(init.body))
    return respond(200, { studio })
  })
  render(<MemoryRouter><StudioSettings /></MemoryRouter>)
}
const patches = () => authFetch.mock.calls.filter(([, i]) => i?.method === 'PATCH').map(([, i]) => JSON.parse(i.body))
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Profile' }))

beforeEach(() => {
  authFetch.mockReset()
  localStorage.setItem('userId', '2')
  localStorage.setItem('userRole', 'studio')
})

describe('StudioSettings: page fields', () => {
  it('shows the street address, Hebrew inputs (rtl) with the helper text, and the page address', async () => {
    setup()
    expect(await screen.findByDisplayValue('Efraim 2')).toBeInTheDocument()
    expect(screen.getByText('Street address')).toBeInTheDocument()
    expect(screen.getByText('Shown on your Hebrew page. Leave empty to show the English text.')).toBeInTheDocument()
    for (const label of ['Name (Hebrew)', 'Tagline (Hebrew)', 'About (Hebrew)', 'Street address (Hebrew)', 'City (Hebrew)']) {
      expect(screen.getByLabelText(label), label).toHaveAttribute('dir', 'rtl')
    }
    expect(screen.getByLabelText('Page address')).toHaveValue('laurence-berman')
    expect(screen.getByText(`${SITE_URL.replace(/^https?:\/\//, '')}/studios/`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^View page/ })).toHaveAttribute('href', '/studios/laurence-berman')
    expect(screen.getByRole('link', { name: /^View Hebrew page/ })).toHaveAttribute('href', '/he/studios/laurence-berman')
  })

  it('service chips show both labels and toggle; the save sends the list and the Hebrew text', async () => {
    setup()
    await screen.findByDisplayValue('Efraim 2')
    const group = screen.getByRole('group', { name: 'What you offer' })
    const shiatsu = within(group).getByRole('button', { name: /Shiatsu/ })
    expect(shiatsu).toHaveTextContent('Shiatsu · שיאצו')
    expect(shiatsu).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(shiatsu)
    fireEvent.click(within(group).getByRole('button', { name: /Reflexology/ }))
    fireEvent.click(within(group).getByRole('button', { name: /Massage/ }))
    fireEvent.click(within(group).getByRole('button', { name: /Massage/ })) // off again
    expect(shiatsu).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(screen.getByLabelText('Name (Hebrew)'), { target: { value: 'לורנס ברמן' } })
    fireEvent.change(screen.getByLabelText('City (Hebrew)'), { target: { value: 'ירושלים' } })
    save()
    await screen.findByText('Profile saved!')
    const [body] = patches()
    expect(body.services).toEqual(['shiatsu', 'reflexology'])
    expect(body.name_he).toBe('לורנס ברמן')
    expect(body.city_he).toBe('ירושלים')
    expect(body.location).toBe('Efraim 2')
    expect('slug' in body).toBe(false) // unchanged address is not sent
  })

  it('Hebrew gender: shows the saved choice, sends gender_he, and links to the studio\'s blog', async () => {
    setup({ studio: { ...STUDIO, gender_he: 'f' } })
    await screen.findByDisplayValue('Efraim 2')
    const g = screen.getByLabelText('In Hebrew, words about you are written as')
    expect(g).toHaveValue('f')
    expect(screen.getByRole('link', { name: 'My blog' })).toHaveAttribute('href', '/studio/blog')
    save()
    await screen.findByText('Profile saved!')
    expect(patches()[0].gender_he).toBe('f')
    fireEvent.change(g, { target: { value: '' } })
    save()
    await waitFor(() => expect(patches()).toHaveLength(2))
    expect(patches()[1].gender_he).toBe('')
  })

  it('a bad page address is stopped before sending, with the rule', async () => {
    setup()
    await screen.findByDisplayValue('Efraim 2')
    fireEvent.change(screen.getByLabelText('Page address'), { target: { value: 'no spaces allowed' } })
    save()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(SLUG_RULE)
    expect(screen.getByLabelText('Page address')).toHaveAttribute('aria-invalid', 'true')
    expect(patches()).toHaveLength(0)
  })

  it('a changed address is sent lowercased; 409 shows "taken" at the field', async () => {
    setup({ onPatch: () => respond(409, { error: 'That page address is taken' }) })
    await screen.findByDisplayValue('Efraim 2')
    fireEvent.change(screen.getByLabelText('Page address'), { target: { value: 'Laurence-Shiatsu' } })
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('That page address is taken')
    expect(patches()[0].slug).toBe('laurence-shiatsu')
    expect(screen.queryByText('Profile saved!')).toBeNull()
  })

  it('a 400 from the server is shown as is', async () => {
    setup({ onPatch: () => respond(400, { error: 'services must be a list from the allowed treatments' }) })
    await screen.findByDisplayValue('Efraim 2')
    save()
    expect(await screen.findByText('services must be a list from the allowed treatments')).toBeInTheDocument()
  })

  it('after a successful address change the links point at the new address', async () => {
    setup()
    await screen.findByDisplayValue('Efraim 2')
    fireEvent.change(screen.getByLabelText('Page address'), { target: { value: 'laurence-shiatsu' } })
    save()
    await screen.findByText('Profile saved!')
    expect(screen.getByRole('link', { name: /^View page/ })).toHaveAttribute('href', '/studios/laurence-shiatsu')
  })
})

describe('StudioSettings: search visibility checklist', () => {
  const items = () => within(screen.getByRole('region', { name: 'Search visibility checklist' })).getAllByRole('listitem').map((li) => li.textContent)

  it('ticks what the saved page has and lists what is missing', async () => {
    setup()
    await screen.findByDisplayValue('Efraim 2')
    expect(items()).toEqual([
      'About text (English) (missing)', 'About text (Hebrew) (missing)', 'At least one service in "What you offer" (missing)',
      'City (done)', 'Hebrew name (missing)', 'Cover photo (missing)', 'Phone or website (missing)',
      'Opening hours for each day (missing)', 'Session lengths (missing)', 'Languages you speak (missing)',
      'Accessibility (step-free, floor or notes) (missing)', 'A contact button (WhatsApp, call or email) (missing)',
    ])
  })

  it('updates after saving', async () => {
    setup()
    await screen.findByDisplayValue('Efraim 2')
    fireEvent.click(within(screen.getByRole('group', { name: 'What you offer' })).getByRole('button', { name: /Shiatsu/ }))
    fireEvent.change(screen.getByLabelText('Name (Hebrew)'), { target: { value: 'לורנס' } })
    save()
    await waitFor(() => expect(items()).toContain('Hebrew name (done)'))
    expect(items()).toContain('At least one service in "What you offer" (done)')
  })
})
