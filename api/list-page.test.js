// @vitest-environment node
// /studios, /pricing, /blog and /he/blog with the site's real index.html.
import { describe, it, expect, beforeEach } from 'vitest'
import fs from 'node:fs'
import { JSDOM } from 'jsdom'
import handler from './list-page.js'
import { CACHE_OK, CACHE_SHORT } from './studio-page.js'
import { resetIndexCache } from './_lib/fetching.js'
import { SITE_URL } from '../src/utils/studioPage.js'

const INDEX = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const HOME = new JSDOM(INDEX).window.document

async function get(query, { up = true } = {}) {
  const calls = []
  const fetchImpl = async (url) => { calls.push(url); return { ok: up, status: up ? 200 : 502, text: async () => INDEX } }
  const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v }, end(b) { this.body = b } }
  await handler({ url: `/api/list-page?${query}`, headers: { host: 'localhost:3000' } }, res, { fetchImpl })
  return { ...res, calls, doc: new JSDOM(res.body).window.document }
}
const only = (doc, selector) => {
  const found = doc.querySelectorAll(selector)
  expect(found, selector).toHaveLength(1)
  return found[0]
}

beforeEach(() => resetIndexCache())

describe('api/list-page', () => {
  it.each([
    ['list=studios&lang=en', '/studios', 'Find a Fitness Studio — FitFlex', 'en'],
    ['list=pricing&lang=en', '/pricing', 'Class Credits — FitFlex', 'en'],
    ['list=blog&lang=en', '/blog', 'FitFlex Blog', 'en'],
    ['list=blog&lang=he', '/he/blog', 'הבלוג של FitFlex | FitFlex', 'he'],
  ])('%s → one title, description and canonical, all its own', async (query, path, title, lang) => {
    const { statusCode, headers, doc, calls } = await get(query)
    expect(statusCode).toBe(200)
    expect(headers['cache-control']).toBe(CACHE_OK)
    expect(only(doc, 'title').textContent).toBe(title)
    expect(only(doc, 'link[rel="canonical"]').getAttribute('href')).toBe(SITE_URL + path)
    expect(only(doc, 'meta[property="og:url"]').content).toBe(SITE_URL + path)
    const description = only(doc, 'meta[name="description"]').content
    expect(description).not.toBe(HOME.querySelector('meta[name="description"]').content)
    expect(description.length).toBeLessThanOrEqual(160)
    expect(doc.documentElement.lang).toBe(lang)
    expect(doc.querySelectorAll('link[hreflang]')).toHaveLength(path.endsWith('/blog') ? 3 : 0)
    // Still the app, with its icons, and the backend is never asked.
    expect(only(doc, '#root').innerHTML).toBe('')
    expect(doc.querySelector('script[type="module"]')).not.toBeNull()
    expect(doc.querySelectorAll('link[rel="icon"]')).toHaveLength(2)
    expect(calls).toEqual(['http://localhost:3000/index.html'])
  })

  it('app shell unreachable → a short cache', async () => {
    const { statusCode, headers } = await get('list=studios&lang=en', { up: false })
    expect(statusCode).toBe(200)
    expect(headers['cache-control']).toBe(CACHE_SHORT)
  })

  it.each(['', 'list=nope', 'list=constructor'])('unknown page %j → 404, noindex', async (query) => {
    const { statusCode, headers } = await get(query)
    expect(statusCode).toBe(404)
    expect(headers['x-robots-tag']).toBe('noindex')
  })
})
