// Network helpers for the functions: the backend API (Render, which sleeps on the free
// tier, so every call has a timeout) and this deployment's own built index.html.
import { MINIMAL_INDEX } from './studioHtml.js';
import { SITE_URL } from '../../src/utils/studioPage.js';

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

// Where to fetch this deployment's index.html from. The template is kept in memory and
// served to every later visitor, so it must only ever come from this site: the request's
// Host is used only when it is one of our own addresses (or localhost for local runs);
// anything else (old aliases, odd or forged headers) falls back to the fixed SITE_URL.
// x-forwarded-* headers are never trusted for this.
function ownHosts() {
  const env = globalThis.process?.env || {};
  return new Set([new URL(SITE_URL).host, env.VERCEL_URL, env.VERCEL_BRANCH_URL, env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter(Boolean).map((h) => String(h).toLowerCase()));
}

function ownOrigin(req) {
  const host = String(req.headers?.host || '').trim().toLowerCase();
  if (/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)) return `http://${host}`;
  if (ownHosts().has(host)) return `https://${host}`;
  return SITE_URL;
}

export async function getIndexHtml(req, { fetchImpl = globalThis.fetch, timeoutMs = 4000 } = {}) {
  if (cachedIndex) return { html: cachedIndex, ok: true };
  const origin = ownOrigin(req);
  {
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
