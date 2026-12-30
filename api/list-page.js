// GET /studios, /pricing, /blog and /he/blog (rewritten here by vercel.json) → the app with the
// page's own title, description and canonical address in the HTML. Served as plain index.html
// they carried the home page's canonical, which tells Google they are copies of the home page.
// The app fills in the content; no backend call, so a sleeping API can't slow these pages.
import { SITE_URL, BRAND } from '../src/utils/studioPage.js';
import { listPage } from '../src/utils/listPages.js';
import { esc } from './_lib/html.js';
import { fillPage, renderPlain } from './_lib/studioHtml.js';
import { getIndexHtml } from './_lib/fetching.js';
import { CACHE_OK, CACHE_SHORT } from './studio-page.js';

export function renderListPage(indexHtml, page) {
  const url = `${SITE_URL}${page.path}`;
  const alternates = page.translated
    ? [['en', listPage('blog', 'en').path], ['he', listPage('blog', 'he').path], ['x-default', listPage('blog', 'en').path]]
    : [];
  const head = [
    `<title>${esc(page.title)}</title>`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`, // fillPage drops the icons
    `<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    ...alternates.map(([lg, path]) => `<link rel="alternate" hreflang="${lg}" href="${esc(SITE_URL + path)}" />`),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(BRAND)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:locale" content="${page.lang === 'he' ? 'he_IL' : 'en_US'}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
  ].join('\n    ');
  return fillPage(indexHtml, { lang: page.lang, head, body: '' });
}

export default async function handler(req, res, deps = {}) {
  const url = new URL(req.url || '/', 'http://local');
  const page = listPage(url.searchParams.get('list') || '', url.searchParams.get('lang'));
  const { html: index, ok } = await getIndexHtml(req, deps);
  res.statusCode = page ? 200 : 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Without the real app shell the page would be empty: don't keep that for long.
  res.setHeader('Cache-Control', page && ok ? CACHE_OK : CACHE_SHORT);
  if (!page) res.setHeader('X-Robots-Tag', 'noindex');
  res.end(page ? renderListPage(index, page) : renderPlain(index, { noindex: true }));
}
