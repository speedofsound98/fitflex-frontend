// The practical part of the studio page, in both languages, and on the real page.
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, within, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import i18n from '../i18n'
import StudioDetails from './StudioDetails'
import StudioProfile from '../pages/StudioProfile'

vi.mock('./NavBar', () => ({ default: () => null }))

const LAURENCE = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן', services: ['shiatsu'],
  location: 'Efraim 2', location_he: 'אפרים 2', neighbourhood: 'Baka', neighbourhood_he: 'בקעה', city: 'Jerusalem', city_he: 'ירושלים',
  opening_hours: { sun: [['09:00', '13:00'], ['15:00', '19:30']], mon: [['09:00', '19:00']], tue: [], wed: [], thu: [], fri: [['08:00', '13:00']], sat: [] },
  opening_hour: 8, closing_hour: 20, session_minutes: [60, 45],
  service_details: { shiatsu: { en: 'Zen shiatsu, Namikoshi', he: 'שיאצו זן' } },
  languages: [{ code: 'he', level: 'fluent' }, { code: 'fr', level: 'fluent' }, { code: 'de', level: 'conversational' }],
  bring: 'Loose clothes', step_free: true, floor: 'ground', parking: 'Free street parking',
  contact: { whatsapp: '+972501234567', phone: '02-555-1234' },
  accepts_enquiries: false, offers_appointments: false,
}

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('StudioDetails', () => {
  it('English: contact buttons, hours with today marked and open now, sessions, languages, bring, access, directions', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-13T08:00:00Z')) // Sunday 10:00 in Jerusalem
    render(<StudioDetails studio={LAURENCE} lang="en" />)
    const wa = screen.getByRole('link', { name: 'WhatsApp' })
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/972501234567\?text=Hi%2C%20I%20found%20you%20on%20FitFlex/)
    expect(wa.getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Call' }).getAttribute('href')).toBe('tel:025551234')
    expect(screen.queryByRole('link', { name: 'Email' })).toBeNull()
    expect(screen.getByTestId('open-now').textContent).toBe('Open now')
    const rows = screen.getAllByRole('row')
    expect(rows.map((r) => r.textContent)).toEqual(['Sunday09:00–13:00, 15:00–19:30', 'Monday09:00–19:00', 'TuesdayClosed',
      'WednesdayClosed', 'ThursdayClosed', 'Friday08:00–13:00', 'SaturdayClosed'])
    expect(rows[0].className).toContain('font-semibold')
    expect(screen.getByText('45 / 60 min')).toBeTruthy()
    expect(screen.getByText('Hebrew, French · German (conversational)')).toBeTruthy()
    expect(screen.getByText('Loose clothes')).toBeTruthy()
    expect(screen.getByText('Step-free access')).toBeTruthy()
    const dir = within(screen.getByRole('group', { name: 'Get directions' }))
    expect(dir.getByRole('link', { name: 'Google Maps' }).getAttribute('href'))
      .toBe('https://www.google.com/maps/dir/?api=1&destination=Efraim%202%2C%20Baka%2C%20Jerusalem')
    expect(dir.getByRole('link', { name: 'Waze' }).getAttribute('href')).toBe('https://waze.com/ul?q=Efraim%202%2C%20Baka%2C%20Jerusalem&navigate=yes')
  })

  it('Hebrew: Hebrew labels, closed now on Saturday', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T09:00:00Z')) // Saturday
    render(<StudioDetails studio={LAURENCE} lang="he" />)
    expect(screen.getByTestId('open-now').textContent).toBe('סגור עכשיו')
    expect(screen.getByRole('link', { name: 'וואטסאפ' }).getAttribute('href')).toContain(encodeURIComponent('ואשמח לקבוע תור לשיאצו'))
    expect(screen.getByText('שעות פעילות')).toBeTruthy()
    expect(screen.getByText('ראשון')).toBeTruthy()
    expect(screen.getByText('עברית, צרפתית · גרמנית (ברמת שיחה)')).toBeTruthy()
    const google = within(screen.getByRole('group', { name: 'איך מגיעים' })).getByRole('link', { name: 'Google Maps' })
    expect(new URL(google.href).searchParams.get('destination')).toBe('אפרים 2, בקעה, ירושלים')
  })

  it('a studio that set none of it: nothing at all', () => {
    const { container } = render(<StudioDetails studio={{ id: 3, name: 'Plain', contact: {} }} lang="en" />)
    expect(container.innerHTML).toBe('')
  })
})

describe('on the studio page', () => {
  function visit(path, studio = LAURENCE) {
    i18n.changeLanguage('en')
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (/\/studio-pages\//.test(url)) return { ok: true, status: 200, json: async () => ({ studio }) }
      return { ok: true, status: 200, json: async () => ({ classes: [] }) }
    }))
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/studios/:key" element={<StudioProfile />} />
          <Route path="/he/studios/:key" element={<StudioProfile />} />
        </Routes>
      </MemoryRouter>
    )
  }

  it('treatment styles under the service chips, and the details section', async () => {
    visit('/studios/laurence-berman')
    const chips = await screen.findByRole('list', { name: 'Services' })
    expect(within(chips).getByRole('listitem').textContent).toBe('ShiatsuZen shiatsu, Namikoshi')
    expect(screen.getByTestId('studio-details')).toBeTruthy()
    expect(screen.queryByText(/Hours.*8:00–20:00/)).toBeNull() // the weekly table replaces the old line
  })

  it('a studio with none of the new fields looks as before', async () => {
    visit('/studios/plain', { id: 3, slug: 'plain', name: 'Plain', services: [], opening_hour: 9, closing_hour: 18, contact: {} })
    await screen.findByRole('heading', { level: 1, name: 'Plain' })
    expect(screen.queryByTestId('studio-details')).toBeNull()
    expect(screen.getByText('9:00–18:00')).toBeTruthy()
  })
})
