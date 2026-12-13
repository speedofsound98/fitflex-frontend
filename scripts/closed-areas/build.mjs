// scripts/closed-areas/build.mjs — turns an OpenStreetMap extract into the closed-area tiles the route
// suggestions use (public/closed-areas/<region>/): campuses, schools, kindergartens, hospitals, prisons,
// military land and areas tagged access=private/no. Run via build.sh (it does the osmium steps).
//
//   node build.mjs <areas.geojsonseq> <out-dir> <source-label>
//
// Output: index.json (tile list, date, source, licence) + one JSON per 0.1° × 0.1° tile with the
// areas touching it: { v: 1, areas: [{ k: kind, n: name, r: [[lat, lng], …] }] }.
// Data © OpenStreetMap contributors, ODbL: the tiles are a derived database under the same licence.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const [, , input, outDir, source = 'OpenStreetMap'] = process.argv;
if (!input || !outDir) { console.error('usage: node build.mjs <areas.geojsonseq> <out-dir> [source]'); process.exit(1); }

const AMENITY = new Set(['university', 'college', 'school', 'kindergarten', 'hospital', 'prison']);
const TILE = 0.1;
const MAX_PTS = 60;

function kindOf(p) {
  if (AMENITY.has(p.amenity)) return p.amenity;
  if (p.landuse === 'military') return 'military';
  if ((p.access === 'private' || p.access === 'no') && !p.highway && !p.barrier) return 'private';
  return null;
}

// Douglas–Peucker on a local flat projection, tolerance in metres; keeps the ring closed.
function simplify(ring, tol) {
  const lat0 = ring[0][1] * Math.PI / 180;
  const xy = ring.map(([lng, lat]) => [lng * 111320 * Math.cos(lat0), lat * 110540]);
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const seg = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, bd = tol;
    for (let i = a + 1; i < b; i++) { const d = seg(xy[i], xy[a], xy[b]); if (d > bd) { bd = d; best = i; } }
    if (best < 0 && b - a > 1 && Math.hypot(xy[b][0] - xy[a][0], xy[b][1] - xy[a][1]) < tol) best = (a + b) >> 1;
    if (best >= 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return ring.filter((_, i) => keep[i]);
}

const r5 = (v) => Math.round(v * 1e5) / 1e5;
const tiles = new Map(); // "ty_tx" → areas
let read = 0, kept = 0, points = 0;
const kinds = {};

const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
for await (const raw of rl) {
  const line = raw.replace(/^\x1e/, '').trim();
  if (!line) continue;
  read++;
  let f;
  try { f = JSON.parse(line); } catch { continue; }
  const kind = kindOf(f.properties || {});
  const g = f.geometry;
  if (!kind || !g) continue;
  const outers = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map(p => p[0]) : [];
  const name = typeof f.properties.name === 'string' ? f.properties.name.slice(0, 80) : '';
  for (const outer of outers) {
    if (!Array.isArray(outer) || outer.length < 4) continue;
    let tol = 4, s = simplify(outer, tol);
    while (s.length > MAX_PTS && tol < 200) { tol *= 1.6; s = simplify(outer, tol); }
    if (s.length < 4) continue;
    const r = s.map(([lng, lat]) => [r5(lat), r5(lng)]);
    let south = 90, west = 180, north = -90, east = -180;
    for (const [la, lo] of r) { south = Math.min(south, la); north = Math.max(north, la); west = Math.min(west, lo); east = Math.max(east, lo); }
    const area = { k: kind, ...(name ? { n: name } : {}), r };
    for (let ty = Math.floor(south / TILE); ty <= Math.floor(north / TILE); ty++) {
      for (let tx = Math.floor(west / TILE); tx <= Math.floor(east / TILE); tx++) {
        const key = `${ty}_${tx}`;
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key).push(area);
      }
    }
    kept++; points += r.length; kinds[kind] = (kinds[kind] || 0) + 1;
  }
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
let bytes = 0;
for (const [key, areas] of tiles) {
  const body = JSON.stringify({ v: 1, areas });
  bytes += body.length;
  fs.writeFileSync(path.join(outDir, `${key}.json`), body);
}
let bounds = [90, 180, -90, -180];
for (const key of tiles.keys()) {
  const [ty, tx] = key.split('_').map(Number);
  bounds = [Math.min(bounds[0], ty * TILE), Math.min(bounds[1], tx * TILE), Math.max(bounds[2], (ty + 1) * TILE), Math.max(bounds[3], (tx + 1) * TILE)];
}
const index = {
  v: 1, tile: TILE, bounds: bounds.map(v => Math.round(v * 10) / 10), built: new Date().toISOString().slice(0, 10), source,
  licence: 'Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)',
  tiles: [...tiles.keys()].sort(),
};
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index));
console.log(JSON.stringify({ features_read: read, areas: kept, points, kinds, tiles: tiles.size, mb: +(bytes / 1e6).toFixed(2) }));
