// years.js — one entry per year. A new year is a new entry here; old ones keep working at /running/wrapped/<year>.
// How to change or add things: README.md in this folder.
//   from/until  when the link to it shows on /running (the page itself works any time)
//   looks       colour sets from the sport's file, the first is the default
//   scenes      [scene, seconds] in order. A scene without data for this member is left out.
export const YEARS = {
  2026: {
    from: '2026-12-01',
    until: '2027-01-31',
    sports: {
      running: {
        looks: ['dawn', 'night', 'track'],
        scenes: [
          ['open', 3], ['distance', 3.6], ['months', 4], ['longest', 3.4], ['bests', 4],
          ['rhythm', 3.2], ['days', 4], ['climb', 3.2], ['together', 3.2], ['close', 4.5],
        ],
      },
    },
  },
};

export const LATEST = Math.max(...Object.keys(YEARS).map(Number));

// The year whose link should show today, or null.
export function yearInSeason(today) {
  const hit = Object.entries(YEARS).find(([, y]) => today >= y.from && today <= y.until);
  return hit ? Number(hit[0]) : null;
}
