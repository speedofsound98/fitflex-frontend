// Blog posts in English and Hebrew: shared by the React app and the Vercel Functions in api/
// (plain JS, like studioPage.js: no React, no JSON imports, no browser globals).
//
// A post has one language. Its address carries it: /blog/:slug (English), /he/blog/:slug
// (Hebrew). A translation is a different post with its own slug.
import { BRAND, normLang, studioPath } from './studioPage.js';

export const blogListPath = (lang = 'en') => (normLang(lang) === 'he' ? '/he/blog' : '/blog');

// The address of a post: by its own language when the post is given, else by `lang`.
export function postPath(post, lang) {
  const slug = typeof post === 'string' ? post : post?.slug;
  const lg = normLang(typeof post === 'object' && post?.lang ? post.lang : lang);
  if (!slug) return blogListPath(lg);
  return `${lg === 'he' ? '/he' : ''}/blog/${encodeURIComponent(String(slug))}`;
}

// Which post a URL is: { slug, lang } or null.
export function parseBlogPath(pathname) {
  const m = /^\/(?:(he)\/)?blog\/([^/]+)\/?$/.exec(String(pathname || ''));
  if (!m) return null;
  let slug;
  try { slug = decodeURIComponent(m[2]); } catch { return null; }
  return { slug, lang: m[1] ? 'he' : 'en' };
}

// What the backend accepts as a post address (it lowercases).
export const validPostKey = (key) => typeof key === 'string' && /^[a-z0-9-]{1,100}$/i.test(key);

// The studio's name in a language (Hebrew falls back to English).
export function studioDisplayName(studio, lang) {
  if (!studio) return '';
  const he = normLang(lang) === 'he';
  return String((he && studio.name_he?.trim()) || studio.name || '').trim();
}

export const postStudioPath = (studio, lang) => studioPath(studio, lang);

// A studio's own blog page: /studios/:slug/blog (English), /he/studios/:slug/blog (Hebrew).
export function studioBlogPath(studio, lang = 'en') {
  const slug = typeof studio === 'string' ? studio : studio?.slug;
  if (!slug) return blogListPath(lang);
  return `${normLang(lang) === 'he' ? '/he' : ''}/studios/${encodeURIComponent(String(slug))}/blog`;
}

// "Laurence Berman's blog" / "הבלוג של לורנס ברמן" (the studio's full name, which may be a
// person's or a business's; a name ending in s gets a bare apostrophe).
export function studioBlogTitle(studio, lang) {
  const name = studioDisplayName(studio, lang) || BRAND;
  if (normLang(lang) === 'he') return `הבלוג של ${name}`;
  return /s$/i.test(name) ? `${name}' blog` : `${name}'s blog`;
}

export const postTitle = (post) => `${String(post?.title || '').trim() || BRAND} | ${BRAND}`;

// Visible text of sanitised article HTML (for a description when there is no excerpt).
export function htmlToText(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
}

// The excerpt, or the start of the article, cut to ~160 characters at a word.
export function postDescription(post) {
  const text = (String(post?.excerpt || '').trim() || htmlToText(post?.content)).replace(/\s+/g, ' ');
  if (text.length <= 160) return text;
  return `${text.slice(0, 157).replace(/\s+\S*$/, '')}…`;
}

// The localised UI words the crawler page and the app both use.
export const BLOG_UI = {
  en: { readOther: 'קראו בעברית', about: 'About', blog: 'Blog', back: 'Back to the blog', by: 'By' },
  he: { readOther: 'Read in English', about: 'על', blog: 'בלוג', back: 'חזרה לבלוג', by: 'מאת' },
};

// Admin editor: which posts this one can be a translation of: originals (not translations themselves)
// in the other language that don't already have a translation (other than this post).
export function translationCandidates(posts, current, lang) {
  const id = current?.id;
  const translatedBy = new Map(posts.filter(p => p.translation_of).map(p => [p.translation_of, p.id]));
  return posts.filter(p => p.id !== id && !p.translation_of && (p.lang || 'en') !== lang &&
    (!translatedBy.has(p.id) || translatedBy.get(p.id) === id));
}

