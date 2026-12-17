// src/utils/routeSuggest.js — "suggest a route from here": candidate loops (and out-and-backs) around a
// start pin, snapped to foot paths, scored against your own running (the private heatmap from
// GET /api/running/heat) and the target distance. Pure apart from the injected `route` function,
// so it's testable without the network.
import { haversine, pathLength } from './routeModel';
import { crossings, excludeBudget, nudgeOut } from './closedAreas';

const CLOSED_OK_M = 30; // GPS-level nicks at an area's edge don't count
export const FLAT_PER_M_PER_KM = 3;
const FLAT_UNKNOWN = 60;

export const DETOUR = 1.25;           // real paths are ~25% longer than the ideal circle
const BEARINGS = [0, 45, 90, 135, 180, 225, 270, 315];
const R_EARTH = 6371008.8;

// The point `metres` from `p` at compass bearing `deg`.
export function destination([lat, lng], deg, metres) {
  const rad = Math.PI / 180, d = metres / R_EARTH, b = deg * rad, la = lat * rad, lo = lng * rad;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
  const lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return [Math.round(la2 / rad * 1e6) / 1e6, Math.round(lo2 / rad * 1e6) / 1e6];
}

// A loop: a circle that passes through the start, centred `bearing` away from it, with `n` stops
// spread around it. `clockwise` flips the direction you run it. `scale` stretches it after a first try.
export function loopStops(start, target, bearing, { n = 3, clockwise = true, scale = 1 } = {}) {
  const R = (target / (DETOUR * 2 * Math.PI)) * scale;
  const centre = destination(start, bearing, R);
  const back = (bearing + 180) % 360;
  const stops = [];
  for (let i = 1; i <= n; i++) stops.push(destination(centre, back + (clockwise ? 1 : -1) * (360 / (n + 1)) * i, R));
  return [start, ...stops, start];
}

export function outBackStops(start, target, bearing, { scale = 1 } = {}) {
  return [start, destination(start, bearing, (target / 2 / 1.1) * scale), start];
}

// The first candidates: 8 loops in every direction (alternating which way round), plus a few
// out-and-backs when you don't usually run loops (or we don't know yet).
export function candidateSpecs(target, { loopShare = null } = {}) {
  const specs = BEARINGS.map((b, i) => ({ kind: 'loop', bearing: b, clockwise: i % 2 === 0 }));
  const ob = loopShare === null ? [0, 180] : loopShare < 0.6 ? [0, 90, 180, 270] : [];
  for (const b of ob) specs.push({ kind: 'outback', bearing: b });
  return specs;
}
export const stopsFor = (start, target, spec, scale = 1) => (spec.kind === 'loop'
  ? loopStops(start, target, spec.bearing, { clockwise: spec.clockwise, scale })
  : outBackStops(start, target, spec.bearing, { scale }));

// ---------- the heatmap ----------

// { cell: {lat, lng}, cells: [[cy, cx, runs]] } → lookup
export function heatIndex(heat) {
  if (!heat?.cell || !Array.isArray(heat.cells)) return null;
  const map = new Map();
  for (const [cy, cx, n] of heat.cells) map.set(`${cy},${cx}`, n);
  return { cell: heat.cell, map, runs: heat.runs_with_gps ?? 0 };
}

// The cells a path passes through, in order (sampled every ~10 m, consecutive repeats collapsed).
export function cellsAlong(geometry, cell) {
  const out = [];
  const push = (lat, lng) => {
    const k = `${Math.floor(lat / cell.lat)},${Math.floor(lng / cell.lng)}`;
    if (out[out.length - 1] !== k) out.push(k);
  };
  for (let i = 0; i < geometry.length; i++) {
    const p = geometry[i];
    if (i > 0) {
      const q = geometry[i - 1], steps = Math.ceil(haversine(q, p) / 10);
      for (let s = 1; s < steps; s++) push(q[0] + (p[0] - q[0]) * s / steps, q[1] + (p[1] - q[1]) * s / steps);
    }
    push(p[0], p[1]);
  }
  return out;
}

// Share of the route on cells you've run before (a neighbouring cell counts: GPS drifts ~10-20 m).
export function familiarity(cells, heat) {
  if (!heat || !heat.map.size || !cells.length) return null;
  const known = (k) => {
    if (heat.map.has(k)) return true;
    const [y, x] = k.split(',').map(Number);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (heat.map.has(`${y + dy},${x + dx}`)) return true;
    return false;
  };
  const distinct = [...new Set(cells)];
  return distinct.filter(known).length / distinct.length;
}

// How much of the route runs over itself (0 = never, ~0.5 = straight out and back).
export function overlap(cells) {
  if (!cells.length) return 0;
  const seen = new Set();
  let repeats = 0;
  for (const k of cells) { if (seen.has(k)) repeats++; else seen.add(k); }
  return repeats / cells.length;
}

const jaccard = (a, b) => {
  let inter = 0;
  for (const k of a) if (b.has(k)) inter++;
  return inter / (a.size + b.size - inter || 1);
};

// Higher is better. mode: 'familiar' (streets you know), 'explore' (new ones) or 'flat' (least
// climbing: c.gain, metres up, measured from map heights). loopShare: how often your runs are loops
// (unknown → assume mostly loops).
export function scoreCandidate(c, target, mode, loopShare = null) {
  const distErr = Math.abs(c.distance - target) / target;
  let s = 100 - 150 * distErr;
  if (c.kind === 'loop') s -= 60 * c.overlap;
  else s -= 60 * Math.max(0, c.overlap - 0.55); // an out-and-back overlaps by design
  const loops = loopShare ?? 0.7;
  s += 12 * (c.kind === 'loop' ? loops : 1 - loops);
  if (mode === 'flat') {
    // 3 points per metre climbed per km: 20 m/km against 8 m/km is worth about a quarter of the
    // distance off. A route whose heights couldn't be fetched ranks below any measured one that's
    // reasonably flat.
    s -= c.gain == null ? FLAT_UNKNOWN : FLAT_PER_M_PER_KM * c.gain / Math.max(1, c.distance / 1000);
  } else if (c.familiarity !== null) s += 30 * (mode === 'explore' ? 1 - c.familiarity : c.familiarity);
  // Through a campus, school, military area or a spot you marked: last resort only.
  if ((c.closedM || 0) > CLOSED_OK_M) s -= 80 + c.closedM / 20;
  return s;
}

// The whole thing: route every candidate (≤ 2 at a time), re-try the promising ones that came out
// too short or long with a rescaled shape, score, and return the best 3 that aren't near-copies.
// `climbOf(geometry, { signal })` → metres climbed (or null): needed for mode 'flat', where every
// candidate's climb is measured. (Valhalla's own use_hills option was tried and made no reliable
// difference on hilly test routes, so the ranking does the work.)
// `avoid`: areas to keep out of (closedAreas.areasToAvoid). Stops are nudged out of them; routes that
// still cross one are re-routed around it; any that can't be fixed sink to the bottom.
export async function suggestRoutes({ start, target, mode = 'familiar', heat = null, loopShare = null, avoid = [], route, climbOf = null, signal, onProgress }) {
  const hi = heatIndex(heat);
  const cell = hi?.cell || { lat: 0.00025, lng: 0.0003 };
  const specs = candidateSpecs(target, { loopShare });
  let done = 0;
  let total = specs.length;
  const evaluate = async (spec, scale = 1, exclude = null) => {
    const raw = stopsFor(start, target, spec, scale);
    const stops = avoid.length ? raw.map((p, i) => (i === 0 || i === raw.length - 1 ? p : nudgeOut(p, avoid))) : raw;
    try {
      const legs = await route(stops, { signal, ...(exclude ? { exclude } : {}) });
      const geometry = legs.flatMap((l, i) => (i ? l.slice(1) : l));
      const cells = cellsAlong(geometry, cell);
      const c = {
        ...spec, scale, stops, legs, geometry, distance: pathLength(geometry), cells: new Set(cells),
        overlap: overlap(cells), familiarity: familiarity(cells, hi),
      };
      const cross = avoid.length ? crossings(geometry, avoid) : { metres: 0, areas: [] };
      c.closedM = cross.metres;
      c.crossed = cross.areas.filter(x => x.m > 10).map(x => ({ kind: x.area.kind, name: x.area.name, m: x.m, area: x.area }));
      c.gain = null;
      if (mode === 'flat' && climbOf) {
        try { c.gain = await climbOf(geometry, { signal }); } catch (e) { if (signal?.aborted) throw e; }
      }
      c.score = scoreCandidate(c, target, mode, loopShare);
      return c;
    } catch (e) {
      if (signal?.aborted) throw e;
      return null;
    }
  };
  const pool = async (items, fn) => {
    const out = [];
    let i = 0;
    const worker = async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
        onProgress?.(++done, total);
      }
    };
    await Promise.all([worker(), worker()]);
    return out;
  };

  let found = (await pool(specs, (s) => evaluate(s))).filter(Boolean);
  // Second try for the 5 best shapes whose distance is off by more than 8%.
  const retry = found
    .filter(c => Math.abs(c.distance - target) / target > 0.08)
    .sort((a, b) => (b.score + 150 * Math.abs(b.distance - target) / target) - (a.score + 150 * Math.abs(a.distance - target) / target))
    .slice(0, 5);
  if (retry.length) {
    total += retry.length;
    const again = (await pool(retry, (c) => evaluate(c, c.scale * (target / c.distance)))).filter(Boolean);
    found = [...found, ...again];
  }
  // Third try: the 4 best that cross an avoided area, re-routed around what they cross.
  const crossers = found.filter(c => c.closedM > CLOSED_OK_M)
    .sort((a, b) => (b.score + 80 + b.closedM / 20) - (a.score + 80 + a.closedM / 20)).slice(0, 4);
  if (crossers.length) {
    total += crossers.length;
    const fixed = (await pool(crossers, (c) => {
      const exclude = excludeBudget(c.crossed);
      return exclude.length ? evaluate(c, c.scale, exclude) : Promise.resolve(null);
    })).filter(Boolean);
    found = [...found, ...fixed];
  }
  found.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const c of found) {
    if (picked.length === 3) break;
    if (picked.every(p => jaccard(p.cells, c.cells) < 0.6)) picked.push(c);
  }
  return picked;
}
