import { describe, it, expect } from 'vitest'
import {
  toUnit, formatDistance, formatDuration, formatClock, formatPace, formatPacePerKm, parseClock, weekLabel,
} from './runFormat'

describe('toUnit', () => {
  it('converts metres to km and miles', () => {
    expect(toUnit(5000)).toBe(5)
    expect(toUnit(1609.344, 'mi')).toBe(1)
  })
  it('treats missing values as 0', () => {
    expect(toUnit(null)).toBe(0)
    expect(toUnit(undefined, 'mi')).toBe(0)
  })
})

describe('formatDistance', () => {
  it('formats km with up to 2 decimals', () => {
    expect(formatDistance(12340)).toBe('12.34 km')
    expect(formatDistance(5000)).toBe('5 km')
    expect(formatDistance(0)).toBe('0 km')
  })
  it('drops to 1 decimal at 100+ and adds thousands separators', () => {
    expect(formatDistance(1203400)).toBe('1,203.4 km')
  })
  it('formats miles', () => {
    expect(formatDistance(1609.344, 'mi')).toBe('1 mi')
    expect(formatDistance(5000, 'mi')).toBe('3.11 mi')
  })
  it('honours digits and withUnit', () => {
    expect(formatDistance(12340, 'km', { digits: 0 })).toBe('12 km')
    expect(formatDistance(5000, 'mi', { withUnit: false })).toBe('3.11')
  })
})

describe('formatPace', () => {
  it('gives min:sec per km', () => {
    expect(formatPace(1500, 5000)).toBe('5:00 /km')
    expect(formatPace(1563, 5000)).toBe('5:13 /km') // 312.6 s/km rounds to 5:13
  })
  it('gives min:sec per mile', () => {
    expect(formatPace(1500, 5000, 'mi')).toBe('8:03 /mi')
  })
  it('carries 59.6 s up to the next minute instead of showing :60', () => {
    expect(formatPace(359.6, 1000)).toBe('6:00 /km')
  })
  it('returns a dash when pace can\'t be computed or is absurd', () => {
    expect(formatPace(0, 5000)).toBe('–')
    expect(formatPace(1500, 0)).toBe('–')
    expect(formatPace(null, null)).toBe('–')
    expect(formatPace(7200, 1000)).toBe('–') // slower than 60 min/km
  })
  it('formats best pace from seconds per km', () => {
    expect(formatPacePerKm(300)).toBe('5:00 /km')
    expect(formatPacePerKm(300, 'mi')).toBe('8:03 /mi')
    expect(formatPacePerKm(null)).toBe('–')
  })
})

describe('durations', () => {
  it('formatDuration is compact', () => {
    expect(formatDuration(3725)).toBe('1h 2m')
    expect(formatDuration(754)).toBe('12m 34s')
    expect(formatDuration(5)).toBe('5s')
    expect(formatDuration(-10)).toBe('0s')
  })
  it('formatClock is stopwatch style', () => {
    expect(formatClock(3725)).toBe('1:02:05')
    expect(formatClock(754)).toBe('12:34')
    expect(formatClock(0)).toBe('0:00')
  })
  it('parseClock reads h:mm:ss, mm:ss and bare minutes', () => {
    expect(parseClock('1:02:05')).toBe(3725)
    expect(parseClock('25:00')).toBe(1500)
    expect(parseClock('30')).toBe(1800)
    expect(parseClock(' 12:34 ')).toBe(754)
  })
  it('parseClock rejects junk', () => {
    for (const bad of ['', 'abc', '1:60', '1:2:3:4', '-5', '1.5', '1:-1', null, undefined]) {
      expect(parseClock(bad), String(bad)).toBeNaN()
    }
  })
  it('parseClock and formatClock round-trip', () => {
    for (const s of [0, 59, 60, 754, 3599, 3600, 3725, 36000]) expect(parseClock(formatClock(s))).toBe(s)
  })
})

describe('weekLabel', () => {
  it('formats a week start as "Mon D" in local time (no timezone day-shift)', () => {
    expect(weekLabel('2026-12-07')).toBe('Dec 7')
    expect(weekLabel('2026-01-01')).toBe('Jan 1')
  })
  it('localises', () => {
    expect(weekLabel('2026-12-07', 'he-IL')).not.toBe('Dec 7')
  })
})

describe('round 2: parseClock edge cases', () => {
  it('"90" means 90 minutes, not 90 seconds', () => {
    expect(parseClock('90')).toBe(5400)
    expect(parseClock('0')).toBe(0)
  })
  it('h:mm:ss with an hour', () => {
    expect(parseClock('1:05:00')).toBe(3900)
    expect(parseClock('01:05:00')).toBe(3900)
    expect(parseClock('10:00:00')).toBe(36000)
  })
  it('rejects 60 in the minutes or seconds field, letters and signs', () => {
    for (const bad of ['1:60', '1:60:00', '1:00:60', 'abc', '1:ab', '+5', '5:', ':30', '1::30', '1 : 30', '١:٣٠']) {
      expect(parseClock(bad), bad).toBeNaN()
    }
  })
  it('still accepts 59 in every field', () => {
    expect(parseClock('59:59')).toBe(3599)
    expect(parseClock('1:59:59')).toBe(7199)
  })
})

describe('round 2: formatPace rounding and km↔mi', () => {
  it('rounds :59.5 and up to the next minute, never shows :60', () => {
    expect(formatPace(299.5, 1000)).toBe('5:00 /km')
    expect(formatPace(299.4, 1000)).toBe('4:59 /km')
    expect(formatPace(59.6 + 60 * 9, 1000)).toBe('10:00 /km')
    for (let s = 240; s < 600; s += 0.1) expect(formatPace(s, 1000)).not.toMatch(/:60 /)
  })
  it('converts km and miles both ways', () => {
    expect(toUnit(10 * 1609.344, 'mi')).toBeCloseTo(10, 10)
    expect(toUnit(10000, 'mi')).toBeCloseTo(6.2137, 4)
    expect(formatDistance(42195)).toBe('42.2 km') // 42.195 → 2 decimals, float rounds to 42.2
    expect(formatDistance(42195, 'mi')).toBe('26.22 mi')
    // the same pace in the two units: 5:00 /km ≈ 8:03 /mi
    expect(formatPace(3000, 10000)).toBe('5:00 /km')
    expect(formatPace(3000, 10000, 'mi')).toBe('8:03 /mi')
  })
})
