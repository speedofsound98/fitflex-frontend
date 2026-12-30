// @vitest-environment node
// The two Vercel Functions, called the way Vercel calls them (Node req/res), with the
// backend API and the deployment's own index.html faked.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import studioPage, { CACHE_OK, CACHE_SHORT } from './studio-page.js'
import sitemap, { buildSitemap, STATIC_PAGES } from './sitemap.js'
import { resetIndexCache } from './_lib/fetching.js'
import { SITE_URL } from '../src/utils/studioPage.js'
import { JSDOM } from 'jsdom'

const API = 'https://api.test/api'
const INDEX = '<!doctype html><html lang="en"><head><title>FitFlex</title></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>'
const LAURENCE = { id: 2, slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן', services: ['shiatsu'], city: 'Jerusalem', city_he: 'ירושלים' }

function fakeRes() {
  return {
    statusCode: 200, headers: {}, body: undefined,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v },
    end(b) { this.body = b ?? '' },
  }
}
const req = (url, host = 'www.example.app') => ({ url, headers: { host, 'x-forwarded-proto': 'https' } })

// A fake network: index.html from the deployment, studios from the API.
function fakeFetch({ studios = { 'laurence-berman': LAURENCE, 2: LAURENCE, 'old-name': LAURENCE }, apiDown = false, slow = false, blog = [] } = {}) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push(url)
    if (url.endsWith('/index.html')) return { ok: true, status: 200, text: async () => INDEX }
    if (apiDown) throw new TypeError('fetch failed')
    if (slow) {
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))
    }
    const path = url.slice(API.length)
    if (path === '/studio-pages') {
      return { ok: true, status: 200, json: async () => ({ studios: Object.values(studios).filter((s, i, a) => a.indexOf(s) === i).map((s) => ({ slug: s.slug, updated_at: '2026-12-10T10:00:00Z', has_he: !!s.name_he })) }) }
    }
    if (path === '/blog') return { ok: true, status: 200, json: async () => ({ posts: blog }) }
    const m = /^\/studio-pages\/([^/]+)$/.exec(path)
    const s = m && studios[decodeURIComponent(m[1])]
    return s ? { ok: true, status: 200, json: async () => ({ studio: s }) } : { ok: false, status: 404, json: async () => ({ error: 'Studio not found' }) }
  }
  fn.calls = calls
  return fn
}

let savedApi
beforeEach(() => { savedApi = process.env.VITE_API_URL; process.env.VITE_API_URL = API; process.env.VERCEL_URL = 'www.example.app'; resetIndexCache() })
afterEach(() => { process.env.VITE_API_URL = savedApi; delete process.env.VERCEL_URL })

async function get(url, fetchImpl, extra = {}) {
  const res = fakeRes()
  await studioPage(req(url), res, { fetchImpl, ...extra })
  return res
}

describe('api/studio-page', () => {
  it('canonical slug → 200 with the studio in the HTML and a long edge cache', async () => {
    const res = await get('/api/studio-page?key=laurence-berman&lang=en', fakeFetch())
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(res.headers['cache-control']).toBe(CACHE_OK)
    expect(res.headers['cache-control']).toContain('s-maxage=3600, stale-while-revalidate=86400')
    expect(res.body).toContain('<h1>Laurence Berman</h1>')
    expect(res.body).toContain('<script type="module" src="/assets/app.js"></script>')
  })

  it('Hebrew page', async () => {
    const res = await get('/api/studio-page?key=laurence-berman&lang=he', fakeFetch())
    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('<html lang="he" dir="rtl">')
    expect(res.body).toContain('<title>לורנס ברמן – שיאצו בירושלים | FitFlex</title>')
  })

  it.each([
    ['2', 'en', '/studios/laurence-berman'],
    ['2', 'he', '/he/studios/laurence-berman'],
    ['old-name', 'en', '/studios/laurence-berman'],
    ['Laurence-Berman', 'he', '/he/studios/laurence-berman'],
  ])('old address %s (%s) → 301 %s', async (key, lang, location) => {
    const res = await get(`/api/studio-page?key=${key}&lang=${lang}`, fakeFetch())
    expect(res.statusCode).toBe(301)
    expect(res.headers.location).toBe(location)
    expect(res.body).toBe('')
  })

  it('unknown studio → 404, the plain app, noindex', async () => {
    const res = await get('/api/studio-page?key=nobody-here&lang=en', fakeFetch())
    expect(res.statusCode).toBe(404)
    expect(res.headers['x-robots-tag']).toBe('noindex')
    expect(res.headers['cache-control']).toBe(CACHE_SHORT)
    expect(res.body).toContain('<meta name="robots" content="noindex" />')
    expect(res.body).toContain('<div id="root"></div>')
  })

  it.each(['', '..%2F..%2Fetc', 'a b', 'x'.repeat(61), '%3Cscript%3E', 'a/b'])('invalid key %j → 404 without calling the API', async (key) => {
    const f = fakeFetch()
    const res = await get(`/api/studio-page?key=${key}&lang=en`, f)
    expect(res.statusCode).toBe(404)
    expect(f.calls.filter((u) => u.startsWith(API))).toHaveLength(0)
  })

  it('API down → the plain app with 200 and a short cache, so visitors still get the page', async () => {
    const res = await get('/api/studio-page?key=laurence-berman&lang=en', fakeFetch({ apiDown: true }))
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe(CACHE_SHORT)
    expect(res.body).toBe(INDEX)
  })

  it('API asleep (Render cold start) → gives up after the timeout with the plain app', async () => {
    const t0 = Date.now()
    const res = await get('/api/studio-page?key=laurence-berman&lang=en', fakeFetch({ slow: true }), { timeoutMs: 50 })
    expect(Date.now() - t0).toBeLessThan(1000)
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe(CACHE_SHORT)
  })

  it('API not configured → plain app', async () => {
    delete process.env.VITE_API_URL
    const res = await get('/api/studio-page?key=laurence-berman&lang=en', fakeFetch())
    expect(res.statusCode).toBe(200)
    expect(res.body).toBe(INDEX)
  })

  it('fetches index.html once per instance, from the request host', async () => {
    const f = fakeFetch()
    await get('/api/studio-page?key=laurence-berman&lang=en', f)
    await get('/api/studio-page?key=laurence-berman&lang=he', f)
    expect(f.calls.filter((u) => u.endsWith('/index.html'))).toEqual(['https://www.example.app/index.html'])
  })

  it('a Host that is not ours is never fetched; the template comes from SITE_URL', async () => {
    for (const host of ['evil.example', 'evil.example/@x', 'your-portfolio-g56q.vercel.app']) {
      resetIndexCache()
      const f = fakeFetch()
      const res = fakeRes()
      await studioPage({ url: '/api/studio-page?key=laurence-berman&lang=en', headers: { host } }, res, { fetchImpl: f })
      expect(f.calls.filter((u) => u.endsWith('/index.html'))).toEqual([`${SITE_URL}/index.html`])
      expect(res.statusCode).toBe(200)
      expect(res.body).toContain('<h1>Laurence Berman</h1>')
    }
  })

  it('forged x-forwarded-host is ignored, so a foreign page can never become the cached template', async () => {
    const f = fakeFetch()
    await studioPage({ url: '/api/studio-page?key=laurence-berman&lang=en', headers: { host: 'www.example.app', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' } }, fakeRes(), { fetchImpl: f })
    expect(f.calls.some((u) => u.includes('evil'))).toBe(false)
  })

  it('index.html unreachable → not kept, retried on the next request', async () => {
    let fail = true
    const base = fakeFetch()
    const f = async (url, init) => (url.endsWith('/index.html') && fail ? { ok: false, status: 502, text: async () => '' } : base(url, init))
    const first = await get('/api/studio-page?key=laurence-berman&lang=en', f)
    expect(first.headers['cache-control']).toBe(CACHE_SHORT)
    expect(first.body).not.toContain('/assets/app.js')
    fail = false
    const second = await get('/api/studio-page?key=laurence-berman&lang=en', f)
    expect(second.headers['cache-control']).toBe(CACHE_OK)
    expect(second.body).toContain('/assets/app.js')
  })

  it.each([
    [{ host: 'localhost:3000' }, 'http://localhost:3000/index.html'],
    [{ host: 'www.example.app' }, 'https://www.example.app/index.html'],
    [{ host: 'www.example.app', 'x-forwarded-proto': 'http' }, 'https://www.example.app/index.html'],
    [{ host: 'internal', 'x-forwarded-host': 'www.example.app', 'x-forwarded-proto': 'https' }, `${SITE_URL}/index.html`],
  ])('index.html is fetched from our own origin %o', async (headers, expected) => {
    const f = fakeFetch()
    await studioPage({ url: '/api/studio-page?key=laurence-berman&lang=en', headers }, fakeRes(), { fetchImpl: f })
    expect(f.calls.filter((u) => u.endsWith('/index.html'))).toEqual([expected])
  })

  it('lang defaults to English', async () => {
    const res = await get('/api/studio-page?key=laurence-berman', fakeFetch())
    expect(res.body).toContain('<html lang="en" dir="ltr">')
  })
})

describe('api/sitemap', () => {
  it('static pages, both languages of every studio with hreflang, blog posts', async () => {
    const res = fakeRes()
    const blog = [{ slug: 'first-run', published_at: '2026-11-01T08:00:00Z' }]
    await sitemap(req('/api/sitemap'), res, { fetchImpl: fakeFetch({ blog }) })
    expect(res.headers['content-type']).toBe('application/xml; charset=utf-8')
    expect(res.headers['cache-control']).toContain('s-maxage=3600')
    const xml = res.body
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
    for (const p of ['/', '/studios', '/pricing', '/blog', '/he/blog', '/privacy', '/he/privacy', '/blog/first-run', '/studios/laurence-berman', '/he/studios/laurence-berman']) {
      expect(xml).toContain(`<loc>${SITE_URL}${p}</loc>`)
    }
    expect(xml.match(/<loc>[^<]*laurence-berman<\/loc>/g)).toHaveLength(2)
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="he" href="${SITE_URL}/he/studios/laurence-berman" />`)
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/studios/laurence-berman" />`)
    expect(xml).toContain('<lastmod>2026-12-10</lastmod>')
    expect(xml).toContain('<lastmod>2026-11-01</lastmod>')
    // well-formed XML
    const doc = new (await import('jsdom')).JSDOM(xml, { contentType: 'application/xml' }).window.document
    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.getElementsByTagName('url')).toHaveLength(STATIC_PAGES.length + 2 + 1)
  })

  it('API down → static pages only, with a short cache', async () => {
    const res = fakeRes()
    await sitemap(req('/api/sitemap'), res, { fetchImpl: fakeFetch({ apiDown: true }) })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('public, max-age=0, s-maxage=60')
    expect(res.body.match(/<url>/g)).toHaveLength(STATIC_PAGES.length)
  })

  it('escapes and skips bad entries', () => {
    const xml = buildSitemap({
      studios: [{ slug: 'ok-one' }, { slug: '<bad>' }, { slug: null }, null],
      posts: [{ slug: 'a&b <c>' }, { slug: '' }, { slug: 'fine-post', translation: { slug: '"><x', lang: 'he' } }],
    })
    expect(xml).toContain('/studios/ok-one</loc>')
    expect(xml).not.toContain('<bad>')
    expect(xml).not.toContain('a&b')
    expect(xml).not.toContain('<c>')
    expect(xml).toContain('/blog/fine-post</loc>')
    expect(xml).not.toContain('"><x')
    expect(xml).not.toContain('hreflang="he" href="' + SITE_URL + '/he/blog')
  })

  it('blog posts at their language address, hreflang pairs only for translations, lastmod from updated_at', () => {
    const xml = buildSitemap({
      posts: [
        { slug: 'what-is-shiatsu', lang: 'en', updated_at: '2026-12-12T09:00:00Z', translation: { slug: 'what-is-shiatsu-he', lang: 'he' } },
        { slug: 'what-is-shiatsu-he', lang: 'he', updated_at: '2026-12-13T09:00:00Z', translation: { slug: 'what-is-shiatsu', lang: 'en' } },
        { slug: 'solo-he', lang: 'he', published_at: '2026-12-01T09:00:00Z', translation: null },
        { slug: 'old-post' },
      ],
    })
    const doc = new JSDOM(xml, { contentType: 'application/xml' }).window.document
    expect(doc.querySelector('parsererror')).toBeNull()
    const urls = [...doc.getElementsByTagName('url')]
    const byLoc = (p) => urls.find((u) => u.getElementsByTagName('loc')[0].textContent === SITE_URL + p)
    const alts = (u) => [...u.getElementsByTagName('xhtml:link')].map((l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href').slice(SITE_URL.length)}`)
    const pair = ['en /blog/what-is-shiatsu', 'he /he/blog/what-is-shiatsu-he', 'x-default /blog/what-is-shiatsu']
    expect(alts(byLoc('/blog/what-is-shiatsu'))).toEqual(pair)
    expect(alts(byLoc('/he/blog/what-is-shiatsu-he'))).toEqual(pair)
    expect(byLoc('/he/blog/what-is-shiatsu-he').getElementsByTagName('lastmod')[0].textContent).toBe('2026-12-13')
    expect(alts(byLoc('/he/blog/solo-he'))).toEqual([])
    expect(byLoc('/he/blog/solo-he').getElementsByTagName('lastmod')[0].textContent).toBe('2026-12-01')
    expect(byLoc('/blog/old-post')).toBeTruthy()
    expect(byLoc('/blog/solo-he')).toBeUndefined()
  })

  it('a studio\'s blog page in each language it has posts in, newest post as lastmod', () => {
    const L = { slug: 'laurence-berman' }
    const xml = buildSitemap({
      posts: [
        { slug: 'a-en', lang: 'en', updated_at: '2026-12-10T09:00:00Z', studio: L },
        { slug: 'b-en', lang: 'en', updated_at: '2026-12-12T09:00:00Z', studio: L },
        { slug: 'a-he', lang: 'he', updated_at: '2026-12-11T09:00:00Z', studio: L },
        { slug: 'y-en', lang: 'en', updated_at: '2026-12-09T09:00:00Z', studio: { slug: 'yoga-place' } },
        { slug: 'bad', lang: 'en', studio: { slug: '<x>' } },
      ],
    })
    const doc = new JSDOM(xml, { contentType: 'application/xml' }).window.document
    const urls = [...doc.getElementsByTagName('url')]
    const byLoc = (p) => urls.find((u) => u.getElementsByTagName('loc')[0].textContent === SITE_URL + p)
    const alts = (u) => [...u.getElementsByTagName('xhtml:link')].map((l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href').slice(SITE_URL.length)}`)
    const pair = ['en /studios/laurence-berman/blog', 'he /he/studios/laurence-berman/blog', 'x-default /studios/laurence-berman/blog']
    expect(alts(byLoc('/studios/laurence-berman/blog'))).toEqual(pair)
    expect(alts(byLoc('/he/studios/laurence-berman/blog'))).toEqual(pair)
    expect(byLoc('/studios/laurence-berman/blog').getElementsByTagName('lastmod')[0].textContent).toBe('2026-12-12')
    expect(byLoc('/he/studios/laurence-berman/blog').getElementsByTagName('lastmod')[0].textContent).toBe('2026-12-11')
    expect(alts(byLoc('/studios/yoga-place/blog'))).toEqual([])
    expect(byLoc('/he/studios/yoga-place/blog')).toBeUndefined()
    expect(xml).not.toContain('&lt;x&gt;/blog')
  })
})
