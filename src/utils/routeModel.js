// src/utils/routeModel.js — the route builder's pure logic (no map, no network), so it's testable.
// A route is a list of waypoints; between consecutive waypoints is a "leg": the snapped path from
// Valhalla when we have it, else a straight line. Legs are looked up in a cache keyed by the two
// endpoints, so editing one waypoint only re-routes the two legs that touch it.

// Where a new route's map opens when the browser won't share a location.
export const DEFAULT_CENTER = [32.08, 34.78];
export const MAX_WAYPOINTS = 500; // same cap as the server (running.js MAX_WAYPOINTS)

const R = 6371008.8, rad = Math.PI / 180;
export function haversine([lat1, lng1], [lat2, lng2]) {
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
export function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += haversine(pts[i - 1], pts[i]);
  return d;
}

const r6 = (n) => Math.round(n * 1e6) / 1e6;
export const legKey = (a, b) => `${r6(a[0])},${r6(a[1])}|${r6(b[0])},${r6(b[1])}`;

// The leg a→b: cached a→b, else cached b→a reversed (foot routes are symmetric enough), else straight.
export function legPath(cache, a, b) {
  const fwd = cache.get(legKey(a, b));
  if (fwd) return fwd;
  const back = cache.get(legKey(b, a));
  if (back) return [...back].reverse();
  return [a, b];
}

// Full polyline for the route, legs joined without duplicating the shared points.
export function buildGeometry(waypoints, cache, snap = true) {
  if (waypoints.length < 2) return waypoints.slice();
  const out = [waypoints[0]];
  for (let i = 1; i < waypoints.length; i++) {
    const leg = snap ? legPath(cache, waypoints[i - 1], waypoints[i]) : [waypoints[i - 1], waypoints[i]];
    out.push(...leg.slice(1));
  }
  return out;
}

// Legs that still need routing (not cached either way and not known to have failed).
export function missingLegs(waypoints, cache, failed) {
  const out = [];
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1], b = waypoints[i];
    const k = legKey(a, b);
    if (!cache.has(k) && !cache.has(legKey(b, a)) && !failed.has(k)) out.push([a, b]);
  }
  return out;
}

// Edits. Each returns a NEW array (or the same one when nothing changes), so undo is a stack of arrays.
export function addWaypoint(wps, p) {
  if (wps.length >= MAX_WAYPOINTS) return wps;
  return [...wps, [r6(p[0]), r6(p[1])]];
}
export function moveWaypoint(wps, i, p) {
  if (i < 0 || i >= wps.length) return wps;
  const next = wps.slice();
  next[i] = [r6(p[0]), r6(p[1])];
  return next;
}
export function removeWaypoint(wps, i) {
  if (i < 0 || i >= wps.length) return wps;
  return wps.filter((_, k) => k !== i);
}
// Out & back: run the route, then retrace it to the start.
export function outAndBack(wps) {
  if (wps.length < 2) return wps;
  const back = wps.slice(0, -1).reverse();
  if (wps.length + back.length > MAX_WAYPOINTS) return wps;
  return [...wps, ...back];
}
// Loop: close the route back to the first waypoint (routed like any other leg).
export function loopToStart(wps) {
  if (wps.length < 2 || wps.length >= MAX_WAYPOINTS) return wps;
  const a = wps[0], b = wps[wps.length - 1];
  if (a[0] === b[0] && a[1] === b[1]) return wps;
  return [...wps, a];
}

// Seeds the leg cache from a saved route's geometry: split it at the points nearest each waypoint,
// in order, so opening a saved route doesn't re-route every leg.
export function seedCacheFromGeometry(waypoints, geometry) {
  const cache = new Map();
  if (!geometry || geometry.length < 2 || waypoints.length < 2) return cache;
  let from = 0;
  const idx = [0];
  for (let w = 1; w < waypoints.length; w++) {
    let best = from, bestD = Infinity;
    const last = w === waypoints.length - 1;
    for (let i = from; i < geometry.length; i++) {
      const d = haversine(geometry[i], waypoints[w]);
      if (d < bestD) { bestD = d; best = i; }
      if (!last && bestD < 5 && d > 200) break; // found it and moved on
    }
    idx.push(last ? geometry.length - 1 : best);
    from = best;
  }
  for (let w = 1; w < waypoints.length; w++) {
    const leg = geometry.slice(idx[w - 1], idx[w] + 1);
    if (leg.length >= 2) cache.set(legKey(waypoints[w - 1], waypoints[w]), [waypoints[w - 1], ...leg.slice(1, -1), waypoints[w]]);
  }
  return cache;
}

// Elevation gain with the same 2 m hysteresis the server uses for imported runs.
export function elevationGain(heights) {
  let gain = 0, ref = null;
  for (const h of heights) {
    if (!Number.isFinite(h)) continue;
    if (ref === null || h < ref) ref = h;
    else if (h - ref >= 2) { gain += h - ref; ref = h; }
  }
  return Math.round(gain);
}
