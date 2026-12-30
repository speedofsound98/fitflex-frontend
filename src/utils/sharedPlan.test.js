import { describe, expect, it } from 'vitest';
import { asMine, doneKm, nextSession, plannedKm } from './trainingPlan';

// On a shared plan my own amounts count for me, and a session I skip is neither planned nor next.
describe('my version of a shared plan', () => {
  const week = { sessions: [
    { id: 1, type: 'easy', km: 10, date: '2026-12-29', result: { by: 'tick' }, mine: { km: 6, min: null } },
    { id: 2, type: 'long', km: 18, date: '2026-12-30', result: null, mine: { skip: true } },
    { id: 3, type: 'tempo', km: 8, date: '2026-12-31', result: null },
  ] };
  it('uses my amounts', () => {
    expect(plannedKm(week)).toBe(14);
    expect(doneKm(week)).toBe(6);
    expect(asMine(week.sessions[1])).toMatchObject({ km: null, skipped: true });
  });
  it('goes past a skipped session', () => { expect(nextSession({ weeks: [week] }, '2026-12-30').id).toBe(3); });
});
