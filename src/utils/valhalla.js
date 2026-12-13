// src/utils/valhalla.js — foot-path routing and elevation from the public Valhalla server (FOSSGIS,
// no key). Called from the browser on purpose: our server never fetches third-party URLs (SSRF rule).
// Every failure throws, and the builder falls back to straight lines.

export const VALHALLA = 'https://valhalla1.openstreetmap.de';
const TIMEOUT_MS = 8000;

// Google polyline algorithm at 1e6 precision (Valhalla's shape format) → [[lat, lng], …]
export function decodePolyline6(str) {
  const out = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const which of [0, 1]) {
      let shift = 0, result = 0, b;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta; else lng += delta;
    }
    out.push([lat / 1e6, lng / 1e6]);
  }
  return out;
}

async function post(path, body, signal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  signal?.addEventListener('abort', () => ctrl.abort());
  try {
    const res = await fetch(`${VALHALLA}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal,
      credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin',
    });
    if (!res.ok) throw new Error(`valhalla ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const ok = (p) => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])
  && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;

// The walking path from a to b, as [[lat, lng], …] starting at a and ending at b.
export async function routeLeg(a, b, { signal } = {}) {
  const data = await post('/route', {
    locations: [{ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }],
    costing: 'pedestrian',
    directions_type: 'none',
  }, signal);
  const shape = data?.trip?.legs?.[0]?.shape;
  if (typeof shape !== 'string' || shape.length > 2_000_000) throw new Error('valhalla: no shape');
  const pts = decodePolyline6(shape).filter(ok);
  if (pts.length < 2 || pts.length > 20000) throw new Error('valhalla: bad shape');
  // pin the ends to the waypoints the runner placed
  return [a, ...pts.slice(1, -1), b];
}

// One request through several stops (a suggested loop): the walking path of each leg, ends pinned
// to the stops. Optional pedestrian costing options (e.g. { use_hills: 0.2 }) and areas to go around
// (`exclude`: rings of [lon, lat]; the public server allows ≤ 100 vertices / 10 km of outline in all).
export async function routeVia(stops, { signal, costingOptions, exclude } = {}) {
  if (!Array.isArray(stops) || stops.length < 2 || stops.length > 20 || !stops.every(ok)) throw new Error('valhalla: bad stops');
  const data = await post('/route', {
    locations: stops.map(([lat, lon]) => ({ lat, lon })),
    costing: 'pedestrian',
    ...(costingOptions ? { costing_options: { pedestrian: costingOptions } } : {}),
    ...(exclude?.length ? { exclude_polygons: exclude } : {}),
    directions_type: 'none',
  }, signal);
  const legs = data?.trip?.legs;
  if (!Array.isArray(legs) || legs.length !== stops.length - 1) throw new Error('valhalla: no legs');
  return legs.map((leg, i) => {
    const shape = leg?.shape;
    if (typeof shape !== 'string' || shape.length > 2_000_000) throw new Error('valhalla: no shape');
    const pts = decodePolyline6(shape).filter(ok);
    if (pts.length < 2 || pts.length > 20000) throw new Error('valhalla: bad shape');
    return [stops[i], ...pts.slice(1, -1), stops[i + 1]];
  });
}

// Heights along a path (sampled to ≤ 250 points): [{ d: metres from start, h: metres }]
export async function heightProfile(points, { signal } = {}) {
  if (!points || points.length < 2) return [];
  const step = Math.max(1, Math.ceil(points.length / 250));
  const shape = points.filter((_, i) => i % step === 0 || i === points.length - 1).map(([lat, lon]) => ({ lat, lon }));
  const data = await post('/height', { range: true, shape }, signal);
  const rh = data?.range_height;
  if (!Array.isArray(rh)) throw new Error('valhalla: no heights');
  return rh.filter(r => Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1])).map(([d, h]) => ({ d, h }));
}
