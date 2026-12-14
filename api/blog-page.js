// GET /blog/:slug and /he/blog/:slug (rewritten here by vercel.json) → the post with its
// article already in the HTML, for Google and AI search crawlers. Same rules as studio-page.js.
// GET /studios/:key/blog and /he/studios/:key/blog (?studio=key) → that studio's post list.
//
// 200 the page · 301 wrong language prefix or odd capitals → the post's own address
// 404 unknown or unpublished post (noindex) · API slow or down → the plain app, 200, short cache
import { normLang, validKey } from '../src/utils/studioPage.js';
import { validPostKey, studioBlogPath } from '../src/utils/blogPage.js';
import { decidePost, renderPostPage, decideStudioBlog, renderStudioBlogPage } from './_lib/blogHtml.js';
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

const notFound = async (req, res, deps) => {
  const { html: index } = await getIndexHtml(req, deps);
  return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
};

async function studioBlog(req, res, deps, key, lang) {
  if (!validKey(key)) return notFound(req, res, deps);
  const [api, { html: index, ok: indexOk }] = await Promise.all([
    getJson(`/studio-pages/${encodeURIComponent(key.toLowerCase())}`, deps),
    getIndexHtml(req, deps),
  ]);
  if (api.status === 404) return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
  const studio = api.status === 200 ? api.data?.studio : null;
  if (!studio) return send(res, 200, renderPlain(index), CACHE_SHORT);
  const d = decideStudioBlog(key, studio);
  if (d.status === 404) return send(res, 404, renderPlain(index, { noindex: true }), CACHE_SHORT, { 'X-Robots-Tag': 'noindex' });
  if (d.status === 301) {
    res.statusCode = 301;
    res.setHeader('Location', studioBlogPath(studio, lang));
    res.setHeader('Cache-Control', CACHE_OK);
    return res.end();
  }
  const list = await getJson(`/blog?studio=${encodeURIComponent(studio.slug)}&lang=${lang}`, deps);
  const posts = list.status === 200 && Array.isArray(list.data?.posts) ? list.data.posts : [];
  const complete = indexOk && list.status === 200;
  return send(res, 200, renderStudioBlogPage(index, studio, posts, lang), complete ? CACHE_OK : CACHE_SHORT);
}

export default async function handler(req, res, deps = {}) {
  const url = new URL(req.url || '/', 'http://local');
  const slug = url.searchParams.get('slug') || '';
  const lang = normLang(url.searchParams.get('lang'));
  if (url.searchParams.has('studio')) return studioBlog(req, res, deps, url.searchParams.get('studio') || '', lang);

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
