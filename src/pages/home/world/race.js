// race.js — the running track and the timed lap, as plain functions (no three.js), so they can be
// tested. World units are metres; x is east, z is south (towards the camera), y is up.
//
// The track is a stadium: two straights joined by half circles around an infield you can't cross.
// You start just past the line on the near straight, run east, round the far side and come back.
// Three gates (east bend, far straight, west bend) and then the line must be crossed in order,
// each in the running direction. Gates reach from the infield outwards, so the only way round is
// round the infield: the shortest lap hugs the inner kerb.
//
// The backend (fitflex-backend/race.js) refuses laps faster than this course allows at TOP_SPEED.
// If you change the track or the speeds, change MIN_SPLITS_MS / MIN_TOTAL_MS there too
// (race.test.js prints the numbers).

export const TRACK = {
  cx: 0, cz: -18,  // centre of the infield
  half: 15,        // half the length of a straight
  r: 10,           // inner radius of the bends (= half the infield's width)
  w: 5,            // track width (lanes)
};
export const RUN_SPEED = 6;    // m/s, walking pace in this world is a jog
export const TOP_SPEED = 9;    // m/s with Shift
export const RUNNER_R = 0.4;   // the runner's body, for collisions
export const COUNTDOWN_MS = 3000;
export const COURSE = 'track';

const { cx, cz, half, r, w } = TRACK;
const FAR = 60; // how far gates reach outwards

// Where the runner stands at "go": just past the line, in lane 1, facing east.
export const START = { x: cx + 1.5, z: cz + r + 1, heading: Math.PI / 2 };

// Gates: a segment [a, b] and the direction you must be moving to count.
export const GATES = [
  { a: [cx + half + r, cz], b: [cx + half + r + FAR, cz], dir: [0, -1] },   // east bend, heading north
  { a: [cx, cz - r], b: [cx, cz - r - FAR], dir: [-1, 0] },                 // far straight, heading west
  { a: [cx - half - r, cz], b: [cx - half - r - FAR, cz], dir: [0, 1] },    // west bend, heading south
  { a: [cx, cz + r], b: [cx, cz + r + FAR], dir: [1, 0] },                  // the line, heading east
];

// Does the step p→q cross segment a→b? A step counts when it starts strictly on one side and ends
// on the line or past it, so landing exactly on the line counts once (the next step starts on it,
// not strictly beside it).
export function crosses(p, q, a, b) {
  const d = (u, v, t) => (v[0] - u[0]) * (t[1] - u[1]) - (v[1] - u[1]) * (t[0] - u[0]);
  const d1 = d(a, b, p), d2 = d(a, b, q), d3 = d(p, q, a), d4 = d(p, q, b);
  return ((d1 > 0 && d2 <= 0) || (d1 < 0 && d2 >= 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

// Push a point out of the infield (a stadium of radius r around the segment between the bend
// centres). Returns the corrected [x, z].
export function outOfInfield([x, z], pad = RUNNER_R) {
  const px = Math.max(cx - half, Math.min(cx + half, x));
  const dx = x - px, dz = z - cz, d = Math.hypot(dx, dz), min = r + pad;
  if (d >= min) return [x, z];
  if (d < 1e-6) return [x, cz + min];
  return [px + dx / d * min, cz + dz / d * min];
}

// Is a point on the track surface (between the inner kerb and the outer edge)?
export function onTrack([x, z]) {
  const px = Math.max(cx - half, Math.min(cx + half, x));
  const d = Math.hypot(x - px, z - cz);
  return d >= r && d <= r + w;
}

// The shortest legal distance from the start to each gate, hugging the kerb at `radius`:
// what the backend's floors are based on.
export function shortestSplits(radius = r + RUNNER_R) {
  const quarter = Math.PI * radius / 2;
  const s1 = (cx + half - START.x) + quarter;
  return [s1, quarter + half, quarter + half, quarter + half];
}

// The lap: idle → countdown → running → finished. Times are in ms from a monotonic clock.
export function createRace() {
  return { state: 'idle', goAt: 0, next: 0, splits: [], time: null };
}

export function startCountdown(race, now) {
  return { ...createRace(), state: 'countdown', goAt: now + COUNTDOWN_MS };
}

// Advance with one movement step p→q at time `now`.
export function stepRace(race, p, q, now) {
  if (race.state === 'countdown') return now >= race.goAt ? { ...race, state: 'running' } : race;
  if (race.state !== 'running') return race;
  const g = GATES[race.next];
  const moving = [q[0] - p[0], q[1] - p[1]];
  if (!crosses(p, q, g.a, g.b) || moving[0] * g.dir[0] + moving[1] * g.dir[1] <= 0) return race;
  const split = Math.round(now - race.goAt);
  const splits = [...race.splits, split];
  if (race.next === GATES.length - 1) return { ...race, state: 'finished', splits, time: split, next: race.next + 1 };
  return { ...race, splits, next: race.next + 1 };
}

export const elapsed = (race, now) => (race.state === 'running' ? Math.max(0, now - race.goAt) : race.time ?? 0);

// 13456 → "13.45"; 75310 → "1:15.31"
export function formatLap(ms) {
  if (ms == null || !Number.isFinite(ms)) return '–';
  const cs = Math.floor(ms / 10), s = Math.floor(cs / 100), m = Math.floor(s / 60);
  const rest = `${String(s % 60).padStart(m ? 2 : 1, '0')}.${String(cs % 100).padStart(2, '0')}`;
  return m ? `${m}:${rest}` : rest;
}
