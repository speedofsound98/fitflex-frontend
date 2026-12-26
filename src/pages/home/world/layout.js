// layout.js — where everything stands in the home page world, and how the runner bumps into it.
// Plain data and functions (no three.js), shared by the scene, the HUD and the tests.
// Coordinates as in race.js: x east, z south, metres. The runner starts on the plaza, south of
// the track, looking north at it.

import { TRACK, RUNNER_R, outOfInfield } from './race';

export const ISLAND_R = 78;              // the walkable ground; water beyond
export const SPAWN = { x: 0, z: 18, heading: Math.PI }; // facing north (−z)
export const BOARD = { x: 0, z: TRACK.cz - TRACK.r - TRACK.w - 8, w: 16, h: 9 };

// Signposts to the rest of the site. `to` is a route; `auth` picks the variant for who's here.
export const SIGNS = [
  { id: 'studios', x: -9, z: 24, to: '/studios', color: '#b24c17' },
  { id: 'pricing', x: -15, z: 32, to: '/pricing', color: '#2c3e50' },
  { id: 'groups', x: -4, z: 34, to: '/groups', color: '#2c3e50' },
  { id: 'blog', x: 6, z: 34, to: '/blog', color: '#2c3e50' },
  { id: 'account', x: 9, z: 24, to: { guest: '/signup', user: '/dashboard', studio: '/studio' }, color: '#b24c17' },
  { id: 'running', x: 16, z: 32, to: { guest: '/signup', user: '/running', studio: '/studio' }, color: '#2c3e50' },
  { id: 'forStudios', x: 26, z: 44, to: { guest: '/signup?role=studio', user: '/signup?role=studio', studio: '/studio' }, color: '#6b4b63' },
];

// Small boards with one true fact each (text in landing.facts.<id>).
export const FACTS = [
  { id: 'oneBalance', x: -24, z: 14 },
  { id: 'cancel', x: -30, z: 46 },
  { id: 'imports', x: 38, z: 2 },
  { id: 'suggest', x: 44, z: -20 },
  { id: 'bilingual', x: -44, z: -24 },
  { id: 'private', x: 30, z: 18 },
];

// Areas for the different ways of moving. Each has props and a sign to matching studios.
export const ZONES = [
  { id: 'yoga', x: -40, z: 30, q: 'yoga', color: '#6f8f88' },
  { id: 'strength', x: 42, z: 34, q: 'strength', color: '#2c3e50' },
  { id: 'pilates', x: -48, z: 2, q: 'pilates', color: '#7e5c75' },
  { id: 'hiit', x: 50, z: -2, q: 'hiit', color: '#b24c17' },
];

// The race start box (in front of the runner's start position, on the track).
export const START_PAD = { x: TRACK.cx + 1.5, z: TRACK.cz + TRACK.r + 1, r: 1.8 };

// A tiny seeded random, so the trees grow in the same places every visit.
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const near = (x, z, list, d) => list.some(p => Math.hypot(p.x - x, p.z - z) < d);
const inTrackArea = (x, z) => Math.abs(x - TRACK.cx) < TRACK.half + TRACK.r + TRACK.w + 6
  && Math.abs(z - TRACK.cz) < TRACK.r + TRACK.w + 6;

export function trees(count = 90, seed = 7) {
  const rand = rng(seed), out = [];
  const keepClear = [...SIGNS, ...FACTS, ...ZONES.map(z => ({ ...z })), SPAWN, BOARD];
  for (let i = 0; out.length < count && i < count * 40; i++) {
    const a = rand() * Math.PI * 2, d = 18 + rand() * (ISLAND_R - 22);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (inTrackArea(x, z) || near(x, z, keepClear, 9) || near(x, z, out, 4.5)) continue;
    // keep a walkway from the plaza to the track open
    if (Math.abs(x) < 6 && z > TRACK.cz && z < 40) continue;
    out.push({ x, z, s: 0.8 + rand() * 0.7, kind: rand() < 0.65 ? 'round' : 'cone' });
  }
  return out;
}

// Solid things, as circles { x, z, r }.
export function colliders(treeList) {
  const c = [];
  for (const t of treeList) c.push({ x: t.x, z: t.z, r: 0.6 * t.s });
  for (const s of SIGNS) c.push({ x: s.x, z: s.z, r: 0.5 });
  for (const f of FACTS) c.push({ x: f.x, z: f.z, r: 0.9 });
  for (let i = -3; i <= 3; i++) c.push({ x: BOARD.x + i * (BOARD.w / 7), z: BOARD.z, r: 1.4 });
  // each area's signpost, and its bigger props (offsets match Scenery.jsx)
  const PROPS = { yoga: [], strength: [[-1.4, -1.5, 0.4], [1.4, -1.5, 0.4], [0, -1.5, 0.5]], pilates: [[-1.6, -0.5, 0.9], [1.6, -0.5, 0.9]], hiit: [[-2, -1.5, 0.6], [-0.8, -1.5, 0.6], [0.5, -1.5, 0.6]] };
  for (const zn of ZONES) {
    c.push({ x: zn.x, z: zn.z + 3.6, r: 0.5 });
    for (const [dx, dz, r] of PROPS[zn.id]) c.push({ x: zn.x + dx, z: zn.z + dz, r });
  }
  return c;
}

// Keep the runner on the island, off the infield and out of solid things.
export function resolve([x, z], solid) {
  let p = outOfInfield([x, z]);
  for (const c of solid) {
    const dx = p[0] - c.x, dz = p[1] - c.z, d = Math.hypot(dx, dz), min = c.r + RUNNER_R;
    if (d < min) p = d < 1e-6 ? [c.x + min, c.z] : [c.x + dx / d * min, c.z + dz / d * min];
  }
  const d = Math.hypot(p[0], p[1]), max = ISLAND_R - 1.5;
  if (d > max) p = [p[0] / d * max, p[1] / d * max];
  return p;
}

// Things you can use when standing next to them, nearest first within reach.
export function interactables() {
  return [
    ...SIGNS.map(s => ({ kind: 'sign', id: s.id, x: s.x, z: s.z + 1.6, reach: 2.6, to: s.to })),
    ...ZONES.map(z => ({ kind: 'zone', id: z.id, x: z.x, z: z.z + 5, reach: 3, to: `/studios?q=${encodeURIComponent(z.q)}` })),
    ...FACTS.map(f => ({ kind: 'fact', id: f.id, x: f.x, z: f.z + 1.8, reach: 3 })),
    { kind: 'race', id: 'start', x: START_PAD.x, z: START_PAD.z, reach: START_PAD.r + 0.6 },
    { kind: 'board', id: 'board', x: BOARD.x, z: BOARD.z + 3, reach: 5 },
  ];
}

export function nearest(list, x, z) {
  let best = null, bd = Infinity;
  for (const it of list) {
    const d = Math.hypot(it.x - x, it.z - z);
    if (d <= it.reach && d < bd) { best = it; bd = d; }
  }
  return best;
}

export const linkFor = (to, role) => (typeof to === 'string' ? to : to[role === 'user' || role === 'studio' ? role : 'guest']);
