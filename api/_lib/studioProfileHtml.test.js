// @vitest-environment node
// Studio profile 2.0 in the crawler HTML: hours, sessions, styles, languages, access,
// directions and contact, in both languages, in the JSON-LD and as text, escaped.
import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { renderStudioPage, buildJsonLd } from './studioHtml.js'

const INDEX = '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>FitFlex</title>' +
  '<script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>'

const LAURENCE = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן', city: 'Jerusalem', city_he: 'ירושלים',
  neighbourhood: 'Baka', neighbourhood_he: 'בקעה', location: 'Efraim 2', location_he: 'אפרים 2',
  about: 'Shiatsu.', services: ['shiatsu', 'reflexology'], phone: '02-555-1234', opening_hour: 8, closing_hour: 20,
  opening_hours: { sun: [['09:00', '13:00'], ['15:00', '19:30']], mon: [['09:00', '19:00']], tue: [], wed: [], thu: [['09:00', '19:00']], fri: [['08:00', '13:00']], sat: [] },
  session_minutes: [60, 45],
  service_details: { shiatsu: { en: 'Zen shiatsu, Namikoshi', he: 'שיאצו זן, נמיקושי' } },
  languages: [{ code: 'he', level: 'fluent' }, { code: 'fr', level: 'fluent' }, { code: 'de', level: 'conversational' }],
  bring: 'Loose, comfortable clothes', bring_he: 'בגדים נוחים', step_free: true, floor: 'ground',
  parking: 'Free street parking', parking_he: 'חניה חופשית ברחוב', access_notes: null, access_notes_he: null,
  contact: { whatsapp: '+972501234567', phone: '02-555-1234' },
}

const parse = (html) => new JSDOM(html).window.document
const ld = (doc) => JSON.parse([...doc.querySelectorAll('script[type="application/ld+json"]')].at(-1).textContent)

describe('JSON-LD', () => {
  it('English: hours by day, offers with styles and no prices, languages, amenities, public contact', () => {
    const d = buildJsonLd(LAURENCE, 'en')
    expect(d.openingHoursSpecification).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '09:00', closes: '13:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '15:00', closes: '19:30' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Thursday'], opens: '09:00', closes: '19:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Friday'], opens: '08:00', closes: '13:00' },
    ])
    expect(d.hasOfferCatalog).toEqual({
      '@type': 'OfferCatalog', name: 'Services', itemListElement: [
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Shiatsu', description: 'Zen shiatsu, Namikoshi' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Reflexology' } },
      ],
    })
    expect(JSON.stringify(d)).not.toMatch(/price/i)
    expect(d.contactPoint).toEqual({
      '@type': 'ContactPoint', contactType: 'customer service', telephone: '+972501234567',
      availableLanguage: [
        { '@type': 'Language', name: 'Hebrew', alternateName: 'he' },
        { '@type': 'Language', name: 'French', alternateName: 'fr' },
        { '@type': 'Language', name: 'German', alternateName: 'de' },
      ],
    })
    expect(d.amenityFeature).toEqual([
      { '@type': 'LocationFeatureSpecification', name: 'Wheelchair accessible', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Parking', value: 'Free street parking' },
    ])
  })

  it('Hebrew: Hebrew names and texts', () => {
    const d = buildJsonLd(LAURENCE, 'he')
    expect(d.hasOfferCatalog.name).toBe('שירותים')
    expect(d.hasOfferCatalog.itemListElement[0].itemOffered).toEqual({ '@type': 'Service', name: 'שיאצו', description: 'שיאצו זן, נמיקושי' })
    expect(d.amenityFeature).toEqual([
      { '@type': 'LocationFeatureSpecification', name: 'נגיש לכיסאות גלגלים', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'חניה', value: 'חניה חופשית ברחוב' },
    ])
  })

  it('a studio that set none of it gets none of these keys', () => {
    const d = buildJsonLd({ id: 3, slug: 'plain', name: 'Plain', services: [] }, 'en')
    for (const k of ['openingHoursSpecification', 'hasOfferCatalog', 'contactPoint', 'amenityFeature']) expect(d[k]).toBeUndefined()
    expect(buildJsonLd({ id: 3, slug: 'plain', name: 'Plain', step_free: false }, 'en').amenityFeature)
      .toEqual([{ '@type': 'LocationFeatureSpecification', name: 'Wheelchair accessible', value: false }])
  })
})

describe('text in #root', () => {
  it('English: table of hours, sessions, styles, languages, bring, access, directions, WhatsApp', () => {
    const doc = parse(renderStudioPage(INDEX, LAURENCE, 'en'))
    const root = doc.getElementById('root')
    const text = root.textContent
    const rows = [...root.querySelectorAll('table tr')].map((tr) => tr.textContent)
    expect(rows).toEqual(['Sunday09:00–13:00, 15:00–19:30', 'Monday09:00–19:00', 'TuesdayClosed', 'WednesdayClosed',
      'Thursday09:00–19:00', 'Friday08:00–13:00', 'SaturdayClosed'])
    expect(text).not.toContain('8:00–20:00') // the old single line is replaced by the table
    expect(text).toContain('Shiatsu – Zen shiatsu, Namikoshi')
    expect(text).toContain('45 / 60 min')
    expect(text).toContain('Hebrew, French · German (conversational)')
    expect(text).toContain('Loose, comfortable clothes')
    expect(text).toContain('Step-free access')
    expect(text).toContain('Parking: Free street parking')
    const links = [...root.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links).toContain('https://www.google.com/maps/dir/?api=1&destination=Efraim%202%2C%20Baka%2C%20Jerusalem')
    expect(links).toContain('https://waze.com/ul?q=Efraim%202%2C%20Baka%2C%20Jerusalem&navigate=yes')
    expect(links.some((h) => h.startsWith('https://wa.me/972501234567?text='))).toBe(true)
    expect(links.filter((h) => h.startsWith('tel:'))).toHaveLength(1) // the existing phone link, not a second one
    expect(text).not.toMatch(/Open now|Closed now/) // cached for an hour: no live status in the HTML
  })

  it('Hebrew: Hebrew labels and texts', () => {
    const doc = parse(renderStudioPage(INDEX, LAURENCE, 'he'))
    const text = doc.getElementById('root').textContent
    expect(text).toContain('שעות פעילות')
    expect(text).toContain('ראשון')
    expect(text).toContain('שיאצו – שיאצו זן, נמיקושי')
    expect(text).toContain('45 / 60 דק׳')
    expect(text).toContain('עברית, צרפתית · גרמנית (ברמת שיחה)')
    expect(text).toContain('בגדים נוחים')
    expect(text).toContain('בקעה')
    expect(text).toContain('קומת קרקע')
    expect(text).not.toContain('ground')
    const google = [...doc.querySelectorAll('a')].map((a) => a.href).find((h) => h.includes('google.com/maps'))
    expect(new URL(google).searchParams.get('destination')).toBe('אפרים 2, בקעה, ירושלים')
  })
})

describe('escaping: the new fields are studio text too', () => {
  const XSS = '</script><script>alert(1)</script><!--'
  const hostile = {
    id: 9, slug: 'hostile', name: 'H', services: ['shiatsu'], location: '"><img src=x onerror=alert(2)>',
    city: XSS, opening_hours: { sun: [['09:00', '18:00']], mon: [['<b>', '</td>']] },
    service_details: { shiatsu: { en: XSS, he: '"><svg onload=alert(3)>' }, ['<x>']: { en: 'x' } },
    languages: [{ code: '<script>', level: 'fluent' }, { code: 'he', level: XSS }],
    bring: XSS, bring_he: XSS, floor: '<iframe src=//evil>', parking: "$' $& " + XSS, parking_he: XSS,
    access_notes: '<a href="javascript:alert(4)">x</a>', step_free: '<b>',
    contact: { whatsapp: '"><script>alert(5)</script>', email: 'x@y.co"><script>alert(6)</script>', phone: 'javascript:alert(7)' },
    session_minutes: ['<b>', 60],
  }
  for (const lang of ['en', 'he']) {
    it(`${lang}: nothing becomes markup and the JSON-LD parses with the text intact`, () => {
      const html = renderStudioPage(INDEX, hostile, lang)
      const doc = parse(html)
      expect([...doc.querySelectorAll('script')]).toHaveLength(2) // the app's and our JSON-LD
      expect(doc.querySelectorAll('img, svg, iframe, b')).toHaveLength(0)
      expect(doc.querySelector('[onerror], [onload]')).toBeNull()
      // "javascript:" may appear only as escaped text, never in a link
      for (const el of doc.querySelectorAll('[href], [src]')) expect(el.getAttribute('href') || el.getAttribute('src')).not.toMatch(/^\s*javascript:/i)
      expect(html).not.toMatch(/(href|src)="\s*javascript:/i)
      const block = [...doc.querySelectorAll('script[type="application/ld+json"]')].at(-1).textContent
      expect(block).not.toContain('<')
      const d = ld(doc)
      expect(d.hasOfferCatalog.itemListElement[0].itemOffered.description).toBe(lang === 'en' ? XSS : '"><svg onload=alert(3)>')
      expect(d.openingHoursSpecification).toEqual([{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '09:00', closes: '18:00' }])
      expect(d.contactPoint?.availableLanguage).toBeUndefined()
      expect(d.amenityFeature.map((a) => a.value)).toEqual([lang === 'en' ? "$' $& " + XSS : XSS])
      const text = doc.getElementById('root').textContent
      expect(text).toContain(lang === 'en' ? "$' $& " + XSS : XSS)
      // The links the page builds from studio text keep it inside one URL parameter.
      for (const a of doc.querySelectorAll('#root a')) {
        const href = a.getAttribute('href')
        expect(href).not.toMatch(/[<>"\s]/)
      }
    })
  }
})
