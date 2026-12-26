// StudioProfile: addresses, language and which id it uses.
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import i18n from '../i18n'
import StudioProfile from './StudioProfile'

// The real navbar pulls in notifications etc.; this one only has the language switch.
vi.mock('../components/NavBar', async () => {
  const { useTranslation } = await import('react-i18next')
  return {
    default: function FakeNav() {
      const { i18n: inst } = useTranslation()
      const next = inst.language === 'he' ? 'en' : 'he'
      return <button onClick={() => inst.changeLanguage(next)}>switch-language</button>
    },
  }
})

const LAURENCE = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן',
  city: 'Jerusalem', city_he: 'ירושלים', location: 'Efraim 2', location_he: 'אפרים 2',
  about: 'Traditional shiatsu.', about_he: null, tagline: null, tagline_he: 'מגע שמרפא',
  services: ['shiatsu', 'reflexology'], opening_hour: 9, closing_hour: 18,
  accepts_enquiries: false, offers_appointments: false,
}

let fetchMock
function mockApi(studios = { 'laurence-berman': LAURENCE, 2: LAURENCE, 'old-name': LAURENCE }) {
  fetchMock = vi.fn(async (url) => {
    const m = /\/studio-pages\/([^/?]+)$/.exec(url)
    if (m) {
      const s = studios[decodeURIComponent(m[1])]
      return { ok: !!s, status: s ? 200 : 404, json: async () => (s ? { studio: s } : { error: 'Studio not found' }) }
    }
    if (/\/studios\/\d+\/classes$/.test(url)) return { ok: true, status: 200, json: async () => ({ classes: [] }) }
    return { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
}

function Where() {
  const loc = useLocation()
  return <output data-testid="where">{loc.pathname + loc.search}</output>
}

function visit(path) {
  return render(
    <React.StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/studios/:key" element={<><StudioProfile /><Where /></>} />
          <Route path="/he/studios/:key" element={<><StudioProfile /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </React.StrictMode>
  )
}
const where = () => screen.getByTestId('where').textContent
const fetched = (re) => fetchMock.mock.calls.map((c) => c[0]).filter((u) => re.test(u))

beforeEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('en')
  mockApi()
})
afterEach(() => { vi.unstubAllGlobals() })

describe('StudioProfile addresses', () => {
  it('a canonical address loads the studio from /studio-pages and its classes by studio.id', async () => {
    visit('/studios/laurence-berman')
    expect(await screen.findByRole('heading', { level: 1, name: 'Laurence Berman' })).toBeInTheDocument()
    expect(where()).toBe('/studios/laurence-berman')
    expect(fetched(/\/studio-pages\/laurence-berman$/).length).toBeGreaterThan(0)
    await waitFor(() => expect(fetched(/\/studios\/2\/classes$/).length).toBeGreaterThan(0))
    expect(fetched(/\/studios\/laurence-berman/)).toHaveLength(0)
    expect(document.title).toBe('Laurence Berman – Shiatsu, Reflexology in Jerusalem | FitFlex')
  })

  it.each([
    ['/studios/2', '/studios/laurence-berman'],
    ['/studios/old-name', '/studios/laurence-berman'],
    ['/he/studios/2', '/he/studios/laurence-berman'],
  ])('%s is replaced by %s', async (from, to) => {
    visit(from)
    await waitFor(() => expect(where()).toBe(to))
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    // classes are fetched by id, never by the old key
    await waitFor(() => expect(fetched(/\/studios\/2\/classes$/).length).toBeGreaterThan(0))
    expect(fetched(/\/studios\/old-name/)).toHaveLength(0)
  })

  it('an unknown studio shows not found', async () => {
    visit('/studios/nobody')
    expect(await screen.findByText('Studio not found.')).toBeInTheDocument()
    expect(fetched(/classes/)).toHaveLength(0)
  })

  it('shows services as translated chips, address and hours', async () => {
    visit('/studios/laurence-berman')
    const list = await screen.findByRole('list', { name: 'Services' })
    expect([...list.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Shiatsu', 'Reflexology'])
    expect(screen.getByText('Efraim 2')).toBeInTheDocument()
    expect(screen.getByText('Jerusalem')).toBeInTheDocument()
    expect(screen.getByText('9:00–18:00')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'לדף בעברית' })).toHaveAttribute('href', '/he/studios/laurence-berman')
  })
})

describe('StudioProfile language', () => {
  it('/he/... switches the app to Hebrew and shows the Hebrew fields (English where empty)', async () => {
    visit('/he/studios/laurence-berman')
    expect(await screen.findByRole('heading', { level: 1, name: 'לורנס ברמן' })).toBeInTheDocument()
    await waitFor(() => expect(i18n.language).toBe('he'))
    expect(where()).toBe('/he/studios/laurence-berman')
    const list = screen.getByRole('list', { name: 'שירותים' })
    expect([...list.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['שיאצו', 'רפלקסולוגיה'])
    expect(screen.getByText('ירושלים')).toBeInTheDocument()
    expect(screen.getByText('אפרים 2')).toBeInTheDocument()
    expect(screen.getByText('Traditional shiatsu.')).toBeInTheDocument() // no about_he
    expect(screen.getByText('“מגע שמרפא”')).toBeInTheDocument()
    expect(document.title).toBe('לורנס ברמן – שיאצו, רפלקסולוגיה בירושלים | FitFlex')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('a visitor whose app is in Hebrew who opens the English address goes to the Hebrew one', async () => {
    await i18n.changeLanguage('he')
    visit('/studios/laurence-berman')
    await waitFor(() => expect(where()).toBe('/he/studios/laurence-berman'))
    expect(await screen.findByRole('heading', { level: 1, name: 'לורנס ברמן' })).toBeInTheDocument()
    expect(i18n.language).toBe('he')
  })

  it('Hebrew app + old id on the English address → one trip to the Hebrew canonical address', async () => {
    await i18n.changeLanguage('he')
    visit('/studios/2')
    await waitFor(() => expect(where()).toBe('/he/studios/laurence-berman'))
  })

  it('switching language in the navbar moves to the other language\'s address, and back', async () => {
    visit('/studios/laurence-berman')
    await screen.findByRole('heading', { level: 1, name: 'Laurence Berman' })
    await act(async () => { screen.getByText('switch-language').click() })
    await waitFor(() => expect(where()).toBe('/he/studios/laurence-berman'))
    expect(await screen.findByRole('heading', { level: 1, name: 'לורנס ברמן' })).toBeInTheDocument()
    await act(async () => { screen.getByText('switch-language').click() })
    await waitFor(() => expect(where()).toBe('/studios/laurence-berman'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Laurence Berman' })).toBeInTheDocument()
    // the studio was not fetched again for a language switch
    expect(fetched(/\/studio-pages\//).length).toBeLessThanOrEqual(2) // StrictMode runs the first effect twice
  })

  it('an English app on the English address stays put', async () => {
    visit('/studios/laurence-berman')
    await screen.findByRole('heading', { level: 1, name: 'Laurence Berman' })
    expect(where()).toBe('/studios/laurence-berman')
    expect(i18n.language).toBe('en')
  })
})

describe('StudioProfile look', () => {
  const CALM = { ...LAURENCE, page_theme: 'calm', verified: true, gender_he: 'f', offers_appointments: true }

  it('a classic page: poster title, kind-coloured band, Tag stickers for verified and appointments', async () => {
    mockApi({ 'test-studio': { ...LAURENCE, slug: 'test-studio', name: 'Test Studio', verified: true, offers_appointments: true } })
    visit('/studios/test-studio')
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Test Studio' })
    expect(h1).toHaveClass('page-title')
    expect(h1).toHaveAttribute('data-title-style', 'poster')
    expect(screen.getByText('Verified')).toBeInTheDocument()
    expect(screen.getByText('Appointments')).toBeInTheDocument()
    // no cover colour chosen ('blue' is the default): the band takes the shiatsu kind's colour
    const band = screen.getByTestId('studio-band')
    expect(band.style.background).toBe('rgb(239, 225, 198)')
    expect(band.textContent).toContain('Shiatsu & bodywork')
    // the main action is the pill Button
    expect(screen.getByRole('link', { name: 'Log in to book' })).toHaveClass('btn-pop')
  })

  it('a chosen cover colour beats the kind colour', async () => {
    mockApi({ 'test-studio': { ...LAURENCE, slug: 'test-studio', name: 'Test Studio', cover_color: 'teal' } })
    visit('/studios/test-studio')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByTestId('studio-band').style.background).toBe('rgb(205, 230, 228)')
  })

  it('the calm theme keeps its own serif title (not the poster font) and its ornaments', async () => {
    mockApi({ 'laurence-berman': CALM })
    const { container } = visit('/studios/laurence-berman')
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Laurence Berman' })
    expect(h1).not.toHaveClass('page-title')
    expect(h1).toHaveClass('studio-title-calm', 'font-display')
    expect(container.querySelector('.theme-calm')).not.toBeNull()
    expect(screen.queryByTestId('studio-band')).toBeNull()
    expect(screen.getByText('Verified')).toBeInTheDocument()
    expect(screen.getByText('Shiatsu · Jerusalem')).toHaveClass('eyebrow')
    // no prices are shown: there are no classes, and the slots need a login
    expect(screen.queryByText(/\bcr\b/)).toBeNull()
    expect(screen.getByText('Log in to view and book appointment slots')).toBeInTheDocument()
  })

  it('Hebrew calm page: Hebrew verified label (feminine) and the theme title', async () => {
    mockApi({ 'laurence-berman': CALM })
    visit('/he/studios/laurence-berman')
    const h1 = await screen.findByRole('heading', { level: 1, name: 'לורנס ברמן' })
    expect(h1).toHaveClass('studio-title-calm')
    expect(screen.getByText(i18n.t('studios.verified', { context: 'female' }))).toBeInTheDocument()
  })
})
