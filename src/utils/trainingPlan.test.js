import { describe, it, expect } from 'vitest'
import {
  currentWeek, dayOf, doneKm, emptyWeek, inDayOrder, inputToKm, isException, kmToInput, nextSession, plannedKm, sessionDate, snapStart,
} from './trainingPlan'

const s = (over) => ({ id: 'x', type: 'easy', km: null, min: null, slot: null, day: null, note: '', result: null, ...over })
const plan = { start_date: '2026-11-23', days: [0, 2, 5], weeks: [] }        // a Monday
const sunday = { ...plan, start_date: '2026-11-22', days: [6, 0] }

describe('training plan dates', () => {
  it('finds the current week, before, during and after', () => {
    expect(currentWeek(plan, '2026-11-22')).toBe(-1)
    expect(currentWeek(plan, '2026-11-23')).toBe(0)
    expect(currentWeek(plan, '2026-12-29')).toBe(5)
  })
  it('puts sessions on their dates, also when weeks start on Sunday', () => {
    expect(sessionDate(plan, 1, s({ slot: 2 }))).toBe('2026-12-05')
    expect(sessionDate(sunday, 0, s({ slot: 0 }))).toBe('2026-11-22')
    expect(sessionDate(sunday, 0, s({ slot: 1 }))).toBe('2026-11-23')
    expect(inDayOrder(sunday, { sessions: [s({ id: 'mon', slot: 1 }), s({ id: 'sun', slot: 0 })] }).map(x => x.id)).toEqual(['sun', 'mon'])
  })
  it('snaps a start date to its Monday and keeps Sundays', () => {
    expect(snapStart('2026-11-25')).toBe('2026-11-23')
    expect(snapStart('2026-11-23')).toBe('2026-11-23')
    expect(snapStart('2026-11-22')).toBe('2026-11-22')
  })
  it('a day of its own wins and is an exception only when it differs', () => {
    expect(dayOf(plan, s({ slot: 1, day: 3 }))).toBe(3)
    expect(isException(plan, s({ slot: 1, day: 3 }))).toBe(true)
    expect(isException(plan, s({ slot: 1, day: 2 }))).toBe(false)
    expect(isException(plan, s({ day: 3 }))).toBe(false)
  })
})

describe('training plan amounts', () => {
  it('adds up what was planned and what was run', () => {
    const w = { sessions: [
      s({ km: 8, result: { by: 'run', run: { id: 1, distance_m: 8200 } } }),
      s({ km: 10.1, result: { by: 'you' } }), s({ km: 14 }), s({ type: 'strength', min: 40, result: { by: 'you' } }),
    ] }
    expect(plannedKm(w)).toBe(32.1)
    expect(doneKm(w)).toBe(18.3)
  })
  it('keeps miles as typed', () => {
    for (const v of ['3', '6.2', '13.11']) expect(kmToInput(inputToKm(v, 'mi'), 'mi')).toBe(v)
    for (const v of ['', '0', '-2', 'x']) expect(inputToKm(v, 'km')).toBeNull()
  })
  it('a new week has a session per usual day, the last one long', () => {
    expect(emptyWeek([0, 2, 5]).sessions.map(x => [x.type, x.slot])).toEqual([['easy', 0], ['easy', 1], ['long', 2]])
  })
  it('finds the next session still to do', () => {
    const p = { weeks: [{ sessions: [s({ id: 'a', date: '2026-12-28' }), s({ id: 'c', date: '2027-01-02' }), s({ id: 'b', date: '2026-12-30' }), s({ id: 'd', date: '2026-12-29', result: { by: 'you' } })] }] }
    expect(nextSession(p, '2026-12-29').id).toBe('b')
    expect(nextSession(p, '2027-02-01')).toBeNull()
  })
})
