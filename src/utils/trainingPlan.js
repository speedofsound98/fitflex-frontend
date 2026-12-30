// src/utils/trainingPlan.js — the training plan's shape and small calculations (backend: training-plan.js).
// start_date is the first day of week 1 (Monday or Sunday). days[slot] is the usual weekday (0 = Monday) of a
// week's slot-th session; a session's own `day` is an exception for that week and wins over it.
import { M_PER_MI } from './runFormat';

export const RUN_TYPES = ['easy', 'long', 'tempo', 'intervals', 'fartlek', 'hills', 'strides', 'recovery', 'race_pace', 'race'];
export const OTHER_TYPES = ['strength', 'bike', 'swim', 'yoga', 'mobility', 'soccer', 'other'];
export const PHASES = ['Base', 'Build', 'Peak', 'Taper'];
export const TYPE_TONE = {
  easy: 'sage', recovery: 'sage', strides: 'sage', long: 'sky', tempo: 'orange', race_pace: 'orange',
  intervals: 'blush', fartlek: 'blush', hills: 'blush', race: 'ink',
};
const DAY_MS = 864e5;

export const isRun = (type) => RUN_TYPES.includes(type);
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const toIso = (d) => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => toIso(new Date(utc(iso).getTime() + n * DAY_MS));
export const weekdayOf = (iso) => (utc(iso).getUTCDay() + 6) % 7;

export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// Plans start on a Monday or a Sunday; any other date goes back to its Monday.
export function snapStart(iso) {
  const d = weekdayOf(iso);
  return d === 6 ? iso : addDays(iso, -d);
}

export const weekStart = (plan, i) => addDays(plan.start_date, i * 7);

// Which week today is in: below 0 before the plan starts, weeks.length or more once it's over.
export const currentWeek = (plan, today = localToday()) =>
  Math.floor((utc(today) - utc(plan.start_date)) / DAY_MS / 7);

export const dayOf = (plan, s) => s.day ?? plan.days[s.slot] ?? weekdayOf(plan.start_date);
export const isException = (plan, s) => s.slot != null && s.day != null && s.day !== plan.days[s.slot];

const position = (plan, s) => (dayOf(plan, s) - weekdayOf(plan.start_date) + 7) % 7;
export const sessionDate = (plan, i, s) => addDays(plan.start_date, i * 7 + position(plan, s));
export const inDayOrder = (plan, week) => [...week.sessions].sort((a, b) => position(plan, a) - position(plan, b));

const sum = (list, f) => Math.round(list.reduce((n, x) => n + (f(x) || 0), 0) * 100) / 100;
// On a shared plan `mine` is my own version of a session: another amount, or skipped.
export const asMine = (s) => (!s.mine ? s : s.mine.skip ? { ...s, km: null, min: null, skipped: true } : { ...s, km: s.mine.km, min: s.mine.min });
export const plannedKm = (week) => sum(week.sessions, s => asMine(s).km);
export const doneKm = (week) => sum(week.sessions, s => (s.result?.run ? s.result.run.distance_m / 1000 : s.result && asMine(s).km));

let n = 0;
export const newSessionId = () => `n${Date.now().toString(36)}${(n++).toString(36)}`;
export const emptySession = (over = {}) => ({ id: newSessionId(), type: 'easy', km: null, min: null, slot: null, day: null, note: '', result: null, ...over });

// A new week has one easy session per usual day; with two or more, the last one is the long run.
export const emptyWeek = (days) => ({
  phase: '', note: '',
  sessions: days.map((_, slot) => emptySession({ slot, type: slot && slot === days.length - 1 ? 'long' : 'easy' })),
});

// Distance fields are typed in the member's unit and stored in km.
export const kmToInput = (km, unit) => (km ? String(Math.round((unit === 'mi' ? (km * 1000) / M_PER_MI : km) * 100) / 100) : '');
export const inputToKm = (v, unit) => {
  const x = Number(v);
  if (!Number.isFinite(x) || x <= 0) return null;
  return Math.min(500, Math.round((unit === 'mi' ? (x * M_PER_MI) / 1000 : x) * 1000) / 1000);
};

// The next session still to do, today or later.
export function nextSession(plan, today = localToday()) {
  return plan.weeks.flatMap(w => w.sessions).map(asMine).filter(s => !s.result && !s.skipped && s.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
}

// ---------- words and fields shared by the plan's components ----------
export const fieldCls = 'w-full min-h-11 rounded-lg border-2 border-ink-200 bg-surface px-2.5 text-base text-ink-900 focus:outline-none focus:border-ink-900';
export const dayName = (day, locale, style = 'short') => new Date(2024, 0, 1 + day).toLocaleDateString(locale, { weekday: style });
export const shortDate = (iso, locale) => new Date(`${iso}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
// The four usual phases are stored in English and shown translated; any other name is the member's own.
export const phaseLabel = (t, phase) => (PHASES.includes(phase) ? t(`running.plan.phases.${phase}`) : phase);
export const phaseKey = (t, text) => PHASES.find(p => t(`running.plan.phases.${p}`) === text) || text;
