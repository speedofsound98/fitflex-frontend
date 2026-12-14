// @vitest-environment node
// The crawler-readable blog post page (api/_lib/blogHtml.js) and api/blog-page.js.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { JSDOM } from 'jsdom'
import { decidePost, buildPostJsonLd, renderPostPage, studioId, postUrl } from './blogHtml.js'
import { buildJsonLd as studioJsonLd } from './studioHtml.js'
import blogPage from '../blog-page.js'
import { CACHE_OK, CACHE_SHORT } from '../studio-page.js'
import { resetIndexCache } from './fetching.js'
import { SITE_URL } from '../../src/utils/studioPage.js'
import { postPath, parseBlogPath, postDescription, htmlToText } from '../../src/utils/blogPage.js'

const INDEX = '<!doctype html><html lang="en"><head><title>FitFlex</title>' +
  '<meta name="description" content="generic" /><link rel="canonical" href="https://x/" />' +
  '<meta property="og:title" content="generic" /></head><body><div id="root"></div>' +
  '<script type="module" src="/assets/app.js"></script></body></html>'

const STUDIO = { slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן' }
const EN = {
  id: 1, slug: 'what-is-shiatsu', lang: 'en', title: 'What is shiatsu?', excerpt: 'A short introduction.',
  content: '<h2>Origins</h2><p>Shiatsu comes from Japan.</p>', cover_image: 'https://cdn.example/s.jpg',
  tags: ['shiatsu', 'Jerusalem'], author_name: 'FitFlex', published_at: '2026-12-10T08:00:00Z',
  updated_at: '2026-12-12T09:30:00Z', translation_of: null,
  translation: { slug: 'what-is-shiatsu-he', lang: 'he', title: 'מה זה שיאצו?' }, studio: STUDIO,
}
const HE = {
  ...EN, id: 2, slug: 'what-is-shiatsu-he', lang: 'he', title: 'מה זה שיאצו?', excerpt: 'מבוא קצר.',
  content: '<p>שיאצו הגיע מיפן.</p>', translation_of: 1,
  translation: { slug: 'what-is-shiatsu', lang: 'en', title: 'What is shiatsu?' },
}
const SOLO = { ...EN, id: 3, slug: 'solo', translation: null, studio: null, cover_image: null }

const parse = (html) => new JSDOM(html).window.document
const hreflangs = (doc) => [...doc.querySelectorAll('link[rel="alternate"][hreflang]')]
  .map((l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href').slice(SITE_URL.length)}`)

describe('blog paths', () => {
  it('postPath follows the post language; parseBlogPath reads both', () => {
    expect(postPath(EN)).toBe('/blog/what-is-shiatsu')
    expect(postPath(HE)).toBe('/he/blog/what-is-shiatsu-he')
    expect(postPath('x-y', 'he')).toBe('/he/blog/x-y')
    expect(parseBlogPath('/he/blog/abc')).toEqual({ slug: 'abc', lang: 'he' })
    expect(parseBlogPath('/blog/abc/')).toEqual({ slug: 'abc', lang: 'en' })
    expect(parseBlogPath('/blog')).toBeNull()
  })
  it('description: excerpt, else the article text, cut at a word', () => {
    expect(postDescription(EN)).toBe('A short introduction.')
    expect(postDescription({ content: '<p>Hello <strong>there</strong> &amp; welcome</p>' })).toBe('Hello there & welcome')
    const long = postDescription({ excerpt: 'word '.repeat(60) })
    expect(long.length).toBeLessThanOrEqual(160)
    expect(long.endsWith('…')).toBe(true)
    expect(htmlToText('<script>x()</script><p>a</p>')).toBe('a')
  })
})

describe('decidePost', () => {
  it('200 at its own address, 301 for the wrong language or capitals, 404 without a post', () => {
    expect(decidePost('what-is-shiatsu', 'en', EN)).toEqual({ status: 200 })
    expect(decidePost('what-is-shiatsu', 'he', EN)).toEqual({ status: 301, location: '/blog/what-is-shiatsu' })
    expect(decidePost('what-is-shiatsu-he', 'en', HE)).toEqual({ status: 301, location: '/he/blog/what-is-shiatsu-he' })
    expect(decidePost('What-Is-Shiatsu', 'en', EN)).toEqual({ status: 301, location: '/blog/what-is-shiatsu' })
    expect(decidePost('x', 'en', null)).toEqual({ status: 404 })
  })
})

describe('renderPostPage', () => {
  it('English post: lang, head tags replaced (not duplicated), hreflang pair, article in #root', () => {
    const html = renderPostPage(INDEX, EN)
    const doc = parse(html)
    expect(doc.documentElement.getAttribute('lang')).toBe('en')
    expect(doc.documentElement.getAttribute('dir')).toBe('ltr')
    expect(doc.querySelectorAll('title')).toHaveLength(1)
    expect(doc.title).toBe('What is shiatsu? | FitFlex')
    expect(doc.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(doc.querySelector('meta[name="description"]').content).toBe('A short introduction.')
    expect(doc.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(doc.querySelector('link[rel="canonical"]').href).toBe(`${SITE_URL}/blog/what-is-shiatsu`)
    expect(hreflangs(doc)).toEqual(['en /blog/what-is-shiatsu', 'he /he/blog/what-is-shiatsu-he', 'x-default /blog/what-is-shiatsu'])
    expect(doc.querySelectorAll('meta[property="og:title"]')).toHaveLength(1)
    expect(doc.querySelector('meta[property="og:type"]').content).toBe('article')
    expect(doc.querySelector('meta[property="article:published_time"]').content).toBe('2026-12-10T08:00:00.000Z')
    expect(doc.querySelector('meta[property="article:modified_time"]').content).toBe('2026-12-12T09:30:00.000Z')
    expect(doc.querySelector('meta[property="og:image"]').content).toBe('https://cdn.example/s.jpg')
    const root = doc.getElementById('root')
    expect(root.querySelector('h1').textContent).toBe('What is shiatsu?')
    expect(root.querySelector('.post-content h2').textContent).toBe('Origins')
    expect(root.querySelector('a[hreflang="he"]').getAttribute('href')).toBe('/he/blog/what-is-shiatsu-he')
    expect(root.querySelector('aside a').getAttribute('href')).toBe('/studios/laurence-berman')
    expect(root.querySelector('aside a').textContent).toBe('Laurence Berman')
    expect(html).toContain('<script type="module" src="/assets/app.js"></script>')
  })

  it('Hebrew post: rtl, Hebrew studio name and the Hebrew studio page', () => {
    const doc = parse(renderPostPage(INDEX, HE))
    expect(doc.documentElement.getAttribute('lang')).toBe('he')
    expect(doc.documentElement.getAttribute('dir')).toBe('rtl')
    expect(doc.querySelector('link[rel="canonical"]').href).toBe(`${SITE_URL}/he/blog/what-is-shiatsu-he`)
    expect(hreflangs(doc)).toEqual(['en /blog/what-is-shiatsu', 'he /he/blog/what-is-shiatsu-he', 'x-default /blog/what-is-shiatsu'])
    expect(doc.querySelector('meta[property="og:locale"]').content).toBe('he_IL')
    expect(doc.querySelector('aside a').getAttribute('href')).toBe('/he/studios/laurence-berman')
    expect(doc.querySelector('aside a').textContent).toBe('לורנס ברמן')
    expect(doc.querySelector('a[hreflang="en"]').textContent).toBe('Read in English')
  })

  it('no hreflang at all without a translation', () => {
    const doc = parse(renderPostPage(INDEX, SOLO))
    expect(hreflangs(doc)).toEqual([])
    expect(doc.querySelector('meta[property="og:locale:alternate"]')).toBeNull()
    expect(doc.querySelector('a[hreflang]')).toBeNull()
    expect(doc.querySelector('aside')).toBeNull()
    expect(doc.querySelector('meta[property="og:image"]')).toBeNull()
  })

  it('a translation in the same language, or with a bad slug, is ignored', () => {
    for (const translation of [{ slug: 'x-y', lang: 'en' }, { slug: '"><script>', lang: 'he' }, { slug: 'ok', lang: 'fr' }]) {
      const doc = parse(renderPostPage(INDEX, { ...SOLO, translation }))
      expect(hreflangs(doc)).toEqual([])
      expect(doc.querySelectorAll('script')).toHaveLength(2) // the JSON-LD + the app
    }
  })
})

describe('BlogPosting JSON-LD', () => {
  it('connects to the studio page through the same @id', () => {
    const ld = buildPostJsonLd(EN)
    expect(ld['@type']).toBe('BlogPosting')
    expect(ld['@id']).toBe(`${SITE_URL}/blog/what-is-shiatsu#article`)
    expect(ld.headline).toBe('What is shiatsu?')
    expect(ld.inLanguage).toBe('en')
    expect(ld.datePublished).toBe('2026-12-10T08:00:00.000Z')
    expect(ld.dateModified).toBe('2026-12-12T09:30:00.000Z')
    expect(ld.mainEntityOfPage).toEqual({ '@type': 'WebPage', '@id': postUrl(EN) })
    expect(ld.publisher).toMatchObject({ '@type': 'Organization', name: 'FitFlex', url: SITE_URL })
    expect(ld.author).toMatchObject({ '@type': 'LocalBusiness', '@id': studioId(STUDIO), name: 'Laurence Berman' })
    expect(ld.about).toEqual({ '@id': studioId(STUDIO) })
    // the studio page's own JSON-LD uses exactly this @id
    expect(studioJsonLd({ ...STUDIO, services: ['shiatsu'] }, 'en')['@id']).toBe(studioId(STUDIO))
    expect(studioJsonLd({ ...STUDIO, services: ['shiatsu'] }, 'he')['@id']).toBe(studioId(STUDIO))
    expect(ld.workTranslation).toEqual({ '@id': `${SITE_URL}/he/blog/what-is-shiatsu-he#article` })
    expect(ld.keywords).toBe('shiatsu, Jerusalem')
  })
  it('the translation points back with translationOfWork; Hebrew names', () => {
    const ld = buildPostJsonLd(HE)
    expect(ld.inLanguage).toBe('he')
    expect(ld.translationOfWork).toEqual({ '@id': `${SITE_URL}/blog/what-is-shiatsu#article` })
    expect(ld.workTranslation).toBeUndefined()
    expect(ld.author.name).toBe('לורנס ברמן')
    expect(ld.author.url).toBe(`${SITE_URL}/he/studios/laurence-berman`)
  })
  it('without a studio, FitFlex is the author', () => {
    const ld = buildPostJsonLd(SOLO)
    expect(ld.author['@type']).toBe('Organization')
    expect(ld.author.name).toBe('FitFlex')
    expect(ld.about).toBeUndefined()
  })
})

describe('hostile post fields are escaped (the article HTML is the backend\'s, sanitised)', () => {
  const EVIL = '</title><script>alert(1)</script>"><img src=x onerror=alert(2)>'
  const hostile = {
    ...EN, title: EVIL, excerpt: `${EVIL} </script><!-- $& $1`, author_name: EVIL,
    cover_image: 'javascript:alert(3)', tags: [EVIL],
    studio: { slug: 'laurence-berman', name: EVIL, name_he: EVIL },
  }
  for (const post of [hostile, { ...hostile, lang: 'he', translation_of: 1, translation: { slug: 'what-is-shiatsu', lang: 'en' } }]) {
    it(`${post.lang}: no new elements, JSON-LD parses back to the exact text`, () => {
      const html = renderPostPage(INDEX, post)
      const doc = parse(html)
      expect(doc.querySelectorAll('script')).toHaveLength(2)
      expect(doc.querySelectorAll('img')).toHaveLength(0)
      expect(doc.querySelectorAll('title')).toHaveLength(1)
      expect(doc.title).toBe(`${EVIL} | FitFlex`)
      expect(doc.getElementById('root').querySelector('h1').textContent).toBe(EVIL)
      expect(doc.querySelector('meta[property="og:image"]')).toBeNull()
      const raw = doc.querySelector('script[type="application/ld+json"]').textContent
      expect(raw).not.toMatch(/[<>]/)
      const ld = JSON.parse(raw)
      expect(ld.headline).toBe(EVIL.slice(0, 110))
      expect(ld.author.name).toBe(EVIL)
      expect(ld.image).toBeUndefined()
      expect(html).toContain('$&amp; $1') // replacement patterns stay literal
    })
  }
})

// ---------- the function ----------

function fakeRes() {
  return {
    statusCode: 200, headers: {}, body: undefined,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v },
    end(b) { this.body = b ?? '' },
  }
}
const API = 'https://api.test/api'
function fakeFetch({ posts = { 'what-is-shiatsu': EN, 'what-is-shiatsu-he': HE }, apiDown = false, slow = false } = {}) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push(url)
    if (url.endsWith('/index.html')) return { ok: true, status: 200, text: async () => INDEX }
    if (apiDown) throw new TypeError('fetch failed')
    if (slow) return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))
    const m = /\/blog\/([^/]+)$/.exec(url)
    const p = m && posts[decodeURIComponent(m[1])]
    return p ? { ok: true, status: 200, json: async () => ({ post: p }) } : { ok: false, status: 404, json: async () => ({ error: 'Post not found' }) }
  }
  fn.calls = calls
  return fn
}
let savedApi
beforeEach(() => { savedApi = process.env.VITE_API_URL; process.env.VITE_API_URL = API; process.env.VERCEL_URL = 'www.example.app'; resetIndexCache() })
afterEach(() => { process.env.VITE_API_URL = savedApi; delete process.env.VERCEL_URL })
async function get(url, fetchImpl, extra = {}) {
  const res = fakeRes()
  await blogPage({ url, headers: { host: 'www.example.app' } }, res, { fetchImpl, ...extra })
  return res
}

describe('api/blog-page', () => {
  it('200 with the article and a long edge cache, in both languages', async () => {
    const en = await get('/api/blog-page?slug=what-is-shiatsu&lang=en', fakeFetch())
    expect(en.statusCode).toBe(200)
    expect(en.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(en.headers['cache-control']).toBe(CACHE_OK)
    expect(en.body).toContain('<h1>What is shiatsu?</h1>')
    const he = await get('/api/blog-page?slug=what-is-shiatsu-he&lang=he', fakeFetch())
    expect(he.statusCode).toBe(200)
    expect(he.body).toContain('<html lang="he" dir="rtl">')
  })
  it('301 to the post\'s own language and lowercase address', async () => {
    const a = await get('/api/blog-page?slug=what-is-shiatsu-he&lang=en', fakeFetch())
    expect(a.statusCode).toBe(301)
    expect(a.headers.location).toBe('/he/blog/what-is-shiatsu-he')
    const b = await get('/api/blog-page?slug=what-is-shiatsu&lang=he', fakeFetch())
    expect(b.headers.location).toBe('/blog/what-is-shiatsu')
    const c = await get('/api/blog-page?slug=What-Is-Shiatsu&lang=en', fakeFetch())
    expect(c.statusCode).toBe(301)
    expect(c.headers.location).toBe('/blog/what-is-shiatsu')
  })
  it('unknown post → 404 noindex; invalid slug → 404 without calling the API', async () => {
    const f = fakeFetch()
    const r = await get('/api/blog-page?slug=nope&lang=en', f)
    expect(r.statusCode).toBe(404)
    expect(r.headers['x-robots-tag']).toBe('noindex')
    expect(r.body).toContain('<meta name="robots" content="noindex" />')
    const f2 = fakeFetch()
    for (const bad of ['', '%3Cscript%3E', 'a'.repeat(101), '..%2F..%2Fetc', 'שיאצו']) {
      const x = await get(`/api/blog-page?slug=${bad}&lang=en`, f2)
      expect(x.statusCode, bad).toBe(404)
    }
    expect(f2.calls.filter((u) => u.startsWith(API))).toEqual([])
  })
  it('API down or too slow → the plain app with 200 and a short cache', async () => {
    const down = await get('/api/blog-page?slug=what-is-shiatsu&lang=en', fakeFetch({ apiDown: true }))
    expect(down.statusCode).toBe(200)
    expect(down.headers['cache-control']).toBe(CACHE_SHORT)
    expect(down.body).toBe(INDEX)
    const t0 = Date.now()
    const slow = await get('/api/blog-page?slug=what-is-shiatsu&lang=en', fakeFetch({ slow: true }), { timeoutMs: 50 })
    expect(slow.statusCode).toBe(200)
    expect(Date.now() - t0).toBeLessThan(2000)
    delete process.env.VITE_API_URL
    const none = await get('/api/blog-page?slug=what-is-shiatsu&lang=en', fakeFetch())
    expect(none.statusCode).toBe(200)
    expect(none.headers['cache-control']).toBe(CACHE_SHORT)
  })
})

// ---------- one studio's blog ----------
import { renderStudioBlogPage, buildStudioBlogJsonLd, decideStudioBlog } from './blogHtml.js'
import { studioBlogPath, studioBlogTitle } from '../../src/utils/blogPage.js'

describe('studio blog pages', () => {
  it('addresses and titles', () => {
    expect(studioBlogPath(STUDIO, 'en')).toBe('/studios/laurence-berman/blog')
    expect(studioBlogPath('laurence-berman', 'he')).toBe('/he/studios/laurence-berman/blog')
    expect(studioBlogTitle(STUDIO, 'en')).toBe("Laurence Berman's blog")
    expect(studioBlogTitle(STUDIO, 'he')).toBe('הבלוג של לורנס ברמן')
    expect(studioBlogTitle({ name: "Naomie's Studios" }, 'en')).toBe("Naomie's Studios' blog")
    expect(studioBlogTitle({ name: 'Yoga Place' }, 'he')).toBe('הבלוג של Yoga Place') // no Hebrew name: English
  })
  it('decide: own address 200, old/odd address 301, no studio 404', () => {
    expect(decideStudioBlog('laurence-berman', STUDIO).status).toBe(200)
    expect(decideStudioBlog('Laurence-Berman', STUDIO).status).toBe(301)
    expect(decideStudioBlog('2', STUDIO).status).toBe(301)
    expect(decideStudioBlog('x', null).status).toBe(404)
  })
  it('renders the list in the page language, with Blog JSON-LD pointing at the studio', () => {
    const doc = parse(renderStudioBlogPage(INDEX, STUDIO, [EN, HE, SOLO], 'he'))
    expect(doc.documentElement.getAttribute('lang')).toBe('he')
    expect(doc.documentElement.getAttribute('dir')).toBe('rtl')
    expect(doc.title).toBe('הבלוג של לורנס ברמן | FitFlex')
    expect(doc.querySelector('link[rel="canonical"]').href).toBe(`${SITE_URL}/he/studios/laurence-berman/blog`)
    expect(hreflangs(doc)).toEqual([
      'en /studios/laurence-berman/blog', 'he /he/studios/laurence-berman/blog', 'x-default /studios/laurence-berman/blog',
    ])
    expect(doc.querySelector('h1').textContent).toBe('הבלוג של לורנס ברמן')
    expect([...doc.querySelectorAll('#root li a')].map(a => a.getAttribute('href'))).toEqual(['/he/blog/what-is-shiatsu-he'])
    expect(doc.querySelector('#root a').getAttribute('href')).toBe('/he/studios/laurence-berman')
    const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)
    expect(ld['@type']).toBe('Blog')
    expect(ld.author['@id']).toBe(studioJsonLd(STUDIO, 'en')['@id'])
    expect(ld.blogPost.map(p => p.url)).toEqual([`${SITE_URL}/he/blog/what-is-shiatsu-he`])
    expect(buildStudioBlogJsonLd(STUDIO, [EN], 'en').blogPost[0]['@id']).toBe(`${postUrl(EN)}#article`)
  })
  it('escapes hostile studio names and post titles', () => {
    const evil = { slug: 'evil', name: '</title><script>alert(1)</script>', name_he: '"><img src=x onerror=alert(2)>' }
    const post = { ...SOLO, lang: 'he', title: '<script>alert(3)</script>', excerpt: '<b onmouseover=x>' }
    for (const lang of ['en', 'he']) {
      const html = renderStudioBlogPage(INDEX, evil, [post], lang)
      expect(html).not.toMatch(/<script>alert|<img src=x|<b onmouseover/)
    }
  })
})

function studioFetch({ studio = STUDIO, posts = [EN, HE], listDown = false } = {}) {
  const fn = async (url) => {
    fn.calls.push(url)
    if (url.endsWith('/index.html')) return { ok: true, status: 200, text: async () => INDEX }
    const sp = /\/studio-pages\/([^/?]+)$/.exec(url)
    if (sp) {
      const k = decodeURIComponent(sp[1])
      return studio && (k === studio.slug || k === '2') ? { ok: true, status: 200, json: async () => ({ studio }) }
        : { ok: false, status: 404, json: async () => ({}) }
    }
    if (/\/blog\?/.test(url)) {
      if (listDown) throw new TypeError('fetch failed')
      const lang = new URL(url).searchParams.get('lang')
      return { ok: true, status: 200, json: async () => ({ posts: posts.filter(p => p.lang === lang) }) }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  }
  fn.calls = []
  return fn
}

describe('api/blog-page?studio=', () => {
  it('200 with the studio\'s posts; 301 from an old address; 404 unknown or invalid', async () => {
    const ok = await get('/api/blog-page?studio=laurence-berman&lang=en', studioFetch())
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe(CACHE_OK)
    expect(ok.body).toContain("<h1>Laurence Berman&#39;s blog</h1>")
    expect(ok.body).toContain('href="/blog/what-is-shiatsu"')
    const moved = await get('/api/blog-page?studio=2&lang=he', studioFetch())
    expect(moved.statusCode).toBe(301)
    expect(moved.headers.location).toBe('/he/studios/laurence-berman/blog')
    const missing = await get('/api/blog-page?studio=nobody&lang=en', studioFetch())
    expect(missing.statusCode).toBe(404)
    expect(missing.headers['x-robots-tag']).toBe('noindex')
    const f = studioFetch()
    const bad = await get('/api/blog-page?studio=%3Cscript%3E&lang=en', f)
    expect(bad.statusCode).toBe(404)
    expect(f.calls.filter(u => u.startsWith(API))).toEqual([])
  })
  it('post list unavailable → the page without posts, short cache', async () => {
    const r = await get('/api/blog-page?studio=laurence-berman&lang=en', studioFetch({ listDown: true }))
    expect(r.statusCode).toBe(200)
    expect(r.headers['cache-control']).toBe(CACHE_SHORT)
    expect(r.body).not.toContain('<li>')
  })
})
