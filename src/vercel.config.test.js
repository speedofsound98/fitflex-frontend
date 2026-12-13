// Vercel config check: deep links (opened directly, refreshed, or returned to by Garmin's OAuth
// redirect) must be served index.html, or the SPA 404s before React Router ever runs.
// Vercel serves real files first (filesystem), then applies `rewrites` in order.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(__dirname, '..')
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'))
const mainJsx = fs.readFileSync(path.join(root, 'src', 'main.jsx'), 'utf8')

// Vercel `source` patterns are path-to-regexp; this config only uses literal paths and "(.*)" groups.
function toRegExp(source) {
  // Swap the pattern tokens out, escape everything else, then put the tokens back as regex.
  const ANY = '__ANY__', SEG = '__SEG__'
  const marked = source.replace(/\(\.\*\)/g, ANY).replace(/:\w+\*/g, ANY).replace(/:\w+/g, SEG)
  const escaped = marked.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped.split(ANY).join('(.*)').split(SEG).join('([^/]+)')}$`)
}
const rewriteFor = (p) => (cfg.rewrites || []).find((r) => toRegExp(r.source).test(p))

const DEEP_LINKS = [
  '/running', '/running/', '/running/log', '/running/devices',
  '/running/devices/callback', '/running/devices/callback?code=abc&state=xyz',
  '/dashboard', '/studios/42', '/blog/some-post', '/messages',
]

describe('vercel.json', () => {
  it('rewrites every SPA deep link to /index.html', () => {
    for (const link of DEEP_LINKS) {
      const p = link.split('?')[0]
      const r = rewriteFor(p)
      expect(r, `no rewrite for ${p}`).toBeTruthy()
      expect(r.destination, p).toBe('/index.html')
    }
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
  })

  it('static files Vercel must serve as-is exist (served before rewrites)', () => {
    for (const f of ['robots.txt', 'sitemap.xml']) expect(fs.existsSync(path.join(root, 'public', f)), f).toBe(true)
    // and their explicit content types are configured
    const typed = Object.fromEntries((cfg.headers || []).map((h) => [h.source, h.headers.find((x) => x.key === 'Content-Type')?.value]))
    expect(typed['/sitemap.xml']).toMatch(/xml/)
    expect(typed['/robots.txt']).toMatch(/text\/plain/)
  })

  it('the pattern matcher used here is sound', () => {
    expect(toRegExp('/(.*)').test('/running/devices/callback')).toBe(true)
    expect(toRegExp('/api/(.*)').test('/running')).toBe(false)
    expect(toRegExp('/blog/:slug').test('/blog/x')).toBe(true)
  })
})
