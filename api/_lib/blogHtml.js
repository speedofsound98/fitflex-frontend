// Builds the crawler-readable blog post page: index.html with the post's title,
// description, canonical, hreflang (only when a translation exists), Open Graph article
// tags, a schema.org BlogPosting that points at the studio's own @id (so search engines
// connect the article and the studio page), and the article itself inside #root.
//
// The article HTML (post.content) is sanitised by the backend on every write and goes in
// as-is. Everything else from the post (title, excerpt, names, slugs, URLs) is escaped here.
import { SITE_URL, BRAND, normLang, studioPath } from '../../src/utils/studioPage.js';
import {
  postPath, postDescription, postTitle, studioDisplayName, BLOG_UI, blogListPath, studioBlogPath, studioBlogTitle,
} from '../../src/utils/blogPage.js';
import { esc, jsonForScript, safeHttpUrl } from './html.js';
import { fillPage } from './studioHtml.js';

export const postUrl = (post) => `${SITE_URL}${postPath(post)}`;
// The studio page's JSON-LD @id (api/_lib/studioHtml.js buildJsonLd): always the English URL.
export const studioId = (studio) => `${SITE_URL}${studioPath(studio, 'en')}#business`;

// What to do with a request for `slug` in `lang`, given the post the API returned.
// Odd capitals or the wrong language prefix → 301 to the post's own address.
export function decidePost(slug, lang, post) {
  if (!post) return { status: 404 };
  const own = postPath(post);
  if (post.slug !== slug || normLang(post.lang) !== normLang(lang)) return { status: 301, location: own };
  return { status: 200 };
}

const iso = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
};

// Only a slug the backend could have produced goes into a URL.
const goodSlug = (s) => typeof s === 'string' && /^[a-z0-9-]{1,100}$/.test(s);
const translationOf = (post) => {
  const t = post?.translation;
  return t && goodSlug(t.slug) && (t.lang === 'en' || t.lang === 'he') && t.lang !== normLang(post.lang) ? t : null;
};
const linkedStudio = (post) => (post?.studio && /^[a-z0-9-]{1,60}$/.test(post.studio.slug || '') ? post.studio : null);

export function buildPostJsonLd(post) {
  const lang = normLang(post.lang);
  const url = postUrl(post);
  const studio = linkedStudio(post);
  const tr = translationOf(post);
  const publisher = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: BRAND, url: SITE_URL };
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: String(post.title || '').slice(0, 110),
    inLanguage: lang,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    publisher,
  };
  const description = postDescription(post);
  if (description) data.description = description;
  const published = iso(post.published_at);
  if (published) data.datePublished = published;
  const modified = iso(post.updated_at) || published;
  if (modified) data.dateModified = modified;
  const image = safeHttpUrl(post.cover_image);
  if (image) data.image = image;
  if (studio) {
    // The same node the studio page describes (HealthAndBeautyBusiness etc. there).
    const node = {
      '@type': 'LocalBusiness', '@id': studioId(studio),
      name: studioDisplayName(studio, lang), url: `${SITE_URL}${studioPath(studio, lang)}`,
    };
    data.author = node;
    data.about = { '@id': node['@id'] };
  } else {
    data.author = publisher;
  }
  if (tr) {
    const other = { '@id': `${SITE_URL}${postPath(tr)}#article` };
    // translation_of set → this post is the translation.
    if (post.translation_of) data.translationOfWork = other; else data.workTranslation = other;
  }
  const tags = (Array.isArray(post.tags) ? post.tags : []).filter((t) => typeof t === 'string' && t.trim());
  if (tags.length) data.keywords = tags.join(', ');
  return data;
}

function headTags(post) {
  const lang = normLang(post.lang);
  const he = lang === 'he';
  const title = postTitle(post);
  const description = postDescription(post);
  const url = postUrl(post);
  const image = safeHttpUrl(post.cover_image);
  const tr = translationOf(post);
  const alternates = [];
  if (tr) {
    const enUrl = he ? `${SITE_URL}${postPath(tr)}` : url;
    const heUrl = he ? url : `${SITE_URL}${postPath(tr)}`;
    alternates.push(
      `<link rel="alternate" hreflang="en" href="${esc(enUrl)}" />`,
      `<link rel="alternate" hreflang="he" href="${esc(heUrl)}" />`,
      `<link rel="alternate" hreflang="x-default" href="${esc(enUrl)}" />`,
    );
  }
  const published = iso(post.published_at);
  const modified = iso(post.updated_at);
  return [
    `<title>${esc(title)}</title>`,
    description ? `<meta name="description" content="${esc(description)}" />` : null,
    `<link rel="canonical" href="${esc(url)}" />`,
    ...alternates,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="${esc(BRAND)}" />`,
    `<meta property="og:title" content="${esc(post.title)}" />`,
    description ? `<meta property="og:description" content="${esc(description)}" />` : null,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:locale" content="${he ? 'he_IL' : 'en_US'}" />`,
    tr ? `<meta property="og:locale:alternate" content="${he ? 'en_US' : 'he_IL'}" />` : null,
    image ? `<meta property="og:image" content="${esc(image)}" />` : null,
    published ? `<meta property="article:published_time" content="${published}" />` : null,
    modified ? `<meta property="article:modified_time" content="${modified}" />` : null,
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(post.title)}" />`,
    description ? `<meta name="twitter:description" content="${esc(description)}" />` : null,
    `<script type="application/ld+json">${jsonForScript(buildPostJsonLd(post))}</script>`,
  ].filter(Boolean).join('\n    ');
}

export function postBodyHtml(post) {
  const lang = normLang(post.lang);
  const t = BLOG_UI[lang];
  const studio = linkedStudio(post);
  const tr = translationOf(post);
  const published = iso(post.published_at);
  const author = studio ? studioDisplayName(studio, lang) : String(post.author_name || BRAND);
  return [
    `<main class="pt-24 pb-16 px-4 max-w-3xl mx-auto" data-prerendered="post">`,
    `<p><a href="${esc(blogListPath(lang))}">${esc(t.back)}</a></p>`,
    `<article lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}">`,
    `<h1>${esc(post.title)}</h1>`,
    `<p>${esc(t.by)} ${esc(author)}${published ? ` · <time datetime="${published}">${published.slice(0, 10)}</time>` : ''}</p>`,
    tr ? `<p><a href="${esc(postPath(tr))}" hreflang="${tr.lang}" lang="${tr.lang}">${esc(t.readOther)}</a></p>` : '',
    `<div class="post-content">${String(post.content || '')}</div>`,
    studio
      ? `<aside><p>${esc(t.about)}: <a href="${esc(studioPath(studio, lang))}">${esc(studioDisplayName(studio, lang))}</a></p></aside>`
      : '',
    `</article>`,
    `</main>`,
  ].filter(Boolean).join('');
}

export function renderPostPage(indexHtml, post) {
  return fillPage(indexHtml, { lang: normLang(post.lang), head: headTags(post), body: postBodyHtml(post) });
}

// ---------- one studio's blog: /studios/:slug/blog, /he/studios/:slug/blog ----------

const goodStudioSlug = (s) => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s);

// Old address, numeric id or capitals → 301 to the studio's current blog address.
export function decideStudioBlog(key, studio) {
  if (!studio || !goodStudioSlug(studio.slug)) return { status: 404 };
  if (studio.slug !== key) return { status: 301 };
  return { status: 200 };
}

const blogUrl = (studio, lang) => `${SITE_URL}${studioBlogPath(studio, lang)}`;

export function studioBlogDescription(studio, lang) {
  const name = studioDisplayName(studio, lang);
  return normLang(lang) === 'he' ? `מאמרים מאת ${name} ב-${BRAND}.` : `Articles by ${name} on ${BRAND}.`;
}

// Only posts in this page's language with an address the backend could have made.
const listable = (posts, lang) => (Array.isArray(posts) ? posts : [])
  .filter(p => p && goodSlug(p.slug) && normLang(p.lang) === lang);

export function buildStudioBlogJsonLd(studio, posts, lang) {
  const lg = normLang(lang);
  const url = blogUrl(studio, lg);
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': `${url}#blog`,
    name: studioBlogTitle(studio, lg),
    url,
    inLanguage: lg,
    description: studioBlogDescription(studio, lg),
    author: { '@id': studioId(studio) },
    about: { '@id': studioId(studio) },
    publisher: { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: BRAND, url: SITE_URL },
    blogPost: listable(posts, lg).slice(0, 50).map(p => ({
      '@type': 'BlogPosting',
      '@id': `${postUrl(p)}#article`,
      headline: String(p.title || '').slice(0, 110),
      url: postUrl(p),
      ...(iso(p.published_at) ? { datePublished: iso(p.published_at) } : {}),
    })),
  };
}

export function renderStudioBlogPage(indexHtml, studio, posts, lang) {
  const lg = normLang(lang);
  const he = lg === 'he';
  const title = `${studioBlogTitle(studio, lg)} | ${BRAND}`;
  const description = studioBlogDescription(studio, lg);
  const url = blogUrl(studio, lg);
  const enUrl = blogUrl(studio, 'en'), heUrl = blogUrl(studio, 'he');
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<link rel="alternate" hreflang="en" href="${esc(enUrl)}" />`,
    `<link rel="alternate" hreflang="he" href="${esc(heUrl)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(enUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(BRAND)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:locale" content="${he ? 'he_IL' : 'en_US'}" />`,
    `<script type="application/ld+json">${jsonForScript(buildStudioBlogJsonLd(studio, posts, lg))}</script>`,
  ].join('\n    ');
  const items = listable(posts, lg).map(p => [
    `<li><a href="${esc(postPath(p))}">${esc(p.title)}</a>`,
    p.excerpt ? `<p>${esc(p.excerpt)}</p>` : '',
    `</li>`,
  ].join(''));
  const body = [
    `<main class="pt-24 pb-16 px-4 max-w-5xl mx-auto" data-prerendered="studio-blog">`,
    `<p><a href="${esc(studioPath(studio, lg))}">${esc(studioDisplayName(studio, lg))}</a></p>`,
    `<h1>${esc(studioBlogTitle(studio, lg))}</h1>`,
    items.length ? `<ul>${items.join('')}</ul>` : '',
    `</main>`,
  ].filter(Boolean).join('');
  return fillPage(indexHtml, { lang: lg, head, body });
}
