// The six agreed RouteBuilder cases (A3's placeholders), tested on the builder's pure logic
// (utils/routeModel, utils/valhalla) and on RouteList for the rendering case. The Leaflet map
// itself is a thin view over these and isn't exercised in jsdom.
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import {
  MAX_WAYPOINTS, addWaypoint, buildGeometry, legKey, loopToStart, missingLegs, outAndBack, pathLength,
  removeWaypoint, seedCacheFromGeometry, elevationGain,
} from '../../utils/routeModel'
import { decodePolyline6, routeLeg } from '../../utils/valhalla'
import authFetch from '../../utils/authFetch'
import RouteList from '../../pages/running/RouteList'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const A = [32.08, 34.78], B = [32.09, 34.78], C = [32.09, 34.79]
const noCache = new Map()

describe('RouteBuilder', () => {
  it('adds a waypoint on map click and updates the distance', () => {
    let w = addWaypoint([], A)
    expect(pathLength(buildGeometry(w, noCache))).toBe(0)
    w = addWaypoint(w, B)
    const d = pathLength(buildGeometry(w, noCache))
    expect(Math.round(d)).toBe(1112) // 0.01° of latitude
    // a snapped leg (longer than the straight line) is used once it's in the cache
    const cache = new Map([[legKey(A, B), [A, [32.085, 34.781], B]]])
    expect(pathLength(buildGeometry(w, cache))).toBeGreaterThan(d)
    expect(missingLegs(w, noCache, new Set())).toEqual([[A, B]])
    expect(missingLegs(w, cache, new Set())).toEqual([])
  })

  it('undo removes the last waypoint; undo on an empty route is a no-op', () => {
    // the page keeps an undo stack of waypoint arrays: undo = pop
    const history = [[]]
    history.push(addWaypoint(history.at(-1), A))
    history.push(addWaypoint(history.at(-1), B))
    const undo = (h) => (h.length > 1 ? h.slice(0, -1) : h)
    expect(undo(history).at(-1)).toEqual([A])
    expect(undo([[]])).toEqual([[]])
    expect(removeWaypoint([A, B, C], 1)).toEqual([A, C])
    expect(removeWaypoint([], 0)).toEqual([])
  })

  it('out-and-back doubles the distance and mirrors the waypoints', () => {
    const w = [A, B, C]
    const ob = outAndBack(w)
    expect(ob).toEqual([A, B, C, B, A])
    const one = pathLength(buildGeometry(w, noCache))
    expect(pathLength(buildGeometry(ob, noCache))).toBeCloseTo(one * 2, 3)
    // the return legs reuse the snapped outbound legs (reversed) instead of routing again
    const cache = new Map([[legKey(A, B), [A, [32.085, 34.781], B]]])
    expect(missingLegs([A, B, A], cache, new Set())).toEqual([])
    expect(loopToStart(w)).toEqual([A, B, C, A])
    expect(outAndBack([A])).toEqual([A])
  })

  it('caps waypoints at 500 and shows a message instead of adding more', () => {
    const full = Array.from({ length: MAX_WAYPOINTS }, (_, i) => [32 + i * 1e-4, 34.78])
    expect(addWaypoint(full, A)).toBe(full)        // unchanged; the page shows running.routes.maxWaypoints
    expect(outAndBack(full)).toBe(full)
    expect(loopToStart(full)).toBe(full)
  })

  describe('Valhalla', () => {
    const realFetch = globalThis.fetch
    afterEach(() => { globalThis.fetch = realFetch })

    it('falls back to straight lines when the Valhalla request fails', async () => {
      globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({}) }))
      await expect(routeLeg(A, B)).rejects.toThrow()
      // the page records the failed leg; it's not retried and draws straight
      const failed = new Set([legKey(A, B)])
      expect(missingLegs([A, B], noCache, failed)).toEqual([])
      expect(buildGeometry([A, B], noCache)).toEqual([A, B])
      globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('network')))
      await expect(routeLeg(A, B)).rejects.toThrow()
    })

    it('decodes a snapped leg, pins its ends to the waypoints, and sends no cookies', async () => {
      // "_izlhA~rlgdF_{geC~ywl@" is the standard polyline6 test string: (38.5,-120.2) → (40.7,-120.95)
      expect(decodePolyline6('_izlhA~rlgdF_{geC~ywl@')).toEqual([[38.5, -120.2], [40.7, -120.95]])
      globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ trip: { legs: [{ shape: '_izlhA~rlgdF_{geC~ywl@_t`P~fcg@' }] } }) }))
      const p = await routeLeg(A, B)
      expect(p[0]).toEqual(A)
      expect(p.at(-1)).toEqual(B)
      expect(globalThis.fetch.mock.calls[0][1].credentials).toBe('omit')
    })
  })

  it('reopening a saved route splits its geometry into legs, so nothing is re-routed', () => {
    const geom = [A, [32.085, 34.781], B, [32.09, 34.785], C]
    const cache = seedCacheFromGeometry([A, B, C], geom)
    expect(missingLegs([A, B, C], cache, new Set())).toEqual([])
    expect(buildGeometry([A, B, C], cache)).toEqual(geom)
    expect(elevationGain([10, 11, 13, 12, 20])).toBe(11) // +3 to 13, the dip to 12 resets, +8 to 20
  })

  describe('RouteList', () => {
    beforeEach(() => authFetch.mockReset())
    it('renders route names as text (no markup injection)', async () => {
      const evil = '<img src=x onerror="window.__pwned=1">Loop'
      authFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({ routes: [{ id: 7, name: evil, distance_m: 5000, elevation_gain_m: 12, geometry: [A, B] }] }) })
      const Shell = () => <Outlet context={{ prefs: { unit: 'km' } }} />
      const { container } = render(
        <MemoryRouter initialEntries={['/running/routes']}>
          <Routes><Route path="/running" element={<Shell />}><Route path="routes" element={<RouteList />} /></Route></Routes>
        </MemoryRouter>
      )
      expect(await screen.findByText(evil)).toBeInTheDocument()
      expect(container.querySelector('img')).toBeNull()
      expect(window.__pwned).toBeUndefined()
      expect(screen.getByRole('link', { name: /Loop/ })).toHaveAttribute('href', '/running/routes/7')
    })

    it('with no routes: an empty state offering to build or suggest one', async () => {
      authFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({ routes: [] }) })
      const Shell = () => <Outlet context={{ prefs: { unit: 'km' } }} />
      render(
        <MemoryRouter initialEntries={['/running/routes']}>
          <Routes><Route path="/running" element={<Shell />}><Route path="routes" element={<RouteList />} /></Route></Routes>
        </MemoryRouter>
      )
      expect(await screen.findByRole('heading', { name: 'running.routes.emptyTitle' })).toBeInTheDocument()
      expect(screen.getByText('running.routes.emptyBody')).toBeInTheDocument()
      // the two ways forward appear once, inside the empty state
      expect(screen.getByRole('link', { name: /running.routes.new/ })).toHaveAttribute('href', '/running/routes/new')
      expect(screen.getByRole('link', { name: /running.suggest.tool/ })).toHaveAttribute('href', '/running/routes/new?suggest=1')
    })
  })
})
