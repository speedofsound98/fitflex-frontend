// engine.js — draws a Wrapped video, frame by frame, on a canvas. Knows nothing about any sport or year: it gets
// scenes and colours from them. Every frame depends only on its time, so the preview and the file are the same.
//   film = makeFilm({ sport, look, scenes, data, words }) → { duration, draw(ctx, seconds), starts }
export const W = 1080;
export const H = 1920;
export const FPS = 30;
// Instagram puts its own buttons over the top and bottom of a story; words stay between these.
export const SAFE = { top: 270, bottom: 1560, side: 90 };
const CHANGE = 0.5;            // seconds for one scene to open over the last

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;
export const lerp = (a, b, x) => a + (b - a) * x;

const FONTS = {
  en: { title: ['"Anton", Impact, sans-serif', 400, 1], body: ['"Inter", sans-serif', 700, 1] },
  he: { title: ['"Karantina", "Anton", sans-serif', 700, 1.22], body: ['"Heebo", sans-serif', 700, 1] },
};

// The web fonts load per alphabet, only when asked for with matching letters.
export async function loadFonts(lang) {
  const sample = lang === 'he' ? 'אבג 123' : 'Abc 123';
  const f = FONTS[lang];
  const load = ([family, weight], text) => document.fonts.load(`${weight} 100px ${family}`, text).catch(() => {});
  await Promise.all([load(f.title, sample), load(f.body, sample), load(FONTS.en.title, 'Abc 123')]);
}

// What a scene draws with. `t` is seconds since the scene began; `time` since the film began.
function makeKit(ctx, { colors, lang, t, time, duration }) {
  const rtl = lang === 'he';
  const kit = {
    ctx, t, time, duration, rtl, c: colors,
    // 0 → 1, starting `at` seconds into the scene
    in: (at = 0, length = 0.6) => easeOut((t - at) / length),
    // Text at the starting side (or centred), shrunk to fit and wrapped to `lines`. Returns the y below it.
    text(str, y, { size = 60, font = 'body', color = colors.fg, at = 0, center = false, lines = 1, shadow = false, width = W - SAFE.side * 2 } = {}) {
      const text = String(str ?? '').trim();
      if (!text) return y;
      // Numbers always use the Latin title font: in the Hebrew one an 8 reads as a 0.
      const [family, weight, scale] = FONTS[/[\u0590-\u05ff]/.test(text) || font === 'body' ? lang : 'en'][font];
      let px = size * scale, rows;
      for (;; px *= 0.94) {
        ctx.font = `${weight} ${px}px ${family}`;
        rows = [''];
        for (const word of text.split(/ +/)) {
          const longer = `${rows[rows.length - 1]} ${word}`.trim();
          if (ctx.measureText(longer).width <= width || !rows[rows.length - 1]) rows[rows.length - 1] = longer;
          else rows.push(word);
        }
        if (px < 20 || (rows.length <= lines && rows.every(r => ctx.measureText(r).width <= width))) break;
      }
      const show = kit.in(at);
      ctx.save();
      ctx.globalAlpha = show;
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = center ? 'center' : 'start';
      ctx.textBaseline = 'alphabetic';
      const x = center ? W / 2 : rtl ? W - SAFE.side : SAFE.side;
      const gap = px * (font === 'title' ? 1.08 : 1.25);
      rows.forEach((row, i) => {
        const by = y + px * 0.86 + i * gap + (1 - show) * 40;
        if (shadow) { ctx.fillStyle = colors.shadow; ctx.fillText(row, x + px * 0.045 * (rtl ? -1 : 1), by + px * 0.045); }
        ctx.fillStyle = color;
        ctx.fillText(row, x, by);
      });
      ctx.restore();
      return y + px * 0.9 + (rows.length - 1) * gap + px * 0.22;
    },
    // Pictures are drawn left to right; in Hebrew the whole picture is mirrored.
    art(fn) {
      ctx.save();
      if (rtl) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      fn(ctx);
      ctx.restore();
    },
  };
  return kit;
}

export function makeFilm({ sport, look, scenes, data, words, lang }) {
  const list = scenes.filter(([id]) => sport.scenes[id] && (sport.scenes[id].when?.(data) ?? true));
  let at = 0;
  const parts = list.map(([id, seconds], i) => {
    const part = { id, at, seconds, scene: sport.scenes[id], colors: sport.looks[look][i % sport.looks[look].length] };
    at += seconds;
    return part;
  });
  const duration = at;

  const paint = (ctx, part, time) => {
    const kit = makeKit(ctx, { colors: part.colors, lang, t: time - part.at, time, duration });
    ctx.fillStyle = part.colors.bg;
    ctx.fillRect(0, 0, W, H);
    sport.world(kit, data, part.id);
    part.scene.draw(kit, data, words);
  };

  return {
    duration,
    parts: parts.map(({ id, at: start, seconds }) => ({ id, at: start, seconds })),
    draw(ctx, seconds) {
      const time = clamp(seconds, 0, duration - 1e-3);
      const i = Math.max(0, parts.findIndex(p => time < p.at + p.seconds));
      const part = parts[i], t = time - part.at;
      ctx.save();
      // The next scene opens as a circle around the middle of the ground, over the last one.
      if (i && t < CHANGE) {
        paint(ctx, parts[i - 1], part.at - 1e-3);
        ctx.beginPath();
        ctx.arc(W / 2, 1350, easeOut(t / CHANGE) * 1500, 0, Math.PI * 2);
        ctx.clip();
      }
      paint(ctx, part, time);
      ctx.restore();
    },
  };
}
