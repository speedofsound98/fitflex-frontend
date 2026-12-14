// @vitest-environment node
// The crawler-readable studio page: what Google and AI search get without running JavaScript.
import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { renderStudioPage, renderPlain, buildJsonLd, decide, canonicalUrl } from './studioHtml.js'
import { esc, jsonForScript, safeHttpUrl, instagramUrl } from './html.js'
import { SITE_URL } from '../../src/utils/studioPage.js'

// Shaped like the real built index.html (head tags the page must replace, inline script, #root).
const INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <script>(function(){ document.documentElement.lang = 'en'; })();</script>
    <title>FitFlex — Book Fitness Classes Near You</title>
    <meta name="description" content="FitFlex is a two-sided fitness marketplace." />
    <link rel="canonical" href="https://your-portfolio-g56q.vercel.app/" />
    <meta property="og:title" content="FitFlex — Book Fitness Classes Near You" />
    <meta property="og:url" content="https://your-portfolio-g56q.vercel.app/" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">{"@type":"Organization","name":"FitFlex"}</script>
    <script type="module" crossorigin src="/assets/index-abc123.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`

const LAURENCE = {
  id: 2, slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן',
  city: 'Jerusalem', city_he: 'ירושלים', neighbourhood: 'Rehavia',
  location: 'Efraim 2', location_he: 'אפרים 2',
  tagline: 'Shiatsu for body and mind', tagline_he: null,
  about: 'Traditional Japanese shiatsu.\n\nTreatments by appointment.', about_he: 'שיאצו יפני מסורתי.',
  phone: '+972 50-000-0000', website: 'laurence-shiatsu.example', instagram: '@laurence.shiatsu',
  services: ['shiatsu', 'reflexology'], opening_hour: 9, closing_hour: 18,
  cover_photo: 'https://res.cloudinary.com/demo/image/upload/cover.jpg', updated_at: '2026-12-10T10:00:00Z',
}

const parse = (html) => new JSDOM(html).window.document
const ldOf = (doc) => [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent))
const studioLd = (doc) => ldOf(doc).find((d) => d['@context'] === 'https://schema.org')

describe('renderStudioPage, English', () => {
  const doc = parse(renderStudioPage(INDEX, LAURENCE, 'en'))

  it('title, description, canonical and html lang', () => {
    expect(doc.title).toBe('Laurence Berman – Shiatsu, Reflexology in Jerusalem | FitFlex')
    expect(doc.querySelector('meta[name="description"]').content).toBe('Traditional Japanese shiatsu. Treatments by appointment.')
    expect(doc.querySelector('link[rel="canonical"]').href).toBe(`${SITE_URL}/studios/laurence-berman`)
    expect(doc.documentElement.lang).toBe('en')
    expect(doc.documentElement.dir).toBe('ltr')
  })

  it('replaces the generic head tags instead of adding a second copy', () => {
    expect(doc.querySelectorAll('title')).toHaveLength(1)
    expect(doc.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(doc.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(doc.querySelectorAll('meta[property="og:url"]')).toHaveLength(1)
    expect(doc.querySelector('meta[property="og:url"]').content).toBe(`${SITE_URL}/studios/laurence-berman`)
    // The app's own script and the site-wide Organization block stay.
    expect(doc.querySelector('script[src="/assets/index-abc123.js"]')).not.toBeNull()
    expect(ldOf(doc).some((d) => d['@type'] === 'Organization')).toBe(true)
  })

  it('hreflang alternates: en, he and x-default', () => {
    const alt = Object.fromEntries([...doc.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => [l.hreflang, l.href]))
    expect(alt).toEqual({
      en: `${SITE_URL}/studios/laurence-berman`,
      he: `${SITE_URL}/he/studios/laurence-berman`,
      'x-default': `${SITE_URL}/studios/laurence-berman`,
    })
  })

  it('Open Graph tags', () => {
    const og = (p) => doc.querySelector(`meta[property="og:${p}"]`)?.content
    expect(og('title')).toBe(doc.title)
    expect(og('locale')).toBe('en_US')
    expect(og('locale:alternate')).toBe('he_IL')
    expect(og('image')).toBe(LAURENCE.cover_photo)
    expect(doc.querySelector('meta[name="twitter:card"]').content).toBe('summary_large_image')
  })

  it('JSON-LD: a HealthAndBeautyBusiness with address, phone, links and services', () => {
    const ld = studioLd(doc)
    expect(ld).toMatchObject({
      '@type': 'HealthAndBeautyBusiness',
      name: 'Laurence Berman',
      alternateName: 'לורנס ברמן',
      url: `${SITE_URL}/studios/laurence-berman`,
      description: LAURENCE.about,
      address: { '@type': 'PostalAddress', streetAddress: 'Efraim 2', addressLocality: 'Jerusalem' },
      telephone: '+972 50-000-0000',
      image: LAURENCE.cover_photo,
      sameAs: ['https://laurence-shiatsu.example/', 'https://www.instagram.com/laurence.shiatsu/'],
      knowsAbout: ['Shiatsu', 'Reflexology'],
    })
    expect(ld.openingHoursSpecification).toBeUndefined()
  })

  it('real text in #root: h1, services, address, hours, about, other-language link', () => {
    const root = doc.getElementById('root')
    expect(root.querySelector('h1').textContent).toBe('Laurence Berman')
    expect([...root.querySelectorAll('li')].map((l) => l.textContent)).toEqual(expect.arrayContaining(['Shiatsu', 'Reflexology']))
    expect(root.querySelector('address').textContent).toBe('Efraim 2, Rehavia, Jerusalem')
    expect(root.textContent).toContain('9:00–18:00')
    expect([...root.querySelectorAll('p')].map((p) => p.textContent)).toEqual(
      expect.arrayContaining(['Traditional Japanese shiatsu.', 'Treatments by appointment.']))
    const other = root.querySelector('a[hreflang="he"]')
    expect(other.getAttribute('href')).toBe('/he/studios/laurence-berman')
  })
})

describe('renderStudioPage, Hebrew', () => {
  const doc = parse(renderStudioPage(INDEX, LAURENCE, 'he'))

  it('Hebrew title with ב + Hebrew city, rtl, Hebrew canonical', () => {
    expect(doc.title).toBe('לורנס ברמן – שיאצו, רפלקסולוגיה בירושלים | FitFlex')
    expect(doc.documentElement.lang).toBe('he')
    expect(doc.documentElement.dir).toBe('rtl')
    expect(doc.querySelector('link[rel="canonical"]').href).toBe(`${SITE_URL}/he/studios/laurence-berman`)
    expect(doc.querySelector('meta[property="og:locale"]').content).toBe('he_IL')
  })

  it('Hebrew fields, falling back to English where empty', () => {
    const root = doc.getElementById('root')
    expect(root.querySelector('h1').textContent).toBe('לורנס ברמן')
    expect(root.querySelector('address').textContent).toBe('אפרים 2, Rehavia, ירושלים')
    expect(root.textContent).toContain('Shiatsu for body and mind') // no tagline_he
    expect(root.textContent).toContain('שיאצו יפני מסורתי.')
    expect(root.querySelector('a[hreflang="en"]').getAttribute('href')).toBe('/studios/laurence-berman')
    const ld = studioLd(doc)
    expect(ld.name).toBe('לורנס ברמן')
    expect(ld.alternateName).toBe('Laurence Berman')
    expect(ld.knowsAbout).toEqual(['שיאצו', 'רפלקסולוגיה'])
    expect(ld.address.addressLocality).toBe('ירושלים')
    expect(ld['@id']).toBe(studioLd(parse(renderStudioPage(INDEX, LAURENCE, 'en')))['@id'])
  })

  it('no Hebrew text at all: the Hebrew page shows the English text and still has a title', () => {
    const bare = { id: 9, slug: 'quiet-yoga', name: 'Quiet Yoga', city: 'Haifa', services: ['yoga'] }
    const d = parse(renderStudioPage(INDEX, bare, 'he'))
    expect(d.title).toBe('Quiet Yoga – יוגה ב-Haifa | FitFlex')
    expect(d.getElementById('root').querySelector('h1').textContent).toBe('Quiet Yoga')
    expect(studioLd(d).alternateName).toBeUndefined()
  })
})

describe('titles leave out missing parts', () => {
  const title = (s, lang = 'en') => parse(renderStudioPage(INDEX, { id: 1, slug: 'x-studio', ...s }, lang)).title
  it.each([
    [{ name: 'A', services: ['yoga'], city: 'Haifa' }, 'en', 'A – Yoga in Haifa | FitFlex'],
    [{ name: 'A', services: ['yoga'] }, 'en', 'A – Yoga | FitFlex'],
    [{ name: 'A', city: 'Haifa' }, 'en', 'A – Haifa | FitFlex'],
    [{ name: 'A' }, 'en', 'A | FitFlex'],
    [{ name: 'A', services: ['yoga', 'pilates', 'hiit', 'dance'] }, 'en', 'A – Yoga, Pilates, HIIT | FitFlex'],
    [{ name: 'A', name_he: 'א', services: ['yoga'], city: 'Haifa', city_he: 'חיפה' }, 'he', 'א – יוגה בחיפה | FitFlex'],
    [{ name: 'A', city_he: 'חיפה' }, 'he', 'A – חיפה | FitFlex'],
    [{ name: 'A', services: ['not-a-service'] }, 'en', 'A | FitFlex'],
  ])('%o (%s) → %s', (s, lang, expected) => expect(title(s, lang)).toBe(expected))

  it('generated description when there is no about text or tagline', () => {
    const d = parse(renderStudioPage(INDEX, { id: 1, slug: 'x-studio', name: 'A', services: ['massage'], city: 'Eilat' }, 'en'))
    expect(d.querySelector('meta[name="description"]').content).toBe('A: Massage in Eilat. Details, hours and contact on FitFlex.')
  })

  it('a long about text is cut at a word for the description', () => {
    const about = 'word '.repeat(60)
    const d = parse(renderStudioPage(INDEX, { id: 1, slug: 'x-studio', name: 'A', about }, 'en'))
    const desc = d.querySelector('meta[name="description"]').content
    expect(desc.length).toBeLessThanOrEqual(160)
    expect(desc).toMatch(/word…$/)
  })
})

describe('escaping: studios write this text', () => {
  const XSS = '</title><script>alert(1)</script>'
  const hostile = {
    id: 66, slug: 'hostile-studio', name: XSS, name_he: '"><img src=x onerror=alert(2)>',
    tagline: '<!-- </script><script>alert(3)</script>', about: "</script><script>alert(4)</script> $& $1 $' ",
    location: '<b>Main</b> & "Co"', city: '<svg onload=alert(5)>', city_he: '</script>',
    phone: '"><script>alert(6)</script>', website: 'javascript:alert(7)', instagram: '"><script>alert(8)</script>',
    cover_photo: 'javascript:alert(9)', services: ['yoga', '<script>'],
  }

  for (const lang of ['en', 'he']) {
    it(`${lang}: no studio text becomes markup, and JSON-LD still parses`, () => {
      const html = renderStudioPage(INDEX, hostile, lang)
      const doc = parse(html)
      // Only the scripts that were in index.html plus our one JSON-LD block.
      const scripts = [...doc.querySelectorAll('script')]
      expect(scripts).toHaveLength(4)
      for (const s of scripts.filter((x) => x.type !== 'application/ld+json')) expect(s.textContent).not.toContain('alert')
      expect(doc.querySelectorAll('img, svg, b')).toHaveLength(0)
      expect(doc.querySelector('[onerror], [onload]')).toBeNull()
      expect(doc.querySelectorAll('title')).toHaveLength(1)
      expect(html).not.toContain('javascript:')
      // The JSON-LD block holds the text verbatim once parsed, with no raw "<" inside.
      const block = scripts.find((s) => s.type === 'application/ld+json' && s.textContent.includes('schema.org'))
      expect(block.textContent).not.toContain('<')
      const ld = JSON.parse(block.textContent)
      expect(ld.name).toBe(lang === 'en' ? XSS : hostile.name_he)
      expect(ld.description).toBe(hostile.about.trim())
      expect(ld.sameAs).toBeUndefined()
      expect(ld.image).toBeUndefined()
      expect(ld.knowsAbout).toEqual([lang === 'en' ? 'Yoga' : 'יוגה'])
      // Text survives as text ($& and $1 are not replacement patterns).
      expect(doc.getElementById('root').textContent).toContain("</script><script>alert(4)</script> $& $1 $'")
      if (lang === 'en') {
        expect(doc.title).toBe(`${XSS} – Yoga in <svg onload=alert(5)> | FitFlex`)
        expect(doc.querySelector('h1').textContent).toBe(XSS)
      }
    })
  }

  it('esc, jsonForScript, safeHttpUrl, instagramUrl', () => {
    expect(esc(`<a href="x" onclick='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;')
    expect(esc(null)).toBe('')
    const json = jsonForScript({ a: '</script><!--&\u2028' })
    expect(json).not.toMatch(/[<>&\u2028]/)
    expect(JSON.parse(json)).toEqual({ a: '</script><!--&\u2028' })
    expect(safeHttpUrl('example.com/a')).toBe('https://example.com/a')
    expect(safeHttpUrl('http://example.com')).toBe('http://example.com/')
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'vbscript:x', 'not a url', 'localhost', '']) {
      expect(safeHttpUrl(bad), bad).toBe('')
    }
    expect(instagramUrl('@laurence.shiatsu')).toBe('https://www.instagram.com/laurence.shiatsu/')
    expect(instagramUrl('https://instagram.com/abc_1/')).toBe('https://www.instagram.com/abc_1/')
    expect(instagramUrl('"><script>')).toBe('')
  })
})

describe('decide: canonical address', () => {
  it.each([
    ['laurence-berman', 'en', { status: 200 }],
    ['2', 'en', { status: 301, location: '/studios/laurence-berman' }],
    ['2', 'he', { status: 301, location: '/he/studios/laurence-berman' }],
    ['old-name', 'he', { status: 301, location: '/he/studios/laurence-berman' }],
    ['Laurence-Berman', 'en', { status: 301, location: '/studios/laurence-berman' }],
  ])('%s (%s)', (key, lang, expected) => expect(decide(key, LAURENCE, lang)).toEqual(expected))

  it('no studio → 404', () => expect(decide('nope', null, 'en')).toEqual({ status: 404 }))
  it('canonicalUrl uses the site constant', () => {
    expect(canonicalUrl(LAURENCE, 'he')).toBe(`${SITE_URL}/he/studios/laurence-berman`)
  })
})

describe('renderPlain', () => {
  it('404 adds noindex and leaves the rest alone', () => {
    const html = renderPlain(INDEX, { noindex: true })
    expect(parse(html).querySelector('meta[name="robots"]').content).toBe('noindex')
    expect(html.replace(/<meta name="robots" content="noindex" \/>\s*/, '')).toBe(INDEX)
  })
  it('API down: index.html unchanged', () => expect(renderPlain(INDEX)).toBe(INDEX))
  it('JSON-LD type: bodywork when at least half the services are hands-on treatments', () => {
    expect(buildJsonLd({ id: 1, slug: 'gym-one', name: 'Gym', services: ['crossfit', 'massage'] }, 'en')['@type']).toBe('HealthAndBeautyBusiness')
    expect(buildJsonLd({ id: 1, slug: 'gym-one', name: 'Gym', services: ['crossfit', 'hiit', 'massage'] }, 'en')['@type']).toBe('SportsActivityLocation')
    expect(buildJsonLd({ id: 1, slug: 'gym-one', name: 'Gym', services: [] }, 'en')['@type']).toBe('SportsActivityLocation')
  })
})
