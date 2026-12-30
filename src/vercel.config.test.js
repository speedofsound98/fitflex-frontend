// Vercel config check. Vercel serves real files first (filesystem), then applies
// `rewrites` in order, so:
//  - studio pages must hit the crawler-readable function before the SPA catch-all,
//  - every other deep link (opened directly, refreshed, or returned to by Garmin's OAuth
//    redirect) must be served index.html, or the SPA 404s before React Router runs,
//  - /sitemap.xml must reach its function, so no static public/sitemap.xml may exist.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { SITE_URL } from './utils/studioPage'
import { STATIC_PAGES } from '../api/sitemap.js'

const root = path.resolve(__dirname, '..')
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'))
const mainJsx = fs.readFileSync(path.join(root, 'src', 'main.jsx'), 'utf8')

// Vercel `source` patterns are path-to-regexp: `:name` is one segment, `( … )` is raw regex.
function toRegExp(source) {
  let out = ''
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (c === '(') {
      let depth = 0, j = i
      for (; j < source.length; j++) {
        if (source[j] === '(') depth++
        else if (source[j] === ')' && --depth === 0) break
      }
      out += source.slice(i, j + 1)
      i = j
    } else if (c === ':' && /\w/.test(source[i + 1] || '')) {
      while (/\w/.test(source[i + 1] || '')) i++
      out += '([^/]+)'
    } else {
      out += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${out}$`)
}
const rewriteFor = (p) => (cfg.rewrites || []).find((r) => toRegExp(r.source).test(p))
// The destination with :params filled in from the matched path.
function destinationFor(p) {
  const r = rewriteFor(p)
  if (!r) return null
  const names = [...r.source.matchAll(/:(\w+)/g)].map((m) => m[1])
  const values = toRegExp(r.source).exec(p).slice(1)
  return names.reduce((d, n, i) => d.split(`:${n}`).join(values[i]), r.destination)
}

const DEEP_LINKS = [
  '/running', '/running/', '/running/log', '/running/devices', '/running/people', '/running/u/42',
  '/running/devices/callback', '/running/devices/callback?code=abc&state=xyz',
  '/dashboard', '/groups', '/messages', '/studio', '/studio/settings',
]

describe('vercel.json', () => {
  it('rewrites every SPA deep link to /index.html', () => {
    for (const link of DEEP_LINKS) {
      const p = link.split('?')[0]
      expect(destinationFor(p), p).toBe('/index.html')
    }
  })

  it('sends studio pages in both languages to the crawler-readable function', () => {
    expect(destinationFor('/studios/laurence-berman')).toBe('/api/studio-page?key=laurence-berman&lang=en')
    expect(destinationFor('/he/studios/laurence-berman')).toBe('/api/studio-page?key=laurence-berman&lang=he')
    expect(destinationFor('/studios/42')).toBe('/api/studio-page?key=42&lang=en')
    // …and before the catch-all, or they would never reach it.
    const idx = (src) => cfg.rewrites.findIndex((r) => r.source === src)
    const catchAll = cfg.rewrites.findIndex((r) => r.destination === '/index.html')
    expect(idx('/studios/:key')).toBeGreaterThanOrEqual(0)
    expect(idx('/studios/:key')).toBeLessThan(catchAll)
    expect(idx('/he/studios/:key')).toBeLessThan(catchAll)
  })

  it('sends blog posts in both languages to the crawler-readable function, before the catch-all', () => {
    expect(destinationFor('/blog/what-is-shiatsu')).toBe('/api/blog-page?slug=what-is-shiatsu&lang=en')
    expect(destinationFor('/he/blog/what-is-shiatsu-he')).toBe('/api/blog-page?slug=what-is-shiatsu-he&lang=he')
    expect(destinationFor('/studios/laurence-berman/blog')).toBe('/api/blog-page?studio=laurence-berman&lang=en')
    expect(destinationFor('/he/studios/laurence-berman/blog')).toBe('/api/blog-page?studio=laurence-berman&lang=he')
    expect(destinationFor('/studios/laurence-berman')).toBe('/api/studio-page?key=laurence-berman&lang=en')
    expect(destinationFor('/api/blog-page')).toBeNull()
    expect(fs.existsSync(path.join(root, 'api', 'blog-page.js'))).toBe(true)
    const idx = (src) => cfg.rewrites.findIndex((r) => r.source === src)
    const catchAll = cfg.rewrites.findIndex((r) => r.destination === '/index.html')
    expect(idx('/blog/:slug')).toBeGreaterThan(-1)
    expect(idx('/blog/:slug')).toBeLessThan(catchAll)
    expect(idx('/he/blog/:slug')).toBeLessThan(catchAll)
  })

  it('sends every list page in the sitemap to the function that gives it its own title and canonical', () => {
    expect(destinationFor('/studios')).toBe('/api/list-page?list=studios&lang=en')
    expect(destinationFor('/pricing')).toBe('/api/list-page?list=pricing&lang=en')
    expect(destinationFor('/blog')).toBe('/api/list-page?list=blog&lang=en')
    expect(destinationFor('/he/blog')).toBe('/api/list-page?list=blog&lang=he')
    expect(destinationFor('/privacy')).toBe('/api/list-page?list=privacy&lang=en')
    expect(destinationFor('/he/privacy')).toBe('/api/list-page?list=privacy&lang=he')
    // index.html has the home page's canonical, so only the home page may be served from it.
    for (const { loc } of STATIC_PAGES) {
      if (loc !== '/') expect(destinationFor(loc), loc).toMatch(/^\/api\//)
    }
  })

  it('serves the sitemap from its function, and never sends /api/* to the SPA', () => {
    expect(destinationFor('/sitemap.xml')).toBe('/api/sitemap')
    expect(fs.existsSync(path.join(root, 'public', 'sitemap.xml'))).toBe(false)
    expect(destinationFor('/api/studio-page')).toBeNull()
    expect(fs.existsSync(path.join(root, 'api', 'studio-page.js'))).toBe(true)
    expect(fs.existsSync(path.join(root, 'api', 'sitemap.js'))).toBe(true)
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
    expect(pkg.scripts.prebuild).toBeUndefined()
  })

  it('has no redirects that would drop the OAuth ?code&state', () => {
    for (const r of cfg.redirects || []) {
      expect(toRegExp(r.source).test('/running/devices/callback'), `redirect ${r.source}`).toBe(false)
    }
    expect(cfg.cleanUrls ?? false).toBe(false)
    expect(cfg.trailingSlash).toBeUndefined()
  })

  it('the deep links are real routes in the app', () => {
    expect(mainJsx).toMatch(/path="\/running"/)
    expect(mainJsx).toMatch(/path="log"/)
    expect(mainJsx).toMatch(/path="devices"/)
    expect(mainJsx).toMatch(/path="devices\/callback"/)
    expect(mainJsx).toMatch(/path="people"/)
    expect(mainJsx).toMatch(/path="u\/:id"/)
    expect(mainJsx).toMatch(/path="\/studios\/:key"/)
    expect(mainJsx).toMatch(/path="\/he\/studios\/:key"/)
  })

  it('robots.txt is plain text, points at the sitemap, and leaves studio pages open', () => {
    const robots = fs.readFileSync(path.join(root, 'public', 'robots.txt'), 'utf8')
    const typed = Object.fromEntries((cfg.headers || []).map((h) => [h.source, h.headers.find((x) => x.key === 'Content-Type')?.value]))
    expect(typed['/robots.txt']).toMatch(/text\/plain/)
    // Same domain as the site constant (robots.txt is static, so it can't read it).
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
    // Google's matching: a rule is a prefix, `*` any run of characters, a final `$` the end.
    const rules = robots.split('\n').map((l) => /^Disallow:\s*(\S+)/.exec(l)?.[1]).filter(Boolean)
    const blocked = (p) => rules.some((r) => {
      const re = r.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
      return new RegExp(`^${re.endsWith('$') ? re : `${re}`}`).test(p)
    })
    for (const open of ['/', '/studios', '/studios/laurence-berman', '/he/studios/laurence-berman', '/blog/x', '/pricing']) {
      expect(blocked(open), open).toBe(false)
    }
    for (const closed of ['/studio', '/studio/settings', '/dashboard', '/admin', '/running/log']) {
      expect(blocked(closed), closed).toBe(true)
    }
  })

  it('the pattern matcher used here is sound', () => {
    expect(toRegExp('/(.*)').test('/running/devices/callback')).toBe(true)
    expect(toRegExp('/api/(.*)').test('/running')).toBe(false)
    expect(toRegExp('/blog/:slug').test('/blog/x')).toBe(true)
    expect(toRegExp('/blog/:slug').test('/blog/x/y')).toBe(false)
    expect(toRegExp('/((?!api/).*)').test('/api/sitemap')).toBe(false)
    expect(toRegExp('/((?!api/).*)').test('/apis')).toBe(true)
  })
})
