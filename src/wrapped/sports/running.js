// sports/running.js — the running theme: colours, the world (a runner on a road through a city, all year long)
// and the scenes. Style from the home page's Road Runner: poster type with a hard shadow, flat colours, thick strokes.
// `words` has everything written in the video, made in runningWords.js. No maps or places: the video gets posted.
import { H, SAFE, W, clamp, easeOut, lerp } from '../engine';

const ROAD = 1500;
const STRIDE = 0.69;           // seconds for two steps; also one beat of the music, so the feet land on it
const ink = '#15202b';
// bg background, fg words, shadow under the big words, hot the one accent, far/near the city, road and its dashes
const dawn = { bg: '#f2a65a', fg: '#2a1a10', shadow: '#fff1dd', hot: '#ffffff', far: '#eb9750', near: '#dd8145', road: '#3a2a22', dash: '#f6d6b0', shirt: '#ffffff', skin: '#1d2733', sun: '#ffd9a6' };
const cream = { bg: '#f6efe2', fg: '#1d2733', shadow: '#f1a878', hot: '#d55f1f', far: '#ece1cd', near: '#dfd0b5', road: '#3b3a3c', dash: '#f6efe2', shirt: '#e8702a', skin: '#1d2733', sun: '#f6c667' };
const plum = { bg: '#4b3445', fg: '#fdf3ec', shadow: '#8c4a35', hot: '#f1a878', far: '#573e51', near: '#654a5e', road: '#24171f', dash: '#b893ab', shirt: '#e8702a', skin: '#f3d9c6', sun: '#f1a878' };
const green = { bg: '#cfe0d4', fg: '#1f3a2e', shadow: '#ffffff', hot: '#b24c17', far: '#bdd3c4', near: '#a4c1ae', road: '#2b4238', dash: '#cfe0d4', shirt: '#e8702a', skin: '#1f3a2e', sun: '#fbe7b5' };
const night = { bg: '#1b1f2a', fg: '#ffffff', shadow: '#b24c17', hot: '#f2a65a', far: '#232938', near: '#2d3548', road: '#0f1219', dash: '#5b6b7b', shirt: '#f2a65a', skin: '#e9ddd0', sun: '#f3ead2' };
const dusk = { bg: '#2c3e50', fg: '#fdf3ec', shadow: '#15202b', hot: '#f6c667', far: '#34485c', near: '#3f566c', road: '#17212b', dash: '#8494a4', shirt: '#e8702a', skin: '#f3d9c6', sun: '#f6c667' };
const clay = { bg: '#c4522d', fg: '#fff6ec', shadow: '#7a2c14', hot: '#ffe08a', far: '#b84a27', near: '#a94122', road: '#8f3519', dash: '#fff6ec', shirt: '#fff6ec', skin: ink, sun: '#e8794f' };
const lane = { bg: '#fff6ec', fg: '#7a2c14', shadow: '#f4b79c', hot: '#c4522d', far: '#fbe6d3', near: '#f4d3b8', road: '#c4522d', dash: '#fff6ec', shirt: '#1f6f5c', skin: ink, sun: '#f6c667' };

const skyline = [[0, 190], [110, 120], [190, 250], [290, 160], [400, 310], [500, 210], [590, 140], [690, 270], [800, 180], [900, 230], [1000, 130]];
const CITY = 1100;

function city(ctx, color, shift, scale) {
  ctx.fillStyle = color;
  const size = CITY * scale;
  for (let k = -1; k * size < W + size; k++) {
    skyline.forEach(([x, h], i) => {
      const next = skyline[i + 1]?.[0] ?? CITY;
      ctx.fillRect(k * size + x * scale - (shift % size), ROAD - h * scale, (next - x) * scale + 1, h * scale);
    });
  }
}

// A running figure, hips at (x, y). `step` counts strides.
function runner(ctx, x, y, s, step, { shirt, skin }) {
  const a = step * Math.PI * 2;
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(a)) * 9 * s);
  ctx.scale(s, s);
  const limb = (color, width, ...pts) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach(p => ctx.lineTo(...p)); ctx.stroke();
  };
  const leg = (phase) => {
    const thigh = Math.sin(phase) * 0.85 + 0.15, bend = 0.25 + Math.max(0, Math.cos(phase + 2.7)) * 1.55;
    const kx = Math.sin(thigh) * 34, ky = Math.cos(thigh) * 34;
    limb(skin, 12, [0, 0], [kx, ky], [kx + Math.sin(thigh - bend) * 36, ky + Math.cos(thigh - bend) * 36]);
  };
  const arm = (phase) => {
    const up = Math.sin(phase) * 0.95 - 0.1;
    const ex = 7 + Math.sin(up) * 24, ey = -46 + Math.cos(up) * 24;
    limb(skin, 10, [7, -46], [ex, ey], [ex + Math.sin(up + 1.5) * 22, ey + Math.cos(up + 1.5) * 22]);
  };
  leg(a + Math.PI); arm(a);
  limb(shirt, 17, [10, -54], [0, 0]);
  leg(a); arm(a + Math.PI);
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(16, -76, 14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Scenes with a lot on them: no sun, and the runner is smaller and down on the road, clear of the words.
const BUSY = ['months', 'bests', 'days', 'close'];

// Behind every scene: the sun crosses the sky once over the whole film, and the road never stops.
function world({ art, c, time, duration }, data, scene) {
  art((ctx) => {
    const p = time / duration, busy = BUSY.includes(scene);
    if (!busy) {
      ctx.fillStyle = c.sun;
      ctx.beginPath(); ctx.arc(lerp(140, 940, p), 1340 - Math.sin(p * Math.PI) * 90, 120, 0, Math.PI * 2); ctx.fill();
    }
    city(ctx, c.far, time * 40, 1.5);
    city(ctx, c.near, time * 95, 1);
    ctx.fillStyle = c.road;
    ctx.fillRect(0, ROAD, W, H - ROAD);
    ctx.fillStyle = c.dash;
    for (let x = -((time * 520) % 200); x < W; x += 200) ctx.fillRect(x, ROAD + 88, 104, 12);
    const step = time / STRIDE;
    if (busy) { runner(ctx, scene === 'close' ? 800 : 540, ROAD + 66, 1.6, step, { shirt: c.shirt, skin: c.dash }); return; }
    if (scene === 'together') runner(ctx, 330, ROAD - 122, 1.9, step + 0.12, { shirt: c.hot, skin: c.skin });
    runner(ctx, scene === 'together' ? 610 : 470, ROAD - 128, 2, step, c);
  });
}

// Big number (counting up) or word, what it is, then a fact and the member's own line.
function poster(k, { value, count, label, fact, line, size = 330, y = SAFE.top + 20 }) {
  const shown = count ? count(easeOut((k.t - 0.15) / 1.3)) : value;
  y = k.text(shown, y, { size, font: 'title', shadow: true, at: 0.1 });
  y = k.text(label, y + 6, { size: 68, at: 0.35, lines: 2 });
  if (fact) y = k.text(fact, y + 20, { size: 50, at: 0.9, lines: 2 });
  k.text(line, y + 26, { size: 50, at: 1.4, lines: 2, color: k.c.hot === '#ffffff' ? k.c.fg : k.c.hot });
}

const scenes = {
  open: {
    draw: (k, d, w) => poster(k, { value: String(d.year), label: w.open.label, line: w.open.line, size: 470 }),
  },
  distance: {
    when: d => d.distance_m >= 1000,
    draw: (k, d, w) => poster(k, { count: w.distance.count, label: w.distance.label, fact: w.distance.fact, line: w.distance.line, size: 400 }),
  },
  months: {
    when: d => d.months_m.filter(Boolean).length >= 2,
    draw(k, d, w) {
      poster(k, { value: w.months.value, label: w.months.label, line: w.months.line, size: 250 });
      const top = Math.max(...d.months_m), bw = (W - SAFE.side * 2) / 12;
      // Months read in the language's direction, like the rest of the picture.
      k.art((ctx) => {
        d.months_m.forEach((m, i) => {
          const h = Math.max(8, (m / top) * 520) * k.in(0.3 + i * 0.07, 0.5);
          ctx.fillStyle = m === top ? k.c.hot : k.c.fg;
          ctx.globalAlpha = m === top ? 1 : 0.75;
          ctx.beginPath(); ctx.roundRect(SAFE.side + i * bw + 7, ROAD - h, bw - 14, h, [12, 12, 0, 0]); ctx.fill();
        });
      });
    },
  },
  longest: {
    when: d => d.longest?.distance_m >= 1000,
    draw: (k, d, w) => poster(k, { count: w.longest.count, label: w.longest.label, fact: w.longest.fact, line: w.longest.line, size: 380 }),
  },
  bests: {
    when: d => d.bests.length > 0,
    draw(k, d, w) {
      let y = k.text(w.bests.value, SAFE.top + 20, { size: 190, font: 'title', shadow: true, at: 0.1 }) + 30;
      w.bests.rows.forEach(([name, time], i) => {
        const at = 0.5 + i * 0.3, { ctx } = k;
        ctx.save(); ctx.globalAlpha = k.in(at) * 0.3; ctx.fillStyle = k.c.fg; ctx.fillRect(SAFE.side, y, W - SAFE.side * 2, 5); ctx.restore();
        k.text(name, y + 58, { size: 58, at, width: 430 });
        ctx.save();
        ctx.globalAlpha = k.in(at + 0.1); ctx.fillStyle = k.c.hot === '#ffffff' ? k.c.fg : k.c.hot;
        ctx.font = '400 128px "Anton", Impact, sans-serif'; ctx.direction = 'ltr'; ctx.textAlign = k.rtl ? 'left' : 'right'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(time, k.rtl ? SAFE.side : W - SAFE.side, y + 142);
        ctx.restore();
        y += 180;
      });
      k.text(w.bests.line, y + 16, { size: 50, at: 1.8, lines: 2 });
    },
  },
  rhythm: {
    when: d => d.runs >= 5,
    draw: (k, d, w) => poster(k, { value: w.rhythm.value, label: w.rhythm.label, fact: w.rhythm.fact, line: w.rhythm.line, size: 280 }),
  },
  // The whole year as dots, one a day; the days with a run light up.
  days: {
    when: d => d.active_days >= 5,
    draw(k, d, w) {
      const y = k.text(w.days.count(easeOut((k.t - 0.15) / 2)), SAFE.top, { size: 230, font: 'title', shadow: true, at: 0.1 });
      let below = k.text(w.days.label, y, { size: 60, at: 0.3 });
      const start = Date.UTC(d.year, 0, 1), total = Math.round((Date.UTC(d.year + 1, 0, 1) - start) / 864e5);
      const ran = new Set(d.days.map(x => Math.round((Date.parse(`${x}T00:00:00Z`) - start) / 864e5)));
      const cols = 23, gap = (W - SAFE.side * 2) / cols, lit = clamp((k.t - 0.4) / 2.2) * total;
      below += 30;
      k.art((ctx) => {
        for (let i = 0; i < total; i++) {
          const on = ran.has(i) && i <= lit;
          ctx.fillStyle = on ? k.c.hot : k.c.fg;
          ctx.globalAlpha = on ? 1 : 0.18;
          ctx.beginPath(); ctx.arc(SAFE.side + (i % cols + 0.5) * gap, below + (Math.floor(i / cols) + 0.5) * gap, on ? 15 : 8, 0, Math.PI * 2); ctx.fill();
        }
      });
      const end = k.text(w.days.fact, below + Math.ceil(total / cols) * gap + 14, { size: 46, at: 2.2 });
      k.text(w.days.line, end, { size: 46, at: 2.5 });
    },
  },
  climb: {
    when: d => d.elevation_gain_m >= 500,
    draw(k, d, w) {
      k.art((ctx) => {
        ctx.fillStyle = k.c.near;
        const up = k.in(0, 1);
        ctx.beginPath(); ctx.moveTo(420, ROAD); ctx.lineTo(850, ROAD - 640 * up); ctx.lineTo(1300, ROAD); ctx.fill();
        ctx.fillStyle = k.c.hot;
        ctx.beginPath(); ctx.moveTo(850, ROAD - 640 * up); ctx.lineTo(757, ROAD - 502 * up); ctx.lineTo(815, ROAD - 530 * up); ctx.lineTo(860, ROAD - 490 * up); ctx.lineTo(905, ROAD - 532 * up); ctx.lineTo(947, ROAD - 502 * up); ctx.fill();
      });
      poster(k, { count: w.climb.count, label: w.climb.label, line: w.climb.line, size: 340 });
    },
  },
  together: {
    when: d => d.together.runs > 0,
    draw: (k, d, w) => poster(k, { count: w.together.count, label: w.together.label, fact: w.together.fact, line: w.together.line, size: 420 }),
  },
  close: {
    draw(k, d, w) {
      let y = k.text(w.close.value, SAFE.top + 20, { size: 210, font: 'title', shadow: true, at: 0.1, lines: 2 }) + 34;
      w.close.rows.forEach(([value, label], i) => {
        const at = 0.5 + i * 0.22, x = i % 2, half = (W - SAFE.side * 2) / 2;
        const { ctx } = k;
        ctx.save();
        ctx.translate((k.rtl ? -1 : 1) * x * half, 0);
        const next = k.text(value, y, { size: 130, font: 'title', at, width: half - 40 });
        k.text(label, next - 12, { size: 44, at, width: half - 40 });
        ctx.restore();
        if (x) y += 235;
      });
      if (w.close.rows.length % 2) y += 235;
      y = k.text(w.close.line, y, { size: 48, at: 1.5 });
      k.text('fitflex.nadavhardof.com', y, { size: 40, at: 1.8 });
    },
  },
};

export default {
  looks: {
    dawn: [dawn, cream, plum, green],
    night: [night, dusk, plum],
    track: [clay, lane],
  },
  // The tune per look: a chord a bar, bass note first (60 = middle C). See ../music.js.
  music: {
    dawn: { beat: STRIDE, chords: [[36, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]] },      // C G Am F
    night: { beat: STRIDE, chords: [[45, 57, 60, 64], [41, 57, 60, 65], [36, 55, 60, 64], [43, 55, 59, 62]] },     // Am F C G
    track: { beat: STRIDE, chords: [[38, 57, 62, 66], [47, 59, 62, 66], [43, 59, 62, 67], [45, 57, 61, 64]] },     // D Bm G A
  },
  world,
  scenes,
};
