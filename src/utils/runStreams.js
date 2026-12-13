// src/utils/runStreams.js — derived series for the run page: splits per km/mi and pace from speed.
import { M_PER_MI } from './runFormat';

const unitM = (unit) => (unit === 'mi' ? M_PER_MI : 1000);

// Linear interpolation of column `col` at distance `dm` (metres) along streams.d.
function atDistance(streams, col, dm) {
  const d = streams.d, c = streams[col];
  if (!d || !c) return null;
  for (let i = 1; i < d.length; i++) {
    if (d[i] === null || d[i - 1] === null) continue;
    if (d[i] >= dm) {
      const a = c[i - 1], b = c[i];
      if (a === null || b === null) return b ?? a;
      const span = d[i] - d[i - 1];
      const f = span > 0 ? (dm - d[i - 1]) / span : 0;
      return a + (b - a) * f;
    }
  }
  return null;
}

// One row per full km (or mile) plus the final partial one.
// { n, distance_m, time_s, pace_s (per unit), hr (avg), elev (m, end - start) }
export function computeSplits(streams, unit = 'km') {
  if (!streams?.d || !streams?.t) return [];
  const total = Math.max(...streams.d.filter(v => v !== null));
  if (!Number.isFinite(total) || total < 50) return [];
  const step = unitM(unit);
  const out = [];
  for (let start = 0, n = 1; start < total - 1; start += step, n++) {
    const end = Math.min(start + step, total);
    const t0 = start === 0 ? streams.t[0] : atDistance(streams, 't', start);
    const t1 = atDistance(streams, 't', end);
    if (t0 === null || t1 === null || t1 <= t0) continue;
    const dist = end - start;
    let hrSum = 0, hrN = 0;
    if (streams.hr) {
      for (let i = 0; i < streams.d.length; i++) {
        const d = streams.d[i];
        if (d !== null && d >= start && d <= end && streams.hr[i] !== null) { hrSum += streams.hr[i]; hrN++; }
      }
    }
    const a0 = streams.alt ? (start === 0 ? streams.alt.find(v => v !== null) ?? null : atDistance(streams, 'alt', start)) : null;
    const a1 = streams.alt ? atDistance(streams, 'alt', end) : null;
    out.push({
      n, distance_m: dist, time_s: t1 - t0,
      pace_s: ((t1 - t0) / dist) * step,
      hr: hrN ? Math.round(hrSum / hrN) : null,
      elev: a0 !== null && a1 !== null ? Math.round(a1 - a0) : null,
    });
    if (dist < step) break;
  }
  return out;
}

// Seconds per km/mi from m/s, lightly smoothed; slower than a 20:00/km walk counts as stopped (null).
export function paceSeries(spd, unit = 'km') {
  if (!spd) return null;
  const step = unitM(unit);
  return spd.map((_, i) => {
    let s = 0, n = 0;
    for (let k = Math.max(0, i - 2); k <= Math.min(spd.length - 1, i + 2); k++) if (spd[k] !== null) { s += spd[k]; n++; }
    const v = n ? s / n : null;
    return v && v > 1000 / 1200 ? step / v : null;
  });
}

// Centered moving average (window 2k+1) that skips gaps; for jittery channels like cadence and power.
export function smooth(arr, k = 4) {
  if (!arr) return null;
  return arr.map((v, i) => {
    if (v === null) return null;
    let s = 0, n = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(arr.length - 1, i + k); j++) if (arr[j] !== null) { s += arr[j]; n++; }
    return s / n;
  });
}

export const distanceAxis = (d, unit = 'km') => (d ? d.map(v => (v === null ? null : v / unitM(unit))) : null);
