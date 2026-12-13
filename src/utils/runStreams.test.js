import { describe, it, expect } from 'vitest'
import { computeSplits, paceSeries, distanceAxis } from './runStreams'

// 2.5 km at a steady 5:00/km (3.333 m/s), one sample per 30 s, climbing 1 m per 100 m.
const n = 26
const streams = {
  t: Array.from({ length: n }, (_, i) => i * 30),
  d: Array.from({ length: n }, (_, i) => i * 100),
  alt: Array.from({ length: n }, (_, i) => 10 + i),
  hr: Array.from({ length: n }, (_, i) => (i < 10 ? 140 : 160)),
}

describe('computeSplits', () => {
  it('splits per km with a final partial split, pace per km, avg HR and elevation change', () => {
    const s = computeSplits(streams, 'km')
    expect(s).toHaveLength(3)
    expect(s.map(x => Math.round(x.pace_s))).toEqual([300, 300, 300])
    expect(s[0].distance_m).toBe(1000)
    expect(s[2].distance_m).toBe(500)
    expect(s[0].elev).toBe(10)
    expect(s[0].hr).toBe(142) // samples at 0…1000 m: ten at 140, one at 160
  })

  it('per mile in mi units, pace per mile', () => {
    const s = computeSplits(streams, 'mi')
    expect(s).toHaveLength(2)
    expect(Math.round(s[0].pace_s)).toBe(483) // 5:00/km = 8:03/mi
  })

  it('no streams or a tiny distance → no splits (manual runs)', () => {
    expect(computeSplits(null)).toEqual([])
    expect(computeSplits({ t: [0, 1], d: [0, 10] })).toEqual([])
  })
})

describe('paceSeries / distanceAxis', () => {
  it('turns m/s into seconds per unit and drops stopped samples', () => {
    const p = paceSeries([3.3333, 3.3333, 3.3333, 0, 0, 0, 0], 'km')
    expect(Math.round(p[0])).toBe(300)
    expect(p[6]).toBeNull()
    expect(paceSeries(null)).toBeNull()
  })
  it('converts metres to km / mi', () => {
    expect(distanceAxis([0, 1609.344, null], 'mi')).toEqual([0, 1, null])
  })
})
