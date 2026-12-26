import { describe, it, expect } from 'vitest'
import {
  TRACK, START, GATES, TOP_SPEED, COUNTDOWN_MS, crosses, outOfInfield, onTrack, shortestSplits,
  createRace, startCountdown, stepRace, elapsed, formatLap,
} from './race'
import { SPAWN, SIGNS, FACTS, ZONES, START_PAD, ISLAND_R, trees, colliders, resolve, interactables, nearest, linkFor } from './layout'

// The floors fitflex-backend/race.js enforces. Must stay below the real shortest lap.
const BACKEND_MIN_SPLITS_MS = [3000, 3000, 3000, 3000]
const BACKEND_MIN_TOTAL_MS = 13000

// Walk a lap around the infield at `speed`, `dt` seconds per step, hugging the kerb at `radius`.
function lapPath(radius = TRACK.r + 1) {
  const { cx, cz, half } = TRACK, pts = []
  for (let x = START.x; x <= cx + half; x += 0.5) pts.push([x, cz + radius])
  for (let a = 90; a >= -90; a -= 3) pts.push([cx + half + Math.cos(a * Math.PI / 180) * radius, cz + Math.sin(a * Math.PI / 180) * radius])
  for (let x = cx + half; x >= cx - half; x -= 0.5) pts.push([x, cz - radius])
  for (let a = -90; a >= -270; a -= 3) pts.push([cx - half + Math.cos(a * Math.PI / 180) * radius, cz + Math.sin(a * Math.PI / 180) * radius])
  for (let x = cx - half; x <= START.x + 1; x += 0.5) pts.push([x, cz + radius])
  return pts
}
function runPath(pts, speed) {
  let race = stepRace(startCountdown(createRace(), 0), pts[0], pts[0], COUNTDOWN_MS)
  let t = COUNTDOWN_MS
  for (let i = 1; i < pts.length; i++) {
    t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / speed * 1000
    race = stepRace(race, pts[i - 1], pts[i], t)
  }
  return race
}

describe('the track', () => {
  it('segment crossing', () => {
    expect(crosses([0, -1], [0, 1], [-1, 0], [1, 0])).toBe(true)
    expect(crosses([0, 1], [0, 2], [-1, 0], [1, 0])).toBe(false)
    expect(crosses([2, -1], [2, 1], [-1, 0], [1, 0])).toBe(false)
    // landing exactly on the line counts once
    expect(crosses([0, -1], [0, 0], [-1, 0], [1, 0])).toBe(true)
    expect(crosses([0, 0], [0, 1], [-1, 0], [1, 0])).toBe(false)
  })

  it('the infield is solid; the track is between kerb and edge', () => {
    const [x, z] = outOfInfield([TRACK.cx, TRACK.cz + 2])
    expect(Math.hypot(x - TRACK.cx, z - TRACK.cz)).toBeCloseTo(TRACK.r + 0.4)
    expect(outOfInfield([TRACK.cx, TRACK.cz + 20])).toEqual([TRACK.cx, TRACK.cz + 20])
    expect(onTrack([START.x, START.z])).toBe(true)
    expect(onTrack([TRACK.cx, TRACK.cz])).toBe(false)
  })

  it('a full lap in the running direction finishes with 4 splits', () => {
    const race = runPath(lapPath(), 6)
    expect(race.state).toBe('finished')
    expect(race.splits).toHaveLength(4)
    expect(race.time).toBe(race.splits[3])
    expect(race.time).toBeGreaterThan(20000)
  })

  it('running the wrong way, or skipping a gate, never finishes', () => {
    expect(runPath(lapPath().reverse(), 6).state).toBe('running')
    // straight across the line and back without going round
    const shuttle = [[START.x, START.z], [START.x - 3, START.z], [START.x + 3, START.z]]
    expect(runPath(shuttle, 6).state).toBe('running')
  })

  it('the countdown holds the clock, and elapsed time stops at the finish', () => {
    let race = startCountdown(createRace(), 1000)
    expect(stepRace(race, [0, 0], [1, 0], 2000).state).toBe('countdown')
    race = stepRace(race, [0, 0], [0, 0], 1000 + COUNTDOWN_MS)
    expect(race.state).toBe('running')
    expect(elapsed(race, 1000 + COUNTDOWN_MS + 2500)).toBe(2500)
  })

  it('the backend floors stay below the fastest possible lap', () => {
    const splits = shortestSplits()
    let cum = 0
    const msAtTop = splits.map(d => (cum += d) / TOP_SPEED * 1000)
    splits.forEach((d, i) => expect(d / TOP_SPEED * 1000).toBeGreaterThan(BACKEND_MIN_SPLITS_MS[i]))
    expect(msAtTop[3]).toBeGreaterThan(BACKEND_MIN_TOTAL_MS)
    // and a real kerb-hugging lap at top speed agrees
    const race = runPath(lapPath(TRACK.r + 0.4), TOP_SPEED)
    expect(race.state).toBe('finished')
    expect(race.time).toBeGreaterThan(BACKEND_MIN_TOTAL_MS)
  })

  it('formats lap times', () => {
    expect(formatLap(13456)).toBe('13.45')
    expect(formatLap(75310)).toBe('1:15.31')
    expect(formatLap(null)).toBe('–')
  })

  it('gates sit where the runner can cross them', () => {
    for (const g of GATES) expect(Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1])).toBeGreaterThan(TRACK.w)
  })
})

describe('the world layout', () => {
  const ts = trees()
  const solid = colliders(ts)

  it('grows the same trees every time, clear of the track, signs and spawn', () => {
    expect(trees()).toEqual(ts)
    expect(ts.length).toBeGreaterThan(40)
    for (const t of ts) {
      expect(Math.hypot(t.x - SPAWN.x, t.z - SPAWN.z)).toBeGreaterThan(8)
      expect(onTrack([t.x, t.z])).toBe(false)
    }
  })

  it('everything stands on the island and is reachable', () => {
    for (const p of [...SIGNS, ...FACTS, ...ZONES, START_PAD]) {
      expect(Math.hypot(p.x, p.z)).toBeLessThan(ISLAND_R - 5)
      const it = interactables().find(i => Math.abs(i.x - p.x) < 0.01 || i.id === p.id)
      expect(it).toBeTruthy()
    }
    // you can stand at each interactable's spot
    for (const it of interactables()) {
      const [x, z] = resolve([it.x, it.z], solid)
      expect(Math.hypot(x - it.x, z - it.z)).toBeLessThan(it.reach)
    }
  })

  it('resolve keeps the runner on the island and out of trees and the infield', () => {
    const [x, z] = resolve([200, 0], solid)
    expect(Math.hypot(x, z)).toBeLessThan(ISLAND_R)
    const t = ts[0]
    const [tx, tz] = resolve([t.x + 0.01, t.z], solid)
    expect(Math.hypot(tx - t.x, tz - t.z)).toBeGreaterThanOrEqual(0.6 * t.s + 0.39)
    const [ix, iz] = resolve([TRACK.cx, TRACK.cz], solid)
    expect(onTrack([ix, iz]) || Math.hypot(ix - TRACK.cx, iz - TRACK.cz) >= TRACK.r).toBe(true)
  })

  it('finds the nearest thing within reach, and picks links for who is here', () => {
    const list = interactables()
    expect(nearest(list, SPAWN.x, SPAWN.z)).toBeNull()
    expect(nearest(list, START_PAD.x, START_PAD.z).kind).toBe('race')
    expect(linkFor({ guest: '/signup', user: '/dashboard', studio: '/studio' }, 'user')).toBe('/dashboard')
    expect(linkFor({ guest: '/signup', user: '/dashboard', studio: '/studio' }, null)).toBe('/signup')
    expect(linkFor('/blog', 'studio')).toBe('/blog')
  })
})
