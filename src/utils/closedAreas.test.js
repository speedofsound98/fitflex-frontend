import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  parseAreas, stitchRings, overpassFailed, insideRing, insideArea, areasToAvoid, crossings, nudgeOut, excludeBudget,
  spotArea, fetchClosedAreas, _clearCache, ringBox, closedAreasNear, localClosedAreas,
} from './closedAreas'
import { heatIndex, suggestRoutes, loopStops } from './routeSuggest'
import { haversine } from './routeModel'

// A 600 m × 600 m "campus" square just north-east of the start.
const START = [31.7745, 35.2040]
const sq = (lat, lng, m) => {
  const dy = m / 110540, dx = m / (111320 * Math.cos(lat * Math.PI / 180))
  return [[lat, lng], [lat, lng + dx], [lat + dy, lng + dx], [lat + dy, lng], [lat, lng]]
}
const CAMPUS_RING = sq(START[0] + 0.002, START[1] + 0.002, 600)
const geom = (ring) => ring.map(([lat, lon]) => ({ lat, lon }))
const campusEl = { type: 'way', id: 1, tags: { amenity: 'university', name: 'Campus' }, geometry: geom(CAMPUS_RING) }
const CAMPUS = parseAreas({ elements: [campusEl] })[0]

describe('reading OpenStreetMap areas', () => {
  it('keeps closed ways of the right kinds, with name, ring and box', () => {
    const areas = parseAreas({ elements: [
      campusEl,
      { type: 'way', id: 2, tags: { landuse: 'military' }, geometry: geom(sq(31.8, 35.2, 300)) },
      { type: 'way', id: 3, tags: { access: 'private', landuse: 'residential' }, geometry: geom(sq(31.81, 35.2, 100)) },
      { type: 'way', id: 4, tags: { amenity: 'cafe' }, geometry: geom(sq(31.82, 35.2, 50)) },          // not closed to runners
      { type: 'way', id: 5, tags: { amenity: 'school' }, geometry: geom(sq(31.83, 35.2, 50).slice(0, 3)) }, // not a closed ring
      { type: 'way', id: 6, tags: { amenity: 'school' }, geometry: [{ lat: 'x', lon: 1 }] },
    ] })
    expect(areas.map(a => a.kind)).toEqual(['university', 'military', 'private'])
    expect(areas[0]).toMatchObject({ id: 'way/1', name: 'Campus' })
    expect(areas[0].box).toEqual(ringBox(CAMPUS_RING))
    expect(parseAreas(null)).toEqual([])
  })

  it('stitches a multipolygon relation’s outer ways in any order and direction', () => {
    const r = sq(31.8, 35.2, 400)
    const segs = [r.slice(2, 5), r.slice(0, 2).reverse(), r.slice(1, 3)] // shuffled, one reversed
    const rings = stitchRings(segs)
    expect(rings).toHaveLength(1)
    expect(rings[0][0]).toEqual(rings[0].at(-1))
    expect(rings[0]).toHaveLength(5)
    const rel = { type: 'relation', id: 9, tags: { amenity: 'hospital' }, members: [
      ...segs.map(s => ({ type: 'way', role: 'outer', geometry: geom(s) })),
      { type: 'way', role: 'inner', geometry: geom(sq(31.801, 35.201, 50)) },
    ] }
    expect(parseAreas({ elements: [rel] })).toHaveLength(1)
    expect(stitchRings([r.slice(0, 3)])).toEqual([]) // can't close → dropped
  })

  it('treats refusals and timeouts as failures, not as "no areas"', () => {
    expect(overpassFailed({ error: 'Your queries are permanently banned…' })).toBe(true)
    expect(overpassFailed({ elements: [], remark: 'runtime error: Query timed out' })).toBe(true)
    expect(overpassFailed('nope')).toBe(true)
    expect(overpassFailed({ elements: [] })).toBe(false)
  })
})

describe('fetching (from the browser)', () => {
  const realFetch = globalThis.fetch
  afterEach(() => { globalThis.fetch = realFetch; _clearCache() })
  const reply = (body) => Promise.resolve({ ok: true, text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)) })

  it('falls back to the mirror when the main server refuses, sends no cookies, and caches', async () => {
    globalThis.fetch = vi.fn()
      .mockImplementationOnce(() => reply({ error: 'banned' }))
      .mockImplementationOnce(() => reply({ elements: [campusEl] }))
    const a = await fetchClosedAreas(START, 3000)
    expect(a).toHaveLength(1)
    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
    expect(globalThis.fetch.mock.calls[0][1].credentials).toBe('omit')
    expect(await fetchClosedAreas(START, 3000)).toBe(a) // cached: no third call
    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
  })

  it('throws when every server fails (the page then says so and suggests without it)', async () => {
    globalThis.fetch = vi.fn(() => reply('<html>busy</html>'))
    await expect(fetchClosedAreas(START, 3000)).rejects.toThrow()
  })
})

describe('geometry', () => {
  it('point in area', () => {
    expect(insideRing([START[0] + 0.004, START[1] + 0.005], CAMPUS_RING)).toBe(true)
    expect(insideArea(START, CAMPUS)).toBe(false)
  })

  it('avoids areas unless your start is inside one or you have run through it; your spots always count', () => {
    const inside = [START[0] + 0.004, START[1] + 0.005]
    const spot = spotArea({ id: 3, lat: 31.79, lng: 35.21, radius_m: 40 })
    expect(areasToAvoid([CAMPUS, spot], { start: START })).toHaveLength(2)
    expect(areasToAvoid([CAMPUS, spot], { start: inside })).toEqual([spot])
    // a heatmap with 3 cells inside the campus: you've run there, so it's open to you
    const cell = { lat: 0.00025, lng: 0.0003 }
    const cells = [0, 1, 2].map(i => [Math.floor((inside[0] + i * 0.0005) / cell.lat), Math.floor(inside[1] / cell.lng), 2])
    expect(areasToAvoid([CAMPUS, spot], { start: START, heat: heatIndex({ cell, cells }) })).toEqual([spot])
    expect(areasToAvoid([CAMPUS], { start: START, heat: heatIndex({ cell, cells: cells.slice(0, 2) }) })).toEqual([CAMPUS])
  })

  it('measures how far a path runs inside avoided areas', () => {
    const lat = START[0] + 0.0047 // through the middle, west → east, 1 km
    const path = [[lat, START[1]], [lat, START[1] + 0.0106]]
    const x = crossings(path, [CAMPUS])
    expect(x.metres).toBeGreaterThan(550)
    expect(x.metres).toBeLessThan(650)
    expect(x.areas[0].area).toBe(CAMPUS)
    expect(crossings([START, [START[0] - 0.01, START[1]]], [CAMPUS]).metres).toBe(0)
  })

  it('nudges a stop out of an area, away from its centre', () => {
    const p = [START[0] + 0.0045, START[1] + 0.0065]
    const q = nudgeOut(p, [CAMPUS])
    expect(insideArea(q, CAMPUS)).toBe(false)
    expect(haversine(p, q)).toBeLessThan(500)
    expect(nudgeOut(START, [CAMPUS])).toBe(START)
  })

  it('fits what to go around into the routing server’s limits (≤ 100 vertices, ≤ 10 km outline)', () => {
    const big = Array.from({ length: 30 }, (_, i) => ({ area: parseAreas({ elements: [{ ...campusEl, id: i, geometry: geom(sq(31.7 + i * 0.01, 35.2, 900)) }] })[0], m: 100 }))
    const ex = excludeBudget(big)
    const verts = ex.reduce((s, r) => s + r.length, 0)
    expect(verts).toBeLessThanOrEqual(100)
    let per = 0
    for (const r of ex) for (let i = 1; i < r.length; i++) per += haversine([r[i - 1][1], r[i - 1][0]], [r[i][1], r[i][0]])
    expect(per).toBeLessThanOrEqual(10000)
    expect(ex.length).toBeGreaterThan(0)
    expect(Math.abs(ex[0][0][0] - 35.2)).toBeLessThan(0.01) // lon first
  })

  it('a spot is a small closed octagon around the point', () => {
    const s = spotArea({ id: 1, lat: 31.79, lng: 35.21, radius_m: 40, note: 'Locked gate' })
    expect(s.ring).toHaveLength(9)
    expect(s.ring[0]).toEqual(s.ring[8])
    expect(insideArea([31.79, 35.21], s)).toBe(true)
    expect(insideArea([31.7905, 35.21], s)).toBe(false) // ~55 m away
    expect(s).toMatchObject({ kind: 'spot', name: 'Locked gate', spotId: 1 })
  })
})

describe('suggestions avoid closed areas', () => {
  // Fake router: straight lines, unless told to go around an area, then it hugs the area's box.
  const densify = (a, b) => Array.from({ length: 41 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 40, a[1] + (b[1] - a[1]) * k / 40])
  const router = (stops, { exclude } = {}) => Promise.resolve(stops.slice(1).map((b, i) => {
    const a = stops[i]
    if (!exclude?.length) return densify(a, b)
    const leg = densify(a, b)
    const out = leg.map(p => (insideArea(p, CAMPUS) ? [CAMPUS.box[0] - 0.0003, p[1]] : p)) // pushed out south
    return out
  }))

  it('routes that cross the campus are fixed or sink below ones that don’t', async () => {
    const plain = await suggestRoutes({ start: START, target: 5000, route: router, loopShare: 1 })
    expect(plain.some(c => crossings(c.geometry, [CAMPUS]).metres > 30)).toBe(true) // north-east loops cross it
    const avoided = await suggestRoutes({ start: START, target: 5000, route: router, loopShare: 1, avoid: [CAMPUS] })
    expect(avoided.length).toBeGreaterThan(0)
    for (const c of avoided) expect(crossings(c.geometry, [CAMPUS]).metres).toBeLessThanOrEqual(30)
  })

  it('no loop stop is placed inside an avoided area', async () => {
    const seen = []
    const spy = (stops, o) => { seen.push(...stops.slice(1, -1)); return router(stops, o) }
    await suggestRoutes({ start: START, target: 5000, route: spy, loopShare: 1, avoid: [CAMPUS] })
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every(p => !insideArea(p, CAMPUS))).toBe(true)
    // sanity: without avoiding, some stop would have been inside
    expect([0, 45, 90].some(b => loopStops(START, 5000, b).some(p => insideArea(p, CAMPUS)))).toBe(true)
  })
})

describe('prebuilt tiles (Israel)', () => {
  const realFetch = globalThis.fetch
  afterEach(() => { globalThis.fetch = realFetch; _clearCache() })
  const json = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) })
  const campusTile = { v: 1, areas: [{ k: 'university', n: 'Campus', r: CAMPUS_RING }, { k: 'school', r: sq(40, 40, 100) }] }
  const ty = Math.floor(CAMPUS_RING[0][0] / 0.1), tx = Math.floor(CAMPUS_RING[0][1] / 0.1)
  const index = { v: 1, tile: 0.1, bounds: [29.4, 34.2, 33.4, 35.9], tiles: [`${ty}_${tx}`] }

  it('uses the tiles inside their bounds: only nearby areas, each once, no third-party call', async () => {
    globalThis.fetch = vi.fn((url) => (url.endsWith('index.json') ? json(index) : url.endsWith(`${ty}_${tx}.json`) ? json(campusTile) : Promise.resolve({ ok: false })))
    const { areas, source } = await closedAreasNear(START, 2000)
    expect(source).toBe('tiles')
    expect(areas.map(a => a.name)).toEqual(['Campus']) // the far-away school is filtered out
    expect(globalThis.fetch.mock.calls.every(([u]) => u.startsWith('/closed-areas/'))).toBe(true)
    await closedAreasNear(START, 2000)
    expect(globalThis.fetch.mock.calls.filter(([u]) => u.endsWith(`${ty}_${tx}.json`))).toHaveLength(1) // cached
  })

  it('a place inside the bounds with no tile simply has no closed areas', async () => {
    globalThis.fetch = vi.fn((url) => (url.endsWith('index.json') ? json({ ...index, tiles: [] }) : Promise.resolve({ ok: false })))
    expect(await localClosedAreas([31.0, 35.0], 2000)).toEqual([])
  })

  it('outside the bounds (or no tiles deployed) it falls back to Overpass', async () => {
    globalThis.fetch = vi.fn((url) => (url.endsWith('index.json') ? json(index) : json({ elements: [campusEl] })))
    const r = await closedAreasNear([48.85, 2.35], 2000)
    expect(r.source).toBe('overpass')
    _clearCache()
    globalThis.fetch = vi.fn((url) => (url.endsWith('index.json') ? Promise.resolve({ ok: false }) : json({ elements: [] })))
    expect((await closedAreasNear(START, 2000)).source).toBe('overpass')
  })
})
