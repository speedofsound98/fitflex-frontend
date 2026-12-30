// GET /sitemap.xml (rewritten here by vercel.json): the public pages, every published
// blog post at its language's address (with hreflang alternates when it has a translation),
// and every studio page in English and Hebrew with hreflang alternates.
// Built per request (cached at the edge) so a new studio or slug shows up without a deploy.
import { SITE_URL, studioPath, normLang } from '../src/utils/studioPage.js';
import { postPath, studioBlogPath } from '../src/utils/blogPage.js';
import { esc } from './_lib/html.js';
import { getJson } from './_lib/fetching.js';

export const STATIC_PAGES = [
  { loc: '/', changefreq: 'weekly', priority: '1.0' },
  { loc: '/studios', changefreq: 'weekly', priority: '0.8' },
  { loc: '/pricing', changefreq: 'weekly', priority: '0.8' },
  { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
  { loc: '/he/blog', changefreq: 'weekly', priority: '0.7' },
  { loc: '/privacy', changefreq: 'yearly', priority: '0.2' },
  { loc: '/he/privacy', changefreq: 'yearly', priority: '0.2' },
];
const POST_SLUG = /^[a-z0-9-]{1,100}$/;

const day = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : '';
};

function urlTag({ loc, lastmod, changefreq, priority, alternates }) {
  return [
    '  <url>',
    `    <loc>${esc(SITE_URL + loc)}</loc>`,
    ...(alternates || []).map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${esc(SITE_URL + a.path)}" />`),
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
    changefreq ? `    <changefreq>${changefreq}</changefreq>` : null,
    priority ? `    <priority>${priority}</priority>` : null,
    '  </url>',
  ].filter(Boolean).join('\n');
}

export function buildSitemap({ studios = [], posts = [] } = {}) {
  const entries = [...STATIC_PAGES];
  for (const s of studios) {
    if (!s || typeof s.slug !== 'string' || !/^[a-z0-9-]{1,60}$/.test(s.slug)) continue;
    const en = studioPath(s, 'en'), he = studioPath(s, 'he');
    const alternates = [
      { hreflang: 'en', path: en }, { hreflang: 'he', path: he }, { hreflang: 'x-default', path: en },
    ];
    const lastmod = day(s.updated_at);
    entries.push({ loc: en, lastmod, changefreq: 'weekly', priority: '0.7', alternates });
    entries.push({ loc: he, lastmod, changefreq: 'weekly', priority: '0.7', alternates });
  }
  // A studio's blog page, in each language it has posts in (newest post = lastmod).
  const studioBlogs = new Map(); // slug → { en: lastmod, he: lastmod }
  for (const p of posts) {
    const sl = p?.studio?.slug;
    if (!p || typeof p.slug !== 'string' || !POST_SLUG.test(p.slug) || typeof sl !== 'string' || !/^[a-z0-9-]{1,60}$/.test(sl)) continue;
    const lang = normLang(p.lang);
    const d = day(p.updated_at || p.published_at || p.created_at);
    const cur = studioBlogs.get(sl) || {};
    if (!cur[lang] || (d && d > cur[lang])) cur[lang] = d || cur[lang] || '';
    studioBlogs.set(sl, cur);
  }
  for (const [sl, langs] of studioBlogs) {
    const both = 'en' in langs && 'he' in langs;
    const en = studioBlogPath(sl, 'en'), he = studioBlogPath(sl, 'he');
    const alternates = both
      ? [{ hreflang: 'en', path: en }, { hreflang: 'he', path: he }, { hreflang: 'x-default', path: en }]
      : undefined;
    for (const lg of ['en', 'he']) {
      if (lg in langs) entries.push({ loc: lg === 'en' ? en : he, alternates, lastmod: langs[lg] || undefined, changefreq: 'weekly', priority: '0.6' });
    }
  }
  for (const p of posts) {
    if (!p || typeof p.slug !== 'string' || !POST_SLUG.test(p.slug)) continue;
    const lang = normLang(p.lang);
    const loc = postPath({ slug: p.slug, lang });
    const t = p.translation;
    let alternates;
    if (t && typeof t.slug === 'string' && POST_SLUG.test(t.slug) && normLang(t.lang) !== lang) {
      const other = postPath({ slug: t.slug, lang: normLang(t.lang) });
      const en = lang === 'en' ? loc : other, he = lang === 'he' ? loc : other;
      alternates = [{ hreflang: 'en', path: en }, { hreflang: 'he', path: he }, { hreflang: 'x-default', path: en }];
    }
    entries.push({
      loc,
      alternates,
      lastmod: day(p.updated_at || p.published_at || p.created_at),
      changefreq: 'monthly',
      priority: '0.6',
    });
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map(urlTag).join('\n')}
</urlset>
`;
}

export default async function handler(req, res, deps = {}) {
  const [studios, blog] = await Promise.all([getJson('/studio-pages', deps), getJson('/blog', deps)]);
  const complete = studios.status === 200 && blog.status === 200;
  const xml = buildSitemap({
    studios: Array.isArray(studios.data?.studios) ? studios.data.studios : [],
    posts: Array.isArray(blog.data?.posts) ? blog.data.posts : [],
  });
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  // A sitemap missing studios (API asleep) must not stay at the edge for an hour.
  res.setHeader('Cache-Control', complete
    ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
    : 'public, max-age=0, s-maxage=60');
  res.end(xml);
}
