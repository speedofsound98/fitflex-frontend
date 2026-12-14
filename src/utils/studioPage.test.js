import { describe, it, expect } from 'vitest'
import en from '../locales/en.json'
import he from '../locales/he.json'
import {
  studioPath, parseStudioPath, validKey, validSlug, localized, SERVICES, SERVICE_LABELS,
  pageChecklist, validateProfileForm, SLUG_RULE, hoursText, normLang, SITE_URL, BRAND,
} from './studioPage'

describe('studioPath', () => {
  it.each([
    [{ id: 2, slug: 'laurence-berman' }, 'en', '/studios/laurence-berman'],
    [{ id: 2, slug: 'laurence-berman' }, 'he', '/he/studios/laurence-berman'],
    [{ id: 2, slug: 'laurence-berman' }, 'he-IL', '/he/studios/laurence-berman'],
    [{ id: 2, slug: 'laurence-berman' }, undefined, '/studios/laurence-berman'],
    [{ id: 7 }, 'en', '/studios/7'],
    [{ id: 7, slug: null }, 'he', '/he/studios/7'],
    [{ id: 0 }, 'en', '/studios/0'],
    [null, 'en', '/studios'],
    [{}, 'he', '/studios'],
  ])('%o, %s → %s', (s, lang, expected) => expect(studioPath(s, lang)).toBe(expected))

  it('encodes odd keys instead of building a different path', () => {
    expect(studioPath({ slug: '../admin' })).toBe('/studios/..%2Fadmin')
  })

  it('parseStudioPath is its inverse', () => {
    expect(parseStudioPath('/studios/laurence-berman')).toEqual({ key: 'laurence-berman', lang: 'en' })
    expect(parseStudioPath('/he/studios/laurence-berman/')).toEqual({ key: 'laurence-berman', lang: 'he' })
    expect(parseStudioPath('/studios')).toBeNull()
    expect(parseStudioPath('/fr/studios/x')).toBeNull()
  })
})

describe('keys and slugs', () => {
  it('validKey takes slugs, old slugs and ids', () => {
    for (const k of ['laurence-berman', '2', 'Laurence-Berman', 'studio-3']) expect(validKey(k), k).toBe(true)
    for (const k of ['', 'a b', 'x'.repeat(61), '<x>', 'a/b', '%20', null]) expect(validKey(k), String(k)).toBe(false)
  })

  it('validSlug matches the backend rule', () => {
    for (const s of ['laurence-berman', 'abc', 'studio-3', 'a1b']) expect(validSlug(s), s).toBe(true)
    for (const s of ['ab', '123', 'Bad', 'a--b', '-ab', 'ab-', 'a_b', 'שיאצו', 'x'.repeat(61)]) expect(validSlug(s), s).toBe(false)
  })
})

describe('services', () => {
  it('the locale files have the same labels as the shared table, for every service', () => {
    expect(Object.keys(en.services).sort()).toEqual([...SERVICES].sort())
    expect(en.services).toEqual(SERVICE_LABELS.en)
    expect(he.services).toEqual(SERVICE_LABELS.he)
    expect(he.services.shiatsu).toBe('שיאצו')
    expect(he.services.massage).toBe('עיסוי')
    expect(he.services.reflexology).toBe('רפלקסולוגיה')
  })

  it('the page keys used by StudioProfile exist in both languages', () => {
    for (const k of ['hours', 'services']) {
      expect(en.studioProfile[k], k).toBeTruthy()
      expect(he.studioProfile[k], k).toBeTruthy()
    }
  })
})

describe('localized', () => {
  const s = { name: 'Laurence Berman', name_he: 'לורנס ברמן', about: 'About', about_he: '  ', city: 'Jerusalem', city_he: null, services: ['shiatsu', 'nope'] }
  it('Hebrew fields on the Hebrew page, English when empty or blank', () => {
    const l = localized(s, 'he')
    expect(l.name).toBe('לורנס ברמן')
    expect(l.otherName).toBe('Laurence Berman')
    expect(l.about).toBe('About')
    expect(l.city).toBe('Jerusalem')
    expect(l.services).toEqual(['shiatsu'])
    expect(l.serviceLabels).toEqual(['שיאצו'])
  })
  it('English page ignores Hebrew fields', () => {
    expect(localized(s, 'en').name).toBe('Laurence Berman')
    expect(localized(s, 'en').otherName).toBe('לורנס ברמן')
  })
})

describe('small helpers', () => {
  it('hoursText', () => {
    expect(hoursText({ opening_hour: 9, closing_hour: 18 })).toBe('9:00–18:00')
    expect(hoursText({ opening_hour: 18, closing_hour: 9 })).toBe('')
    expect(hoursText({})).toBe('')
  })
  it('normLang', () => {
    expect(normLang('he-IL')).toBe('he')
    expect(normLang('en-US')).toBe('en')
    expect(normLang(undefined)).toBe('en')
  })
  it('site and brand constants', () => {
    expect(SITE_URL).toMatch(/^https:\/\/[^/]+$/)
    expect(BRAND).toBe('FitFlex')
  })
})

describe('pageChecklist', () => {
  it('lists every item missing for an empty studio', () => {
    expect(pageChecklist({}).filter((i) => !i.done).map((i) => i.key))
      .toEqual(['about', 'about_he', 'services', 'city', 'name_he', 'cover_photo', 'contact', 'hours', 'sessions', 'languages', 'access', 'contact_button'])
  })
  it('phone OR website is enough for contact; blank text does not count', () => {
    const c = pageChecklist({ phone: '050', about: '   ', services: ['yoga'] })
    const done = Object.fromEntries(c.map((i) => [i.key, i.done]))
    expect(done).toMatchObject({ contact: true, about: false, services: true })
    expect(pageChecklist({ website: 'x.com' }).find((i) => i.key === 'contact').done).toBe(true)
  })
})

describe('validateProfileForm', () => {
  const base = { slug: 'laurence-berman', name_he: '', tagline_he: '', about_he: '', location_he: '', city_he: '' }
  it('an unchanged address is never re-checked', () => {
    expect(validateProfileForm(base, 'laurence-berman')).toBe('')
    // e.g. an old studio-3 style slug the studio hasn't touched
    expect(validateProfileForm({ ...base, slug: 'studio-3' }, 'studio-3')).toBe('')
  })
  it.each(['ab', '123', 'has space', 'a--b', '-ab', 'שיאצו', ''])('bad new address %j → the rule', (slug) => {
    expect(validateProfileForm({ ...base, slug }, 'laurence-berman')).toBe(SLUG_RULE)
  })
  it('capitals are lowered, not rejected', () => {
    expect(validateProfileForm({ ...base, slug: 'Laurence-Shiatsu' }, 'laurence-berman')).toBe('')
  })
  it('Hebrew text over the backend limits', () => {
    expect(validateProfileForm({ ...base, name_he: 'א'.repeat(81) }, 'laurence-berman')).toBe('Hebrew name is too long (max 80 characters)')
    expect(validateProfileForm({ ...base, about_he: 'א'.repeat(3001) }, 'laurence-berman')).toBe('Hebrew about is too long (max 3000 characters)')
    expect(validateProfileForm({ ...base, about_he: 'א'.repeat(3000) }, 'laurence-berman')).toBe('')
  })
})
