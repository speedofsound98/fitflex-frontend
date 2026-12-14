// Studio profile 2.0 helpers shared by the page and the crawler HTML.
import { describe, it, expect } from 'vitest'
import {
  DAYS, LANGUAGE_CODES, LANGUAGES, hoursRows, isOpenNow, jerusalemNow, openingHoursSpec, sessionsText, serviceDetail,
  languagesText, accessLines, directionsAddress, directionsLinks, normalisePhone, whatsappUrl, mailtoUrl,
  contactButtons, validateProfileExtras, floorText, profileExtrasBody, profileExtrasForm, hasHours,
} from './studioProfile'
import { hoursText, localized, HE_FIELDS } from './studioPage'

const HOURS = {
  sun: [['09:00', '13:00'], ['15:00', '19:30']], mon: [['09:00', '19:00']], tue: [['09:00', '19:00']],
  wed: [], thu: [['09:00', '19:00']], fri: [['08:00', '13:00']], sat: [],
}
const LAURENCE = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', services: ['shiatsu', 'reflexology'],
  location: 'Efraim 2', location_he: 'אפרים 2', neighbourhood: 'Baka', neighbourhood_he: 'בקעה',
  city: 'Jerusalem', city_he: 'ירושלים', opening_hours: HOURS, opening_hour: 8, closing_hour: 20,
  session_minutes: [60, 45],
  service_details: { shiatsu: { en: 'Zen shiatsu, Namikoshi', he: 'שיאצו זן' }, reflexology: { en: 'Foot reflexology' } },
  languages: [{ code: 'he', level: 'fluent' }, { code: 'fr', level: 'fluent' }, { code: 'en', level: 'fluent' }, { code: 'de', level: 'conversational' }],
  bring: 'Loose clothes', bring_he: null, step_free: true, floor: 'ground', parking: 'Free street parking', parking_he: 'חניה חופשית',
  access_notes: 'One small step at the gate', contact: { whatsapp: '+972501234567', phone: '02-555-1234', email: 'hi@laurence.test' },
}

describe('opening hours', () => {
  it('a row per day from Sunday, ranges joined, empty days closed, in the page language', () => {
    const en = hoursRows(LAURENCE, 'en')
    expect(en.map((r) => r.day)).toEqual(DAYS)
    expect(en[0]).toEqual({ day: 'sun', label: 'Sunday', closed: false, text: '09:00–13:00, 15:00–19:30' })
    expect(en[3]).toMatchObject({ label: 'Wednesday', closed: true, text: 'Closed' })
    const he = hoursRows(LAURENCE, 'he')
    expect(he[0].label).toBe('ראשון')
    expect(he[6]).toMatchObject({ label: 'שבת', text: 'סגור' })
    expect(hoursRows({ opening_hours: null }, 'en')).toEqual([])
    expect(hoursRows({ opening_hours: { sun: [] } }, 'en')).toEqual([])
  })

  it('"open now" uses Jerusalem time whatever the visitor\'s time zone', () => {
    // Sunday 13 Dec 2026, 07:30 UTC = 09:30 in Jerusalem (UTC+2 in winter)
    expect(jerusalemNow(new Date('2026-12-13T07:30:00Z'))).toEqual({ day: 'sun', minutes: 9 * 60 + 30 })
    expect(isOpenNow(HOURS, new Date('2026-12-13T07:30:00Z'))).toBe(true)
    expect(isOpenNow(HOURS, new Date('2026-12-13T11:30:00Z'))).toBe(false) // 13:30, the break
    expect(isOpenNow(HOURS, new Date('2026-12-13T11:00:00Z'))).toBe(false) // 13:00 closing time itself
    expect(isOpenNow(HOURS, new Date('2026-12-13T06:59:00Z'))).toBe(false) // 08:59
    // Friday 22:30 UTC is already Saturday 00:30 in Jerusalem: closed
    expect(isOpenNow(HOURS, new Date('2026-12-18T22:30:00Z'))).toBe(false)
    // Summer time (UTC+3): 06:00 UTC on a Sunday is 09:00
    expect(isOpenNow(HOURS, new Date('2026-07-05T06:00:00Z'))).toBe(true)
    expect(isOpenNow(null)).toBe(null)
  })

  it('schema.org spec groups days with the same hours', () => {
    expect(openingHoursSpec(HOURS)).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '09:00', closes: '13:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '15:00', closes: '19:30' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Thursday'], opens: '09:00', closes: '19:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Friday'], opens: '08:00', closes: '13:00' },
    ])
    expect(openingHoursSpec({ mon: [['18:00', '24:00']] })[0].closes).toBe('23:59')
  })

  it('the old single "9:00–18:00" line gives way to the weekly table', () => {
    expect(hoursText(LAURENCE)).toBe('')
    expect(hoursText({ ...LAURENCE, opening_hours: null })).toBe('8:00–20:00')
  })
})

describe('sessions, styles, languages, bring, access', () => {
  it('sessions shortest first', () => {
    expect(sessionsText(LAURENCE, 'en')).toBe('45 / 60 min')
    expect(sessionsText(LAURENCE, 'he')).toBe('45 / 60 דק׳')
    expect(sessionsText({ session_minutes: [] }, 'en')).toBe('')
  })
  it('treatment styles fall back to English', () => {
    expect(serviceDetail(LAURENCE, 'shiatsu', 'he')).toBe('שיאצו זן')
    expect(serviceDetail(LAURENCE, 'reflexology', 'he')).toBe('Foot reflexology')
    expect(serviceDetail(LAURENCE, 'yoga', 'en')).toBe('')
  })
  it('languages: fluent first, then conversational, in the page language', () => {
    expect(languagesText(LAURENCE, 'en')).toBe('Hebrew, French, English · German (conversational)')
    expect(languagesText(LAURENCE, 'he')).toBe('עברית, צרפתית, אנגלית · גרמנית (ברמת שיחה)')
    expect(languagesText({ languages: [{ code: 'xx', level: 'fluent' }] }, 'en')).toBe('')
  })
  it('every language has a name in both languages, and the list is the backend\'s', () => {
    expect(LANGUAGE_CODES).toEqual(['he', 'en', 'ar', 'ru', 'fr', 'es', 'de', 'am', 'it', 'pt', 'uk', 'yi', 'ro', 'hu', 'pl', 'nl', 'fa', 'ti'])
    expect(Object.keys(LANGUAGES.he)).toEqual(LANGUAGE_CODES)
  })
  it('accessibility lines', () => {
    expect(accessLines(LAURENCE, 'en')).toEqual(['Step-free access', 'Floor: ground', 'Parking: Free street parking', 'One small step at the gate'])
    expect(accessLines(LAURENCE, 'he')).toEqual(['גישה ללא מדרגות', 'קומת קרקע', 'חניה: חניה חופשית', 'One small step at the gate'])
    expect(accessLines({ step_free: false }, 'en')).toEqual(['Not step-free (there are steps)'])
    expect(accessLines({}, 'en')).toEqual([])
  })
  it.each([
    [{ floor: 'ground' }, 'en', 'Floor: ground'],
    [{ floor: 'ground' }, 'he', 'קומת קרקע'],
    [{ floor: 'Ground floor' }, 'he', 'קומת קרקע'],
    [{ floor: 'Ground floor' }, 'en', 'Ground floor'],
    [{ floor: 'ground', floor_he: 'קומת קרקע' }, 'he', 'קומת קרקע'],
    [{ floor: '1 (elevator)', floor_he: '1 (יש מעלית)' }, 'he', 'קומה: 1 (יש מעלית)'],
    [{ floor: '1 (elevator)' }, 'he', 'קומה: 1 (elevator)'],
    [{ floor_he: 'קומה שנייה' }, 'en', ''],
  ])('floor %o (%s) → %j', (s, lang, out) => expect(floorText(s, lang)).toBe(out))

  it('the Hebrew neighbourhood is used on the Hebrew page', () => {
    expect(localized(LAURENCE, 'he').neighbourhood).toBe('בקעה')
    expect(localized(LAURENCE, 'en').neighbourhood).toBe('Baka')
    expect(HE_FIELDS.find((f) => f.key === 'neighbourhood_he').max).toBe(60)
  })
})

describe('directions', () => {
  it('street and city, URL-encoded (commas, Hebrew)', () => {
    expect(directionsAddress(LAURENCE, 'en')).toBe('Efraim 2, Jerusalem')
    const en = directionsLinks(LAURENCE, 'en')
    expect(en.google).toBe('https://www.google.com/maps/dir/?api=1&destination=Efraim%202%2C%20Jerusalem')
    expect(en.waze).toBe('https://waze.com/ul?q=Efraim%202%2C%20Jerusalem&navigate=yes')
    const he = directionsLinks(LAURENCE, 'he')
    expect(he.google).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('אפרים 2, ירושלים')}`)
    expect(decodeURIComponent(new URL(he.waze).searchParams.get('q'))).toBe('אפרים 2, ירושלים')
    expect(new URL(he.google).searchParams.get('destination')).toBe('אפרים 2, ירושלים')
  })
  it('hostile address text stays inside the parameter', () => {
    const l = directionsLinks({ location: 'X&navigate=no#"><script>', city: 'A?b=c' }, 'en')
    const u = new URL(l.waze)
    expect(u.searchParams.get('navigate')).toBe('yes')
    expect(u.searchParams.get('q')).toBe('X&navigate=no#"><script>, A?b=c')
    expect(l.google).not.toMatch(/[<>"#]/)
  })
  it('no street address → no buttons (a city is not a destination)', () => {
    expect(directionsLinks({ city: 'Jerusalem' }, 'en')).toBe(null)
  })
})

describe('contact buttons', () => {
  it.each([
    ['050-123 4567', '+972501234567'], ['0501234567', '+972501234567'], ['+972 (50) 123-4567', '+972501234567'],
    ['+972 050 123 4567', '+972501234567'], ['00972501234567', '+972501234567'], ['972501234567', '+972501234567'],
    ['+33 6 12 34 56 78', '+33612345678'], ['', ''],
  ])('WhatsApp number %j → %j', (input, out) => expect(normalisePhone(input)).toBe(out))
  it.each(['12345', 'call me', '+0123', '050-12'])('refuses %j', (bad) => expect(normalisePhone(bad)).toBe(null))

  it('wa.me link with a message in the page language naming the first service', () => {
    const en = new URL(whatsappUrl(LAURENCE, 'en'))
    expect(en.origin + en.pathname).toBe('https://wa.me/972501234567')
    expect(en.searchParams.get('text')).toBe('Hi, I found you on FitFlex and would like to book a shiatsu session')
    const he = new URL(whatsappUrl(LAURENCE, 'he'))
    expect(he.searchParams.get('text')).toBe('שלום, מצאתי אותך ב-FitFlex ואשמח לקבוע תור לשיאצו')
    expect(new URL(whatsappUrl({ ...LAURENCE, services: [] }, 'en')).searchParams.get('text')).toMatch(/book a session$/)
    expect(new URL(whatsappUrl({ ...LAURENCE, services: ['hiit'] }, 'en')).searchParams.get('text')).toMatch(/book a HIIT session$/)
    expect(whatsappUrl({ contact: { whatsapp: 'junk' } }, 'en')).toBe('')
  })
  it('mailto with a subject; only what the studio switched on (the API sends nothing else)', () => {
    expect(mailtoUrl(LAURENCE, 'en')).toBe('mailto:hi@laurence.test?subject=Booking%20enquiry%20via%20FitFlex')
    expect(mailtoUrl(LAURENCE, 'he')).toBe(`mailto:hi@laurence.test?subject=${encodeURIComponent('פנייה דרך FitFlex')}`)
    expect(mailtoUrl({ contact: { email: 'x@y' } }, 'en')).toBe('')
    expect(contactButtons(LAURENCE, 'en').map((b) => [b.kind, b.label])).toEqual([['whatsapp', 'WhatsApp'], ['call', 'Call'], ['email', 'Email']])
    expect(contactButtons(LAURENCE, 'en')[1].href).toBe('tel:025551234')
    expect(contactButtons({ contact: {} }, 'en')).toEqual([])
    expect(contactButtons({}, 'he')).toEqual([])
  })
})

describe('settings form', () => {
  const form = () => profileExtrasForm({ ...LAURENCE, contact_settings: { whatsapp: '+972501234567', show_whatsapp: true, email: 'hi@laurence.test', show_email: false } })

  it('round trip: what the form starts with is what it sends back', () => {
    const body = profileExtrasBody({ ...form(), services: LAURENCE.services })
    expect(body.opening_hours).toEqual(HOURS)
    expect(body.session_minutes).toEqual([60, 45])
    expect(body.service_details).toEqual({ shiatsu: { en: 'Zen shiatsu, Namikoshi', he: 'שיאצו זן' }, reflexology: { en: 'Foot reflexology', he: '' } })
    expect(body.languages).toHaveLength(4)
    expect(body.contact).toEqual({ whatsapp: '+972501234567', show_whatsapp: true, show_phone: false, email: 'hi@laurence.test', show_email: false })
    expect(body.step_free).toBe(true)
    expect(body.neighbourhood_he).toBe('בקעה')
  })
  it('no hours → null; styles for services no longer offered are dropped', () => {
    const f = profileExtrasForm(null)
    expect(hasHours(f.opening_hours)).toBe(false)
    expect(profileExtrasBody({ ...f, services: [] }).opening_hours).toBe(null)
    expect(profileExtrasBody({ ...form(), services: ['shiatsu'] }).service_details).toEqual({ shiatsu: { en: 'Zen shiatsu, Namikoshi', he: 'שיאצו זן' } })
    expect(f.step_free).toBe(null)
    expect(f.contact).toEqual({ whatsapp: '', show_whatsapp: false, show_phone: false, email: '', show_email: false })
  })
  it.each([
    [{ opening_hours: { fri: [['13:00', '08:00']] } }, 'opening_hours.fri: each range must end after it starts'],
    [{ opening_hours: { sun: [['09:00', '12:00'], ['11:00', '14:00']] } }, 'opening_hours.sun: the two ranges overlap'],
    [{ opening_hours: { mon: [['09:00', '']] } }, 'Opening hours (Monday): fill in both times'],
    [{ session_minutes: [10] }, 'Session lengths: up to 6 whole numbers of minutes between 15 and 240'],
    [{ contact: { whatsapp: 'call me' } }, /^WhatsApp number/],
    [{ contact: { show_whatsapp: true } }, 'Add a WhatsApp number to show the WhatsApp button'],
    [{ contact: { email: 'nope', show_email: true } }, 'Contact email is not a valid address'],
    [{ bring: 'x'.repeat(301) }, 'bring is too long (max 300 characters)'],
    [{ service_details: { shiatsu: { he: 'x'.repeat(121) } } }, /too long \(max 120/],
  ])('validation %#', (extra, msg) => {
    const problem = validateProfileExtras({ ...profileExtrasForm(null), ...extra })
    if (msg instanceof RegExp) expect(problem).toMatch(msg)
    else expect(problem).toBe(msg)
  })
  it('a filled-in valid form passes', () => expect(validateProfileExtras(form())).toBe(''))
})

describe('contact email', () => {
  it('cannot carry extra mailto parameters', async () => {
    const { validEmail, mailtoUrl } = await import('./studioProfile.js')
    for (const e of ['me@x.com?cc=other.com', 'me@x.com&bcc=a.com', 'me@x.com#x.com']) {
      expect(validEmail(e)).toBe(false)
      expect(mailtoUrl({ contact: { email: e } }, 'en')).toBe('')
    }
    expect(validEmail('laurence.b+fitflex@example.co.il')).toBe(true)
  })
})

describe('map location and programs', () => {
  it('reads coordinates typed or pasted from Google Maps', async () => {
    const { parseGeo } = await import('./studioProfile.js')
    expect(parseGeo('31.760706, 35.2197243')).toEqual({ lat: 31.760706, lng: 35.2197243 })
    expect(parseGeo('https://www.google.com/maps/place/x/@31.7607,35.2197,17z')).toEqual({ lat: 31.7607, lng: 35.2197 })
    expect(parseGeo('https://maps.google.com/?q=31.7607,35.2197')).toEqual({ lat: 31.7607, lng: 35.2197 })
    expect(parseGeo('')).toBe(null)
    expect(parseGeo('near the park')).toBe(undefined)
    expect(parseGeo('95, 35')).toBe(undefined)
  })
  it('directions go to the exact spot when set, else to street and city (no neighbourhood)', async () => {
    const { directionsLinks } = await import('./studioProfile.js')
    const s = { location: 'Efraim 2', location_he: 'אפרים 2', neighbourhood: 'Baka', city: 'Jerusalem', city_he: 'ירושלים' }
    const byAddr = directionsLinks(s, 'he')
    expect(decodeURIComponent(byAddr.google)).toContain('destination=אפרים 2, ירושלים')
    expect(decodeURIComponent(byAddr.google)).not.toContain('בקעה')
    const exact = directionsLinks({ ...s, geo_lat: 31.760706, geo_lng: 35.219724 }, 'he')
    expect(exact.google).toBe('https://www.google.com/maps/dir/?api=1&destination=31.760706,35.219724')
    expect(exact.waze).toBe('https://waze.com/ul?ll=31.760706,35.219724&navigate=yes')
  })
  it('programs show in the page language', async () => {
    const { programsText } = await import('./studioProfile.js')
    const s = { programs: 'Shikum.Me, Amit program', programs_he: 'Shikum.Me, תוכנית עמית' }
    expect(programsText(s, 'he')).toBe('Shikum.Me, תוכנית עמית')
    expect(programsText(s, 'en')).toBe('Shikum.Me, Amit program')
  })
})

describe('programs heading', () => {
  it('follows the Hebrew gender', async () => {
    const { programsLabel } = await import('./studioProfile.js')
    expect(programsLabel({ gender_he: 'f' }, 'he')).toBe('גם מקבלת דרך')
    expect(programsLabel({ gender_he: 'm' }, 'he')).toBe('גם מקבל דרך')
    expect(programsLabel({}, 'he')).toBe('גם מקבלים דרך')
    expect(programsLabel({ gender_he: 'f' }, 'en')).toBe('Also available through')
  })
})
