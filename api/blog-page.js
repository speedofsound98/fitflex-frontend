// GET /blog/:slug and /he/blog/:slug (rewritten here by vercel.json) → the post with its
// article already in the HTML, for Google and AI search crawlers. Same rules as studio-page.js:
//
// 200 the page · 301 wrong language prefix or odd capitals → the post's own address
// 404 unknown or unpublished post (noindex) · API slow or down → the plain app, 200, short cache
import { normLang } from '../src/utils/studioPage.js';
import { validPostKey } from '../src/utils/blogPage.js';
import { decidePost, renderPostPage } from './_lib/blogHtml.js';
import { renderPlain } from './_lib/studioHtml.js';
import { getJson, getIndexHtml } from './_lib/fetching.js';
import { CACHE_OK, CACHE_SHORT } from './studio-page.js';

function send(res, status, html, cache, extra = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(html);
}

export default async function handler(req, res, deps = {}) {
  const url = new URL(req.url || '/', 'http://local');
  const slug = url.searchParams.get('slug') || '';
  const lang = normLang(url.searchParams.get('lang'));

  if (!validPostKey(slug)) {
    const { html: index } = await getIndexHtml(req, deps);
    return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
  }

  const [api, { html: index, ok: indexOk }] = await Promise.all([
    getJson(`/blog/${encodeURIComponent(slug.toLowerCase())}`, deps),
    getIndexHtml(req, deps),
  ]);

  if (api.status === 404) {
    return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
  }
  const post = api.status === 200 ? api.data?.post : null;
  if (!post || typeof post.slug !== 'string') {
    return send(res, 200, renderPlain(index), CACHE_SHORT);
  }

  const d = decidePost(slug, lang, post);
  if (d.status === 301) {
    res.statusCode = 301;
    res.setHeader('Location', d.location);
    res.setHeader('Cache-Control', CACHE_OK);
    return res.end();
  }
  return send(res, 200, renderPostPage(index, post), indexOk ? CACHE_OK : CACHE_SHORT);
}
