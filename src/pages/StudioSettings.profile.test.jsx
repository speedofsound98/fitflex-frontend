// Studio settings, profile 2.0 editors: hours, sessions, styles, languages, access, contact.
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import authFetch from '../utils/authFetch'
import StudioSettings from './StudioSettings'

vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))
vi.mock('../components/NavBar', () => ({ default: () => null }))

const STUDIO = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', city: 'Jerusalem', location: 'Efraim 2', about: '',
  phone: '02-555-1234', website: '', instagram: '', services: ['shiatsu'], cover_photo: null, verified: true,
  opening_hours: null, session_minutes: [], service_details: null, languages: null, step_free: null, contact: {},
  contact_settings: null,
}
const respond = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })

function setup({ studio = STUDIO, onPatch = (body) => respond(200, { studio: { ...studio, ...body, contact: {} } }) } = {}) {
  authFetch.mockImplementation((url, init = {}) => (init.method === 'PATCH' ? onPatch(JSON.parse(init.body)) : respond(200, { studio })))
  render(<MemoryRouter><StudioSettings /></MemoryRouter>)
}
const patches = () => authFetch.mock.calls.filter(([, i]) => i?.method === 'PATCH').map(([, i]) => JSON.parse(i.body))
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Profile' }))
const loaded = () => screen.findByDisplayValue('Efraim 2')

beforeEach(() => {
  authFetch.mockReset()
  localStorage.setItem('userId', '2')
  localStorage.setItem('userRole', 'studio')
})

describe('StudioSettings: profile 2.0', () => {
  it('weekly hours: open a day, add a break, copy Sunday, save; the calendar range is then derived', async () => {
    setup()
    await loaded()
    const hours = within(screen.getByRole('group', { name: 'Opening hours' }))
    expect(hours.getAllByText('Closed')).toHaveLength(7)
    fireEvent.click(hours.getByRole('button', { name: 'Open on Sunday' }))
    fireEvent.change(hours.getByLabelText('Sunday closes'), { target: { value: '13:00' } })
    fireEvent.click(hours.getByRole('button', { name: 'Add a second range on Sunday' }))
    fireEvent.click(hours.getByRole('button', { name: 'Copy to Monday–Thursday' }))
    fireEvent.click(hours.getByRole('button', { name: 'Open on Friday' }))
    fireEvent.change(hours.getByLabelText('Friday opens'), { target: { value: '08:00' } })
    fireEvent.change(hours.getByLabelText('Friday closes'), { target: { value: '13:00' } })
    expect(screen.getByText(/Set from your opening hours above/)).toBeTruthy()
    save()
    await waitFor(() => expect(patches()).toHaveLength(1))
    const sent = patches()[0].opening_hours
    expect(sent.sun).toEqual([['09:00', '13:00'], ['16:00', '20:00']])
    expect(sent.thu).toEqual(sent.sun)
    expect(sent.fri).toEqual([['08:00', '13:00']])
    expect(sent.sat).toEqual([])
  })

  it('hours that end before they start are stopped before sending, with the reason', async () => {
    setup()
    await loaded()
    const hours = within(screen.getByRole('group', { name: 'Opening hours' }))
    fireEvent.click(hours.getByRole('button', { name: 'Open on Friday' }))
    fireEvent.change(hours.getByLabelText('Friday closes'), { target: { value: '08:00' } })
    save()
    expect(await screen.findByText('opening_hours.fri: each range must end after it starts')).toBeTruthy()
    expect(patches()).toHaveLength(0)
  })

  it('session lengths: chips, a custom length, choosing the default', async () => {
    setup()
    await loaded()
    const group = within(screen.getByRole('group', { name: 'Session lengths' }))
    fireEvent.click(group.getByRole('button', { name: /^45 min/ }))
    fireEvent.click(group.getByRole('button', { name: /^60 min/ }))
    fireEvent.change(screen.getByLabelText('Custom session length in minutes'), { target: { value: '50' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[0])
    expect(group.getByRole('button', { name: /^50 min/ }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Make 60 min the default' }))
    save()
    await waitFor(() => expect(patches()).toHaveLength(1))
    expect(patches()[0].session_minutes).toEqual([60, 45, 50])
  })

  it('treatment styles for the services offered, languages, bring, access', async () => {
    setup()
    await loaded()
    fireEvent.change(screen.getByLabelText('Shiatsu: style (English)'), { target: { value: 'Zen shiatsu, Namikoshi' } })
    fireEvent.change(screen.getByLabelText('Shiatsu: style (Hebrew)'), { target: { value: 'שיאצו זן' } })
    expect(screen.getByLabelText('Shiatsu: style (Hebrew)').getAttribute('dir')).toBe('rtl')
    for (const code of ['he', 'fr', 'de']) {
      fireEvent.change(screen.getByLabelText('Add a language'), { target: { value: code } })
      fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[1])
    }
    fireEvent.change(screen.getByLabelText('German level'), { target: { value: 'conversational' } })
    fireEvent.click(screen.getByRole('button', { name: 'Remove French' }))
    fireEvent.change(screen.getByLabelText('What to bring and wear (English)'), { target: { value: 'Loose clothes' } })
    fireEvent.change(screen.getByLabelText('Step-free access'), { target: { value: 'true' } })
    fireEvent.change(screen.getByLabelText('Floor'), { target: { value: 'ground' } })
    fireEvent.change(screen.getByLabelText('Floor (Hebrew)'), { target: { value: 'קומת קרקע' } })
    fireEvent.change(screen.getByLabelText('Parking (Hebrew)'), { target: { value: 'חניה ברחוב' } })
    fireEvent.change(screen.getByLabelText('Neighbourhood (Hebrew)'), { target: { value: 'בקעה' } })
    save()
    await waitFor(() => expect(patches()).toHaveLength(1))
    const b = patches()[0]
    expect(b.service_details).toEqual({ shiatsu: { en: 'Zen shiatsu, Namikoshi', he: 'שיאצו זן' } })
    expect(b.languages).toEqual([{ code: 'he', level: 'fluent' }, { code: 'de', level: 'conversational' }])
    expect(b.bring).toBe('Loose clothes')
    expect(b.step_free).toBe(true)
    expect(b.floor).toBe('ground')
    expect(b.floor_he).toBe('קומת קרקע')
    expect(b.parking_he).toBe('חניה ברחוב')
    expect(b.neighbourhood_he).toBe('בקעה')
  })

  it('contact buttons: says they are public; WhatsApp number checked and normalised preview; switches sent', async () => {
    setup()
    await loaded()
    expect(screen.getByText(/shown publicly on your page, to anyone/)).toBeTruthy()
    const wa = screen.getByLabelText('WhatsApp number')
    fireEvent.change(wa, { target: { value: 'call me' } })
    expect(screen.getByText(/Not a phone number we can link to/)).toBeTruthy()
    fireEvent.click(screen.getByRole('switch', { name: 'Show WhatsApp button' }))
    save()
    expect(await screen.findByText(/^WhatsApp number: use an international number/)).toBeTruthy()
    expect(patches()).toHaveLength(0)

    fireEvent.change(wa, { target: { value: '050-123 4567' } })
    expect(screen.getByText('+972501234567')).toBeTruthy()
    fireEvent.click(screen.getByRole('switch', { name: 'Show call button' }))
    fireEvent.change(screen.getByLabelText('Email for clients'), { target: { value: 'hi@laurence.test' } })
    save()
    await waitFor(() => expect(patches()).toHaveLength(1))
    expect(patches()[0].contact).toEqual({ whatsapp: '050-123 4567', show_whatsapp: true, show_phone: true, email: 'hi@laurence.test', show_email: false })
  })

  it('loads the saved settings (including the private contact settings) into the editors', async () => {
    setup({
      studio: {
        ...STUDIO, opening_hours: { sun: [['09:00', '18:00']], mon: [], tue: [], wed: [], thu: [], fri: [], sat: [] },
        session_minutes: [45], languages: [{ code: 'fr', level: 'fluent' }], step_free: false,
        contact: { whatsapp: '+972501234567' }, contact_settings: { whatsapp: '+972501234567', show_whatsapp: true, email: 'x@y.co', show_email: false },
      },
    })
    await loaded()
    expect(screen.getByLabelText('Sunday opens').value).toBe('09:00')
    expect(within(screen.getByRole('group', { name: 'Session lengths' })).getByRole('button', { name: /^45 min/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByLabelText('French level').value).toBe('fluent')
    expect(screen.getByLabelText('Step-free access').value).toBe('false')
    expect(screen.getByLabelText('WhatsApp number').value).toBe('+972501234567')
    expect(screen.getByRole('switch', { name: 'Show WhatsApp button' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByLabelText('Email for clients').value).toBe('x@y.co')
    const checklist = within(screen.getByRole('region', { name: 'Search visibility checklist' }))
    expect(checklist.getByText(/Opening hours for each day/).textContent).toContain('(done)')
    expect(checklist.getByText(/A contact button/).textContent).toContain('(done)')
    expect(checklist.getByText(/Accessibility/).textContent).toContain('(done)')
  })

  it('a server 400 about the new fields is shown as is', async () => {
    setup({ onPatch: () => respond(400, { error: 'languages: each needs a code from the list' }) })
    await loaded()
    save()
    expect(await screen.findByText('languages: each needs a code from the list')).toBeTruthy()
  })
})
