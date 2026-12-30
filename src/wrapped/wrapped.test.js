import { describe, expect, it, vi } from 'vitest';
import en from '../locales/en.json';
import he from '../locales/he.json';
import { makeFilm } from './engine';
import { score } from './music';
import { YEARS, yearInSeason } from './years';
import { buildPrompt, readStory } from './story';
import running from './sports/running';
import { runningFacts, runningWords } from './sports/runningWords';

const data = {
  year: 2026, sport: 'running', runs: 87, distance_m: 889000, duration_s: 284400, elevation_gain_m: 7769, active_days: 85,
  days: ['2026-01-01', '2026-12-31'], streak_days: 3, streak_weeks: 27, months_m: [40, 90, 100, 110, 118, 80, 90, 50, 10, 5, 40, 100].map(k => k * 1000),
  weekday_runs: [5, 20, 4, 18, 30, 3, 7], hour_runs: Array.from({ length: 24 }, (_, i) => (i === 18 ? 40 : 1)),
  longest: { distance_m: 21240, duration_s: 6783, day: '2026-07-10' }, bests: [{ key: '5k', time_s: 1392, day: '2026-05-08' }],
  previous_m: 0, together: { runs: 4, partner: { name: 'Omer', runs: 3 } },
};
const at = (dict) => (key) => key.split('.').reduce((o, k) => o?.[k], dict) ?? key;
const fakeCtx = () => new Proxy({ measureText: (s) => ({ width: s.length * 10 }) }, { get: (o, k) => o[k] ?? vi.fn(), set: () => true });

describe('years', () => {
  it('shows the link only in season', () => {
    expect(yearInSeason('2026-11-30')).toBe(null);
    expect(yearInSeason('2026-12-01')).toBe(2026);
    expect(yearInSeason('2027-01-31')).toBe(2026);
    expect(yearInSeason('2027-02-01')).toBe(null);
  });
  // Catches a new year that names a look or scene that doesn't exist, or has no text.
  it('every look and scene exists and has text in both languages', () => {
    for (const { sports } of Object.values(YEARS)) {
      for (const id of sports.running.looks) {
        expect(running.looks[id]?.length).toBeGreaterThan(0);
        expect(running.music[id]?.chords.length).toBeGreaterThan(0);
        for (const d of [en, he]) expect(d.running.wrapped.looks[id]).toBeTruthy();
      }
      for (const [id, seconds] of sports.running.scenes) {
        expect(running.scenes[id]).toBeTruthy();
        expect(seconds).toBeGreaterThan(1);
        for (const d of [en, he]) expect(d.running.wrapped.video[id].line).toBeTruthy();
      }
    }
  });
});

describe('film', () => {
  const film = (d, lang = 'en') => makeFilm({ sport: running, look: 'dawn', scenes: YEARS[2026].sports.running.scenes, data: d, lang,
    words: runningWords(d, { t: at(lang === 'he' ? he : en), locale: lang, unit: 'km' }) });
  it('draws every scene in both languages', () => {
    for (const lang of ['en', 'he']) {
      const f = film(data, lang);
      expect(f.parts).toHaveLength(10);
      for (const p of f.parts) for (const t of [p.at, p.at + 0.2, p.at + p.seconds - 0.01]) expect(() => f.draw(fakeCtx(), t)).not.toThrow();
    }
  });
  it('has music that starts with it and never runs past its end, however short', () => {
    const short = film({ ...data, runs: 1, active_days: 1, bests: [], elevation_gain_m: 0, longest: null, months_m: Array(12).fill(0), together: { runs: 0, partner: null } });
    for (const f of [film(data), short]) for (const tune of Object.values(running.music)) {
      const notes = score(f, tune);
      expect(notes[0].at).toBe(0);
      for (const n of notes) { expect(n.length).toBeGreaterThan(0); expect(n.at + n.length).toBeLessThanOrEqual(f.duration + 1e-9); }
      expect(new Set(notes.map(n => n.kind))).toContain('kick');
    }
  });
  it('leaves out scenes there is nothing to say in', () => {
    const f = film({ ...data, runs: 1, active_days: 1, bests: [], elevation_gain_m: 0, longest: null, months_m: [5000, ...Array(11).fill(0)], together: { runs: 0, partner: null } });
    expect(f.parts.map(p => p.id)).toEqual(['open', 'distance', 'close']);
    f.parts.forEach(p => expect(() => f.draw(fakeCtx(), p.at + 1)).not.toThrow());
  });
});

describe('story', () => {
  const allowed = { scenes: ['open', 'distance', 'climb', 'close'], looks: ['dawn', 'night'] };
  it("doesn't give Claude names or dates", () => {
    const text = buildPrompt({ facts: runningFacts(data, { unit: 'km' }), ...allowed, lang: 'en', year: 2026, sport: 'running' });
    expect(text).toContain('87 runs');
    expect(text).not.toContain('Omer');
    expect(text).not.toContain('2026-07-10');
  });
  it('takes the JSON out of whatever is around it', () => {
    const { story, dropped } = readStory('Here you go:\n```json\n{"look":"night","scenes":["climb","distance"],"lines":{"distance":"Mostly uphill."}}\n```', allowed);
    expect(story).toEqual({ look: 'night', order: ['open', 'climb', 'distance', 'close'], lines: { distance: 'Mostly uphill.' } });
    expect(dropped).toBe(0);
  });
  it('drops lines with numbers, links or too many letters, and anything unknown', () => {
    const { story, dropped } = readStory(JSON.stringify({ look: 'neon', scenes: ['hack', 'climb'], lines: { open: 'I ran 5000 km', distance: 'www.example.test', climb: 'x'.repeat(61), close: 'Bye', hack: 'no' } }), allowed);
    expect(story).toEqual({ look: null, order: ['open', 'climb', 'close'], lines: { close: 'Bye' } });
    expect(dropped).toBe(3);
  });
  it('says no to an answer it cannot use', () => {
    for (const bad of ['', 'sorry', '{oops}', '{}', '[1]', '{"lines":[]}']) expect(readStory(bad, allowed)).toBe(null);
  });
});
