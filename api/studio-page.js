// GET /studios/:key and /he/studios/:key (rewritten here by vercel.json) → the studio's
// page with its content already in the HTML, for Google and AI search crawlers.
//
// 200 the page · 301 old slug / id → canonical address · 404 unknown studio (noindex)
// API slow or down (Render sleeps ~50 s on the free tier) → the plain app with 200 and a
// short cache, so the page still works for visitors.
import { validKey, normLang } from '../src/utils/studioPage.js';
import { decide, renderStudioPage, renderPlain } from './_lib/studioHtml.js';
import { getJson, getIndexHtml } from './_lib/fetching.js';

export const CACHE_OK = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';
export const CACHE_SHORT = 'public, max-age=0, s-maxage=60';

function send(res, status, html, cache, extra = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(html);
}

export default async function handler(req, res, deps = {}) {
  const url = new URL(req.url || '/', 'http://local');
  const key = url.searchParams.get('key') || '';
  const lang = normLang(url.searchParams.get('lang'));

  if (!validKey(key)) {
    const { html: index } = await getIndexHtml(req, deps);
    return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
  }

  const [api, { html: index, ok: indexOk }] = await Promise.all([
    getJson(`/studio-pages/${encodeURIComponent(key.toLowerCase())}`, deps),
    getIndexHtml(req, deps),
  ]);

  if (api.status === 404) {
    return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
  }
  const studio = api.status === 200 ? api.data?.studio : null;
  if (!studio) {
    // Slow, asleep or broken API: the app still loads and fetches the studio itself.
    return send(res, 200, renderPlain(index), CACHE_SHORT);
  }

  const d = decide(key, studio, lang);
  if (d.status === 301) {
    res.statusCode = 301;
    res.setHeader('Location', d.location);
    res.setHeader('Cache-Control', CACHE_OK);
    return res.end();
  }
  // Without the real app shell the page has content but no app: serve it, but briefly.
  return send(res, 200, renderStudioPage(index, studio, lang), indexOk ? CACHE_OK : CACHE_SHORT);
}
