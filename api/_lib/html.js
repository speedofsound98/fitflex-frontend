// Escaping for text that studios write. Everything a studio controls goes through one
// of these before it reaches the HTML a crawler (or a visitor) receives.

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// For element text and attribute values (attributes are always double-quoted here).
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

// JSON for a <script type="application/ld+json"> block. JSON.stringify alone would let
// "</script>" or "<!--" in a studio's text end the block, so <, > and & become \u escapes
// (still the same JSON); U+2028/2029 too, for old parsers.
export function jsonForScript(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// Only absolute http(s) links from studio input; anything else (javascript:, data:, junk) is dropped.
export function safeHttpUrl(value) {
  const s = String(value ?? '').trim();
  if (!s) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    if (!u.hostname.includes('.')) return '';
    return u.href;
  } catch {
    return '';
  }
}

// "@laurence.shiatsu" or an instagram.com link → the profile URL; '' when it isn't a handle.
export function instagramUrl(value) {
  const s = String(value ?? '').trim();
  const m = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?$/i.exec(s) || /^@?([A-Za-z0-9._]{1,30})$/.exec(s);
  return m ? `https://www.instagram.com/${m[1]}/` : '';
}
