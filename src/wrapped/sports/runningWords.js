// sports/runningWords.js — a runner's year (GET /api/running/wrapped/:year) as the words in the video.
// `lines` are the member's own (from their Claude); without one, the line from the locale file is used.
import { formatClock, formatDistance, toUnit } from '../../utils/runFormat';

const MARATHON_M = 42195;
const top = (list) => list.indexOf(Math.max(...list));

export function runningWords(d, { t, locale, unit, lines = {} }) {
  const tr = (key, o) => t(`running.wrapped.video.${key}`, o);
  const n = (v) => Math.round(v).toLocaleString('en-US');
  const km = (m, digits = 0) => formatDistance(m, unit, { digits }).replace(' ', '\u00a0');   // stays on one line
  const counted = (total, digits = 0) => (p) => (p * total).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const date = (iso, o) => new Date(`${iso}T00:00:00`).toLocaleDateString(locale, o);
  const line = (id) => lines[id] || tr(`${id}.line`, { year: d.year, next: d.year + 1 });
  const marathons = Math.floor(d.distance_m / MARATHON_M);
  const month = top(d.months_m), hour = top(d.hour_runs);
  const unitName = tr(`unit_${unit}`);
  const long = d.longest && toUnit(d.longest.distance_m, unit);
  const feet = unit === 'mi';
  const up = feet ? d.elevation_gain_m * 3.28084 : d.elevation_gain_m;
  return {
    open: { label: tr('open.label'), line: line('open') },
    distance: {
      count: counted(toUnit(d.distance_m, unit)), label: tr('distance.label', { unit: unitName }),
      fact: marathons >= 2 ? tr('distance.fact', { count: marathons }) : '', line: line('distance'),
    },
    months: {
      value: new Date(d.year, month, 1).toLocaleDateString(locale, { month: 'long' }),
      label: tr('months.label', { distance: km(d.months_m[month]) }), line: line('months'),
    },
    longest: d.longest && {
      count: counted(long, Number.isInteger(Math.round(long * 10) / 10) ? 0 : 1), label: tr('longest.label', { unit: unitName }),
      fact: `${date(d.longest.day, { day: 'numeric', month: 'long' })}, ${formatClock(d.longest.duration_s)}`, line: line('longest'),
    },
    bests: { value: tr('bests.value'), rows: d.bests.map(b => [tr(`bests.${b.key}`), formatClock(b.time_s)]), line: line('bests') },
    rhythm: {
      // 1 January 2024 was a Monday
      value: new Date(2024, 0, 1 + top(d.weekday_runs)).toLocaleDateString(locale, { weekday: 'long' }), label: tr('rhythm.label'),
      fact: tr('rhythm.fact', { time: `${String(hour).padStart(2, '0')}:00` }), line: line('rhythm'),
    },
    days: { count: counted(d.active_days), label: tr('days.label'), fact: d.streak_weeks >= 3 ? tr('days.fact', { count: d.streak_weeks }) : '', line: line('days') },
    climb: { count: counted(up), label: tr(feet ? 'climb.labelFeet' : 'climb.label'), line: line('climb') },
    together: {
      count: counted(d.together.runs), label: tr('together.label', { count: d.together.runs }),
      fact: d.together.partner ? tr('together.fact', { name: d.together.partner.name }) : '', line: line('together'),
    },
    close: {
      value: tr('close.value', { next: d.year + 1 }), line: line('close'),
      rows: [
        [n(toUnit(d.distance_m, unit)), unitName], [n(d.runs), tr('close.runs')],
        [n(d.duration_s / 3600), tr('close.hours')], [n(d.active_days), tr('close.days')],
      ],
    },
  };
}

// What the member's Claude gets: totals only. No dates of single runs, places, names or titles.
export function runningFacts(d, { unit }) {
  const km = (m) => formatDistance(m, unit, { digits: 1 });
  const month = new Date(2024, top(d.months_m), 1).toLocaleDateString('en', { month: 'long' });
  const day = new Date(2024, 0, 1 + top(d.weekday_runs)).toLocaleDateString('en', { weekday: 'long' });
  return [
    `${d.runs} runs, ${km(d.distance_m)}, ${Math.round(d.duration_s / 3600)} hours`,
    d.previous_m > 0 && `The year before: ${km(d.previous_m)}`,
    `Biggest month: ${month}, ${km(Math.max(...d.months_m))}`,
    d.longest && `Longest run: ${km(d.longest.distance_m)}`,
    ...d.bests.map(b => `Best ${{ '5k': '5K', '10k': '10K', hm: 'half marathon', fm: 'marathon' }[b.key]}: ${formatClock(b.time_s)}`),
    `Usual day: ${day}, around ${top(d.hour_runs)}:00`,
    `Days with a run: ${d.active_days}. Longest streak: ${d.streak_weeks} weeks with a run`,
    d.elevation_gain_m >= 500 && `Climbing: ${d.elevation_gain_m} m`,
    d.together.runs > 0 && `Runs with other people: ${d.together.runs}`,
  ].filter(Boolean);
}
