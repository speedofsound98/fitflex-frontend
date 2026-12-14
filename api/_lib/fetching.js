// Network helpers for the functions: the backend API (Render, which sleeps on the free
// tier, so every call has a timeout) and this deployment's own built index.html.
import { MINIMAL_INDEX } from './studioHtml.js';

export const API_TIMEOUT_MS = 6000;

export function apiBase() {
  return String(process.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
}

// → { status, data } on an HTTP answer, or { status: 0 } when the API is unreachable,
// too slow or not configured.
export async function getJson(path, { timeoutMs = API_TIMEOUT_MS, fetchImpl = globalThis.fetch } = {}) {
  const base = apiBase();
  if (!base) return { status: 0 };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetchImpl(`${base}${path}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    let data = null;
    try { data = await r.json(); } catch { data = null; }
    return { status: r.status, data };
  } catch {
    return { status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

// The built index.html (with this deployment's hashed asset names). Fetched once from
// the same deployment and kept for the life of the function instance.
// → { html, ok }; ok=false means the minimal shell (no app scripts): don't cache that long.
let cachedIndex = null;

export function resetIndexCache() { cachedIndex = null; }

function ownOrigin(req) {
  const h = req.headers || {};
  const host = String(h['x-forwarded-host'] || h.host || '').split(',')[0].trim();
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return null;
  // Vercel always sends x-forwarded-proto; without it (local runs) localhost is plain http.
  const fwd = String(h['x-forwarded-proto'] || '').split(',')[0].trim();
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const proto = fwd === 'http' || fwd === 'https' ? fwd : local ? 'http' : 'https';
  return `${proto}://${host}`;
}

export async function getIndexHtml(req, { fetchImpl = globalThis.fetch, timeoutMs = 4000 } = {}) {
  if (cachedIndex) return { html: cachedIndex, ok: true };
  const origin = ownOrigin(req);
  if (origin) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetchImpl(`${origin}/index.html`, { signal: ctrl.signal });
      const html = r.ok ? await r.text() : '';
      // Only keep the real app shell.
      if (/<div id="root">/i.test(html) && /<\/head>/i.test(html)) {
        cachedIndex = html;
        return { html, ok: true };
      }
    } catch { /* fall through */ } finally {
      clearTimeout(timer);
    }
  }
  return { html: MINIMAL_INDEX, ok: false }; // not kept: try again next request
}
