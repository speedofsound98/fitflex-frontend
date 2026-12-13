// src/utils/runFormat.js — unit-aware formatting for the running feature.
// All stored values are metric (metres, seconds); `unit` is 'km' or 'mi'.

export const M_PER_MI = 1609.344;

export function toUnit(meters, unit = 'km') {
  return (meters || 0) / (unit === 'mi' ? M_PER_MI : 1000);
}

// 12.34 km · 0 km · 1,203.4 km
export function formatDistance(meters, unit = 'km', { digits, withUnit = true } = {}) {
  const v = toUnit(meters, unit);
  const d = digits ?? (v >= 100 ? 1 : 2);
  const s = v === 0 ? '0' : v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  return withUnit ? `${s} ${unit}` : s;
}

// 3725 → "1h 2m" ; 754 → "12m 34s"
export function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${String(r).padStart(2, '0')}s`;
  return `${r}s`;
}

// 3725 → "1:02:05" ; 754 → "12:34" (stopwatch style)
export function formatClock(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
}

// Pace per km / per mi as "5:12 /km". Returns '–' when not computable.
export function formatPace(durationSec, meters, unit = 'km') {
  if (!durationSec || !meters) return '–';
  const perUnit = durationSec / toUnit(meters, unit);
  if (!Number.isFinite(perUnit) || perUnit > 3600) return '–';
  const m = Math.floor(perUnit / 60), s = Math.round(perUnit % 60);
  return `${s === 60 ? m + 1 : m}:${String(s === 60 ? 0 : s).padStart(2, '0')} /${unit}`;
}

// Best pace comes from the API as seconds per km.
export function formatPacePerKm(secPerKm, unit = 'km') {
  if (!secPerKm) return '–';
  return formatPace(secPerKm, 1000, unit);
}

// "hh:mm:ss" | "mm:ss" | "mm" → seconds, or NaN.
export function parseClock(text) {
  const parts = String(text || '').trim().split(':');
  if (!parts.length || parts.length > 3 || parts.some(p => !/^\d+$/.test(p))) return NaN;
  const nums = parts.map(Number);
  if (nums.length === 1) return nums[0] * 60;
  if (nums.slice(1).some(n => n >= 60)) return NaN;
  return nums.reduce((acc, n) => acc * 60 + n, 0);
}

// "2026-12-07" → "Dec 7"
export function weekLabel(isoDate, locale = 'en-US') {
  const d = new Date(`${isoDate}T00:00:00`);
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export function browserTz() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

// Value for <input type="datetime-local"> in local time.
export function localDateTimeInput(d = new Date()) {
  const t = new Date(d);
  t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
  return t.toISOString().slice(0, 16);
}
