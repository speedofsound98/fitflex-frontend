import { describe, it, expect, vi } from 'vitest'
import {
  destination, loopStops, outBackStops, candidateSpecs, cellsAlong, overlap, familiarity, heatIndex, scoreCandidate, suggestRoutes, DETOUR,
} from './routeSuggest'
import { haversine, pathLength, simplifyToWaypoints, seedCacheFromGeometry, buildGeometry } from './routeModel'

const START = [32.0853, 34.7818]
const CELL = { lat: 0.00025, lng: 0.0003 }
// A fake router: straight lines between stops, densified so the cells are continuous.
const straight = (stops) => Promise.resolve(stops.slice(1).map((b, i) => {
  const a = stops[i]
  return Array.from({ length: 41 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 40, a[1] + (b[1] - a[1]) * k / 40])
}))

describe('geometry helpers', () => {
  it('destination goes the right distance and direction', () => {
    const n = destination(START, 0, 1000)
    expect(haversine(START, n)).toBeCloseTo(1000, -1)
    expect(n[0]).toBeGreaterThan(START[0])
    expect(destination(START, 90, 1000)[1]).toBeGreaterThan(START[1])
  })

  it('a loop starts and ends at the pin and is sized for the target', () => {
    const s = loopStops(START, 10000, 45)
    expect(s).toHaveLength(5)
    expect(s[0]).toEqual(START)
    expect(s.at(-1)).toEqual(START)
    // straight lines through 3 stops on the circle: a bit under the circle's 10 km / DETOUR
    const len = pathLength(s)
    expect(len).toBeGreaterThan(10000 / DETOUR * 0.75)
    expect(len).toBeLessThan(10000 / DETOUR)
    expect(pathLength(loopStops(START, 10000, 45, { scale: 2 }))).toBeCloseTo(len * 2, -2)
    const ob = outBackStops(START, 6000, 90)
    expect(ob[0]).toEqual(START); expect(ob[2]).toEqual(START)
  })

  it('offers out-and-backs only when you rarely run loops (or we do not know)', () => {
    expect(candidateSpecs(5000, { loopShare: 0.9 }).every(s => s.kind === 'loop')).toBe(true)
    expect(candidateSpecs(5000, { loopShare: 0.2 }).filter(s => s.kind === 'outback')).toHaveLength(4)
    expect(candidateSpecs(5000).filter(s => s.kind === 'outback')).toHaveLength(2)
  })

  it('overlap: ~0.5 for straight out and back, ~0 for a loop', async () => {
    const ob = (await straight(outBackStops(START, 4000, 0))).flatMap((l, i) => (i ? l.slice(1) : l))
    expect(overlap(cellsAlong(ob, CELL))).toBeGreaterThan(0.45)
    const lp = (await straight(loopStops(START, 6000, 0))).flatMap((l, i) => (i ? l.slice(1) : l))
    expect(overlap(cellsAlong(lp, CELL))).toBeLessThan(0.05)
  })

  it('familiarity: share of the route on cells you ran (a neighbour cell counts), null without history', () => {
    const path = [START, destination(START, 90, 1000)]
    const cells = cellsAlong(path, CELL)
    const heat = heatIndex({ cell: CELL, runs_with_gps: 3, cells: cells.map(k => [...k.split(',').map(Number), 2]) })
    expect(familiarity(cells, heat)).toBe(1)
    const shifted = heatIndex({ cell: CELL, cells: cells.map(k => { const [y, x] = k.split(',').map(Number); return [y + 1, x, 1] }) })
    expect(familiarity(cells, shifted)).toBe(1)
    const far = heatIndex({ cell: CELL, cells: [[1, 1, 1]] })
    expect(familiarity(cells, far)).toBe(0)
    expect(familiarity(cells, heatIndex({ cell: CELL, cells: [] }))).toBeNull()
    expect(heatIndex(null)).toBeNull()
  })

  it('score: distance error and self-overlap cost points; mode flips the familiarity term', () => {
    const base = { kind: 'loop', distance: 5000, overlap: 0, familiarity: 0.8 }
    expect(scoreCandidate(base, 5000, 'familiar')).toBeGreaterThan(scoreCandidate({ ...base, distance: 6000 }, 5000, 'familiar'))
    expect(scoreCandidate(base, 5000, 'familiar')).toBeGreaterThan(scoreCandidate({ ...base, overlap: 0.3 }, 5000, 'familiar'))
    expect(scoreCandidate(base, 5000, 'familiar')).toBeGreaterThan(scoreCandidate({ ...base, familiarity: 0.1 }, 5000, 'familiar'))
    expect(scoreCandidate(base, 5000, 'explore')).toBeLessThan(scoreCandidate({ ...base, familiarity: 0.1 }, 5000, 'explore'))
    // an out-and-back isn't punished for overlapping by design
    expect(scoreCandidate({ ...base, kind: 'outback', overlap: 0.5 }, 5000, 'familiar', 0.3))
      .toBeGreaterThan(scoreCandidate({ ...base, overlap: 0.5 }, 5000, 'familiar', 0.3))
  })

  it('score, flat mode: less climbing per km wins; familiarity is ignored; unmeasured ranks low', () => {
    const base = { kind: 'loop', distance: 5000, overlap: 0, familiarity: 0.8, gain: 40 }
    expect(scoreCandidate(base, 5000, 'flat')).toBeGreaterThan(scoreCandidate({ ...base, gain: 100 }, 5000, 'flat'))
    expect(scoreCandidate(base, 5000, 'flat')).toBe(scoreCandidate({ ...base, familiarity: 0 }, 5000, 'flat'))
    // per km: 60 m over 10 km is flatter than 40 m over 5 km
    expect(scoreCandidate({ ...base, distance: 10000, gain: 60 }, 10000, 'flat'))
      .toBeGreaterThan(scoreCandidate(base, 5000, 'flat'))
    expect(scoreCandidate({ ...base, gain: null }, 5000, 'flat')).toBeLessThan(scoreCandidate(base, 5000, 'flat'))
    // a much flatter route can be a little off the distance and still win
    expect(scoreCandidate({ ...base, distance: 5300, gain: 10 }, 5000, 'flat'))
      .toBeGreaterThan(scoreCandidate({ ...base, gain: 100 }, 5000, 'flat'))
  })
})

describe('suggestRoutes', () => {
  it('returns up to 3 distinct routes near the target, best first, with progress', async () => {
    const progress = vi.fn()
    const r = await suggestRoutes({ start: START, target: 5000, route: straight, onProgress: progress })
    expect(r.length).toBeGreaterThan(0)
    expect(r.length).toBeLessThanOrEqual(3)
    for (const c of r) {
      expect(Math.abs(c.distance - 5000) / 5000).toBeLessThan(0.1) // the rescale pass fixes the straight-line shortfall
      expect(c.geometry[0]).toEqual(START)
      expect(c.legs).toHaveLength(c.stops.length - 1)
    }
    expect(r[0].score).toBeGreaterThanOrEqual(r.at(-1).score)
    expect(progress).toHaveBeenCalled()
  })

  it('familiar mode picks the side of town you run; explore avoids it', async () => {
    // history: everything north of the start
    const north = (await straight(loopStops(START, 5000, 0, { scale: 1.25 }))).flatMap((l, i) => (i ? l.slice(1) : l))
    const cells = [...new Set(cellsAlong(north, CELL))].map(k => [...k.split(',').map(Number), 5])
    const heat = { cell: CELL, runs_with_gps: 5, cells }
    const fam = await suggestRoutes({ start: START, target: 5000, mode: 'familiar', heat, loopShare: 1, route: straight })
    const exp = await suggestRoutes({ start: START, target: 5000, mode: 'explore', heat, loopShare: 1, route: straight })
    expect(fam[0].familiarity).toBeGreaterThan(0.3)
    expect(exp[0].familiarity).toBeLessThan(fam[0].familiarity)
    expect([315, 0, 45]).toContain(fam[0].bearing)
  })

  it('flat mode measures every candidate and picks the side without the hill', async () => {
    // a hill east of the start: climbing grows with how far east the route goes
    const climbOf = vi.fn((g) => Promise.resolve(Math.round(Math.max(...g.map(p => p[1])) - START[1] > 0.01 ? 200 : 5)))
    const r = await suggestRoutes({ start: START, target: 5000, mode: 'flat', loopShare: 1, route: straight, climbOf })
    expect(climbOf).toHaveBeenCalled()
    expect(r[0].gain).toBe(5)
    expect([180, 225, 270, 315, 0]).toContain(r[0].bearing)
    // the other modes don't fetch heights
    climbOf.mockClear()
    await suggestRoutes({ start: START, target: 5000, mode: 'familiar', route: straight, climbOf })
    expect(climbOf).not.toHaveBeenCalled()
  })

  it('flat mode still works when heights fail', async () => {
    const r = await suggestRoutes({ start: START, target: 5000, mode: 'flat', route: straight, climbOf: () => Promise.reject(new Error('busy')) })
    expect(r.length).toBeGreaterThan(0)
    expect(r[0].gain).toBeNull()
  })

  it('skips candidates the router fails on, and returns [] when every one fails', async () => {
    let n = 0
    const flaky = (stops) => (++n % 2 ? Promise.reject(new Error('429')) : straight(stops))
    expect((await suggestRoutes({ start: START, target: 5000, route: flaky })).length).toBeGreaterThan(0)
    expect(await suggestRoutes({ start: START, target: 5000, route: () => Promise.reject(new Error('down')) })).toEqual([])
  })

  it('stops when aborted', async () => {
    const ctrl = new AbortController()
    const route = (stops, { signal }) => { ctrl.abort(); return signal.aborted ? Promise.reject(new Error('aborted')) : straight(stops) }
    await expect(suggestRoutes({ start: START, target: 5000, route, signal: ctrl.signal })).rejects.toThrow()
  })
})

describe('simplifyToWaypoints (save a run as a route)', () => {
  const track = (() => {
    // a 3 km loop recorded every ~10 m
    const stops = loopStops(START, 3000, 0)
    const out = []
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i]
      for (let k = i === 1 ? 0 : 1; k <= 80; k++) out.push([+(a[0] + (b[0] - a[0]) * k / 80).toFixed(6), +(a[1] + (b[1] - a[1]) * k / 80).toFixed(6)])
    }
    return out
  })()

  it('keeps a few of the track’s own points, both ends included', () => {
    const w = simplifyToWaypoints(track)
    expect(w.length).toBeGreaterThanOrEqual(4)
    expect(w.length).toBeLessThanOrEqual(40)
    expect(w[0]).toEqual(track[0])
    expect(w.at(-1)).toEqual(track.at(-1))
    expect(w.every(p => track.includes(p))).toBe(true)
    expect(simplifyToWaypoints(track, { max: 5 }).length).toBeLessThanOrEqual(5)
    expect(simplifyToWaypoints([])).toEqual([])
  })

  it('reopening it in the builder rebuilds the exact track without re-routing', () => {
    const w = simplifyToWaypoints(track)
    const cache = seedCacheFromGeometry(w, track)
    expect(buildGeometry(w, cache)).toEqual(track)
  })
})
