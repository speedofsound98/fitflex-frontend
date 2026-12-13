// src/utils/closedAreas.js — places a runner usually can't pass through even though the map draws open
// paths inside: campuses, schools, hospitals, prisons, military land, and areas tagged private.
// (In OpenStreetMap the Hebrew University's Givat Ram campus has no access tag and most of its gates
// don't say they're locked, so routers happily send you through.) Fetched from the browser, like
// Valhalla: our server never calls third-party URLs (SSRF rule). Any failure → [] and the page says so.
import { haversine, simplifyToWaypoints } from './routeModel';

// Main server first, then a mirror (the main one is often at capacity).
export const OVERPASS_URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const TIMEOUT_MS = 15000;
const MAX_AREAS = 400;
const AMENITIES = 'university|college|school|kindergarten|hospital|prison';

export function overpassQuery([s, w, n, e]) {
  const bb = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:20];(`
    + `way["amenity"~"^(${AMENITIES})$"]${bb};relation["amenity"~"^(${AMENITIES})$"]${bb};`
    + `way["landuse"="military"]${bb};relation["landuse"="military"]${bb};`
    + `way["access"~"^(private|no)$"]["highway"!~"."]["barrier"!~"."]${bb};`
    + `);out geom ${MAX_AREAS * 2};`;
}

export function bboxAround([lat, lng], radiusM) {
  const dLat = radiusM / 111320, dLng = radiusM / (111320 * Math.cos(lat * Math.PI / 180));
  const r = (v) => Math.round(v * 1e5) / 1e5;
  return [r(lat - dLat), r(lng - dLng), r(lat + dLat), r(lng + dLng)];
}

const okPt = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
const toLL = (g) => (Array.isArray(g) ? g.filter(okPt).map(p => [p.lat, p.lon]) : []);
const same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

// Join a relation's outer ways (in any order and direction) into closed rings.
export function stitchRings(segments) {
  const left = segments.filter(s => s.length >= 2).map(s => s.slice());
  const rings = [];
  while (left.length) {
    let ring = left.shift();
    let grew = true;
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const s = left[i], end = ring[ring.length - 1];
        if (same(s[0], end)) ring = ring.concat(s.slice(1));
        else if (same(s[s.length - 1], end)) ring = ring.concat(s.slice().reverse().slice(1));
        else continue;
        left.splice(i, 1); grew = true; break;
      }
    }
    if (same(ring[0], ring[ring.length - 1]) && ring.length >= 4) rings.push(ring);
  }
  return rings;
}

export function ringBox(ring) {
  let s = 90, w = 180, n = -90, e = -180;
  for (const [la, lo] of ring) { if (la < s) s = la; if (la > n) n = la; if (lo < w) w = lo; if (lo > e) e = lo; }
  return [s, w, n, e];
}

// Overpass JSON → [{ id, kind, name, ring: [[lat, lng], …] (closed), box }]
export function parseAreas(data) {
  const out = [];
  for (const el of data?.elements || []) {
    if (out.length >= MAX_AREAS) break;
    const tags = el.tags || {};
    const kind = tags.amenity && new RegExp(`^(${AMENITIES})$`).test(tags.amenity) ? tags.amenity
      : tags.landuse === 'military' ? 'military' : /^(private|no)$/.test(tags.access || '') ? 'private' : null;
    if (!kind) continue;
    const name = typeof tags.name === 'string' ? tags.name.slice(0, 80) : '';
    let rings = [];
    if (el.type === 'way') {
      const r = toLL(el.geometry);
      if (r.length >= 4 && same(r[0], r[r.length - 1])) rings = [r];
    } else if (el.type === 'relation') {
      rings = stitchRings((el.members || []).filter(m => m.type === 'way' && m.role === 'outer').map(m => toLL(m.geometry)));
    }
    for (const ring of rings) out.push({ id: `${el.type}/${el.id}`, kind, name, ring, box: ringBox(ring) });
  }
  return out;
}

// Overpass reports refusals and timeouts as a normal-looking reply: {"error": …} or a "remark".
export function overpassFailed(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.elements)) return true;
  if (data.error) return true;
  return typeof data.remark === 'string' && /error|timed out|out of memory|runtime/i.test(data.remark);
}

// One lookup per area for 10 minutes (suggesting again, or another distance from the same pin).
const cache = new Map();
export const _clearCache = () => { cache.clear(); indexes.clear(); tileCache.clear(); };

// ---------- prebuilt tiles (scripts/closed-areas/build.sh → public/closed-areas/<region>/) ----------
// Fast and reliable: served with the app, no third party at planning time. Where they don't cover
// the start pin, we fall back to Overpass.
export const TILE_BASES = ['/closed-areas/il'];
const indexes = new Map();
const tileCache = new Map();

async function getJson(url, signal) {
  const res = await fetch(url, { signal, credentials: 'same-origin' });
  if (!res.ok) return null;
  return res.json();
}

function tileAreas(key, data) {
  const out = [];
  for (const a of data?.areas || []) {
    const ring = Array.isArray(a.r) ? a.r.filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) : [];
    if (ring.length < 4 || typeof a.k !== 'string') continue;
    out.push({ id: `${a.k}:${ring[0][0]},${ring[0][1]}:${ring.length}`, kind: a.k, name: typeof a.n === 'string' ? a.n.slice(0, 80) : '', ring, box: ringBox(ring) });
  }
  return out;
}

// Areas from prebuilt tiles around the point, or null when no region's tiles cover it.
export async function localClosedAreas(center, radiusM, { signal, bases = TILE_BASES } = {}) {
  for (const base of bases) {
    if (!indexes.has(base)) indexes.set(base, getJson(`${base}/index.json`).catch(() => null));
    const index = await indexes.get(base);
    const b = index?.bounds;
    if (!index || !Array.isArray(index.tiles) || !Array.isArray(b)) continue;
    if (center[0] < b[0] || center[0] > b[2] || center[1] < b[1] || center[1] > b[3]) continue;
    const [s, w, n, e] = bboxAround(center, radiusM);
    const T = index.tile || 0.1;
    const have = new Set(index.tiles);
    const keys = [];
    for (let ty = Math.floor(s / T); ty <= Math.floor(n / T); ty++) for (let tx = Math.floor(w / T); tx <= Math.floor(e / T); tx++) if (have.has(`${ty}_${tx}`)) keys.push(`${ty}_${tx}`);
    const seen = new Set(), out = [];
    for (const key of keys) {
      const url = `${base}/${key}.json`;
      if (!tileCache.has(url)) tileCache.set(url, getJson(url, signal).then(d => tileAreas(key, d)).catch((e) => { tileCache.delete(url); throw e; }));
      for (const a of await tileCache.get(url)) {
        if (seen.has(a.id)) continue; // an area touching several tiles is in each
        seen.add(a.id);
        if (a.box[2] >= s && a.box[0] <= n && a.box[3] >= w && a.box[1] <= e) out.push(a);
      }
    }
    return out;
  }
  return null;
}

// Prebuilt tiles where we have them, else Overpass (from the browser).
export async function closedAreasNear(center, radiusM, opts = {}) {
  const local = await localClosedAreas(center, radiusM, opts);
  if (local) return { areas: local, source: 'tiles' };
  return { areas: await fetchClosedAreas(center, radiusM, opts), source: 'overpass' };
}

export async function fetchClosedAreas(center, radiusM, { signal, urls = OVERPASS_URLS } = {}) {
  const box = bboxAround([Math.round(center[0] * 200) / 200, Math.round(center[1] * 200) / 200], Math.ceil(radiusM / 1000) * 1000 + 600);
  const key = box.join(',');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.areas;
  const body = `data=${encodeURIComponent(overpassQuery(box))}`;
  for (const url of urls) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort);
    try {
      const res = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body,
        signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin',
      });
      if (!res.ok) continue;
      const text = await res.text();
      if (text.length > 20_000_000 || text[0] !== '{') continue;
      const data = JSON.parse(text);
      if (overpassFailed(data)) continue;
      const areas = parseAreas(data);
      cache.set(key, { at: Date.now(), areas });
      if (cache.size > 20) cache.delete(cache.keys().next().value);
      return areas;
    } catch (e) {
      if (signal?.aborted) throw e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }
  throw new Error('closed areas: unavailable');
}

// ---------- geometry ----------

export function insideRing([y, x], ring) {
  let r = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i], [yj, xj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
  }
  return r;
}
const inBox = ([y, x], [s, w, n, e]) => y >= s && y <= n && x >= w && x <= e;
export const insideArea = (p, a) => inBox(p, a.box) && insideRing(p, a.ring);

// A "can't pass here" spot → a small octagon area.
export function spotArea({ id, lat, lng, radius_m = 40, note = '' }) {
  const ring = [];
  for (let i = 0; i <= 8; i++) {
    const t = (i % 8) * Math.PI / 4;
    ring.push([lat + (radius_m / 110540) * Math.sin(t), lng + (radius_m / (111320 * Math.cos(lat * Math.PI / 180))) * Math.cos(t)]);
  }
  return { id: `spot/${id}`, kind: 'spot', name: note || '', ring, box: ringBox(ring), spotId: id };
}

// Which areas to avoid: not one your start pin is in (you're already inside), and not one you've run
// through before (≥ 3 of your heatmap cells inside: it's open to you). Your own spots always count.
export function areasToAvoid(areas, { start, heat }) {
  return areas.filter(a => {
    if (a.kind === 'spot') return true;
    if (start && insideArea(start, a)) return false;
    if (heat?.map?.size) {
      let hits = 0;
      const [s, w, n, e] = a.box;
      for (let cy = Math.floor(s / heat.cell.lat); cy <= Math.floor(n / heat.cell.lat); cy++) {
        for (let cx = Math.floor(w / heat.cell.lng); cx <= Math.floor(e / heat.cell.lng); cx++) {
          if (heat.map.has(`${cy},${cx}`) && insideRing([(cy + 0.5) * heat.cell.lat, (cx + 0.5) * heat.cell.lng], a.ring) && ++hits >= 3) return false;
        }
      }
    }
    return true;
  });
}

// Metres of the path inside avoided areas, and which areas (largest first).
export function crossings(geometry, areas) {
  const per = new Map();
  for (let i = 1; i < geometry.length; i++) {
    const a = geometry[i - 1], b = geometry[i];
    const d = haversine(a, b), steps = Math.max(1, Math.ceil(d / 10));
    for (let s = 0; s < steps; s++) {
      const p = [a[0] + (b[0] - a[0]) * (s + 0.5) / steps, a[1] + (b[1] - a[1]) * (s + 0.5) / steps];
      for (const ar of areas) if (insideArea(p, ar)) { per.set(ar, (per.get(ar) || 0) + d / steps); break; }
    }
  }
  const list = [...per].sort((x, y) => y[1] - x[1]).map(([area, m]) => ({ area, m: Math.round(m) }));
  return { metres: list.reduce((s, x) => s + x.m, 0), areas: list };
}

// A loop stop that lands inside an avoided area forces the route in: push it out, away from the
// area's centre, in 50 m steps (up to 1.5 km).
export function nudgeOut(p, areas) {
  const hit = areas.find(a => insideArea(p, a));
  if (!hit) return p;
  const [s, w, n, e] = hit.box;
  const cy = (s + n) / 2, cx = (w + e) / 2;
  let dy = p[0] - cy, dx = (p[1] - cx) * Math.cos(cy * Math.PI / 180);
  const len = Math.hypot(dy, dx) || 1;
  dy /= len; dx /= len;
  for (let m = 50; m <= 1500; m += 50) {
    const q = [p[0] + (dy * m) / 110540, p[1] + (dx * m) / (111320 * Math.cos(p[0] * Math.PI / 180))];
    if (!areas.some(a => insideArea(q, a))) return [Math.round(q[0] * 1e6) / 1e6, Math.round(q[1] * 1e6) / 1e6];
  }
  return p;
}

// Valhalla's public server takes ≤ 100 polygon vertices and ≤ 10 km of outline per request:
// pick the crossed areas (largest crossing first), simplified, until the budget runs out.
// Returns rings as [lon, lat] for Valhalla.
export function excludeBudget(crossed, { maxVertices = 100, maxPerimeter = 9500 } = {}) {
  const out = [];
  let verts = 0, perim = 0;
  for (const { area } of crossed) {
    const simple = simplifyToWaypoints(area.ring, { tolerance: 8, max: 24 });
    if (simple.length < 4) continue;
    let p = 0;
    for (let i = 1; i < simple.length; i++) p += haversine(simple[i - 1], simple[i]);
    if (verts + simple.length > maxVertices || perim + p > maxPerimeter) continue;
    verts += simple.length; perim += p;
    out.push(simple.map(([la, lo]) => [lo, la]));
  }
  return out;
}
