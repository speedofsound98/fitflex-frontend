// canvasText.js — text for the 3D world, drawn on a canvas by the browser (so Hebrew shapes and
// runs right to left properly) and handed to three.js as a texture.
import { CanvasTexture, SRGBColorSpace } from 'three';

const FONT = 'Heebo, Inter, system-ui, sans-serif';

// Break `text` into lines that fit `max` pixels at the current font.
export function wrap(ctx, text, max) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let line = '';
  for (const w of words) {
    const tryLine = line ? `${line} ${w}` : w;
    if (ctx.measureText(tryLine).width > max && line) { lines.push(line); line = w; } else line = tryLine;
  }
  if (line) lines.push(line);
  return lines;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function texture(c) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A signpost panel: a title, an optional line under it, and an arrow pointing "in".
export function signTexture({ title, sub = '', bg = '#2c3e50', fg = '#ffffff', rtl = false, w = 512, h = 256 }) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = rtl ? 'right' : 'left';
  const x = rtl ? w - 36 : 36;
  ctx.fillStyle = fg;
  ctx.font = `700 64px ${FONT}`;
  const titleLines = wrap(ctx, title, w - 120).slice(0, 2);
  let y = titleLines.length > 1 ? 86 : 118;
  for (const l of titleLines) { ctx.fillText(l, x, y); y += 68; }
  if (sub) {
    ctx.globalAlpha = 0.8;
    ctx.font = `500 32px ${FONT}`;
    wrap(ctx, sub, w - 120).slice(0, 2).forEach((l, i) => ctx.fillText(l, x, y - 14 + i * 38));
    ctx.globalAlpha = 1;
  }
  // arrow: → in English, ← in Hebrew
  ctx.font = `700 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(rtl ? '←' : '→', rtl ? 54 : w - 54, h / 2 + 22);
  return texture(c);
}

// A fact board: a short heading and a few lines of body text, dark on light.
export function factTexture({ title, body, rtl = false, w = 512, h = 320 }) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#fbf8f2';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e8702a';
  ctx.fillRect(rtl ? w - 14 : 0, 0, 14, h);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = rtl ? 'right' : 'left';
  const x = rtl ? w - 40 : 40;
  ctx.fillStyle = '#15202b';
  ctx.font = `700 40px ${FONT}`;
  let y = 64;
  for (const l of wrap(ctx, title, w - 80).slice(0, 2)) { ctx.fillText(l, x, y); y += 46; }
  ctx.fillStyle = '#40505f';
  ctx.font = `400 30px ${FONT}`;
  y += 8;
  for (const l of wrap(ctx, body, w - 80).slice(0, 5)) { ctx.fillText(l, x, y); y += 38; }
  return texture(c);
}

// The record board: title, then rank · name · time rows.
export function boardTexture({ title, sub, rows, empty, rtl = false, w = 1024, h = 576 }) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#15202b';
  ctx.fillRect(0, 0, w, h);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  const start = rtl ? w - 56 : 56, end = rtl ? 56 : w - 56;
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 60px ${FONT}`;
  ctx.fillText(title, start, 90);
  ctx.fillStyle = '#a5b2c0';
  ctx.font = `400 30px ${FONT}`;
  ctx.fillText(sub, start, 134);
  ctx.fillStyle = '#e8702a';
  ctx.fillRect(56, 158, w - 112, 4);
  if (!rows.length) {
    ctx.fillStyle = '#ccd4dc';
    ctx.font = `500 40px ${FONT}`;
    ctx.fillText(empty, start, 250);
    return texture(c);
  }
  rows.slice(0, 8).forEach((r, i) => {
    const y = 214 + i * 46;
    ctx.font = `600 34px ${FONT}`;
    ctx.fillStyle = i === 0 ? '#f1a878' : '#ffffff';
    ctx.textAlign = rtl ? 'right' : 'left';
    ctx.fillText(`${r.rank}`, start, y);
    // isolate the name so a Latin name keeps its own direction inside Hebrew ("Dana L.", not ".Dana L")
    ctx.fillText(`\u2068${r.name}\u2069`, rtl ? start - 70 : start + 70, y);
    ctx.textAlign = rtl ? 'left' : 'right';
    ctx.direction = 'ltr';
    ctx.font = `600 34px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(r.time, end, y);
    ctx.direction = rtl ? 'rtl' : 'ltr';
  });
  return texture(c);
}

// A word painted on the ground (the infield), in a light colour on transparent.
export function paintTexture(text, { color = 'rgba(255,255,255,0.85)', w = 1024, h = 256 } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.font = `800 170px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 8);
  return texture(c);
}
