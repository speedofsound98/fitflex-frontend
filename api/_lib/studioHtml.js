// Builds the crawler-readable studio page: the app's own index.html with the studio's
// title, description, canonical, hreflang, Open Graph, schema.org JSON-LD and real text
// inside #root. React's createRoot replaces that text when the app loads, so visitors
// get the normal app; crawlers that don't run JavaScript get the content.
import {
  SITE_URL, BRAND, localized, pageTitle, metaDescription, hoursText, isBodywork, studioPath, normLang,
} from '../../src/utils/studioPage.js';
import { esc, jsonForScript, safeHttpUrl, instagramUrl } from './html.js';
import { studioIconDataUri } from '../../src/utils/studioIcon.js';

const UI = {
  en: {
    services: 'Services', address: 'Address', hours: 'Opening hours', about: 'About',
    contact: 'Contact', other: 'לדף בעברית', otherLang: 'he', book: `Book and message on ${BRAND}`,
  },
  he: {
    services: 'שירותים', address: 'כתובת', hours: 'שעות פתיחה', about: 'אודות',
    contact: 'יצירת קשר', other: 'English page', otherLang: 'en', book: `הזמנה והודעות ב-${BRAND}`,
  },
};

export function canonicalUrl(studio, lang) {
  return `${SITE_URL}${studioPath({ slug: studio.slug, id: studio.id }, lang)}`;
}

// What to do with a request for `key`, given the studio the API found for it.
// Old slugs, ids and odd capitalisation go to the canonical address (301).
export function decide(key, studio, lang) {
  if (!studio) return { status: 404 };
  if (studio.slug && studio.slug !== key) return { status: 301, location: studioPath(studio, lang) };
  return { status: 200 };
}

export function buildJsonLd(studio, lang) {
  const l = localized(studio, lang);
  const he = normLang(lang) === 'he';
  const data = {
    '@context': 'https://schema.org',
    '@type': isBodywork(l.services) ? 'HealthAndBeautyBusiness' : 'SportsActivityLocation',
    '@id': `${canonicalUrl(studio, 'en')}#business`,
    name: l.name,
    url: canonicalUrl(studio, lang),
    inLanguage: he ? 'he' : 'en',
  };
  if (l.otherName && l.otherName !== l.name) data.alternateName = l.otherName;
  const description = l.about || l.tagline;
  if (description) data.description = description;
  if (l.location || l.city) {
    data.address = { '@type': 'PostalAddress' };
    if (l.location) data.address.streetAddress = l.location;
    if (l.city) data.address.addressLocality = l.city;
  }
  if (studio.phone) data.telephone = String(studio.phone).trim();
  const image = safeHttpUrl(studio.cover_photo);
  if (image) data.image = image;
  const sameAs = [safeHttpUrl(studio.website), instagramUrl(studio.instagram)].filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  if (l.serviceLabels.length) data.knowsAbout = l.serviceLabels;
  // No openingHoursSpecification: the studio sets hours but not which days.
  return data;
}

function headTags(studio, lang) {
  const he = normLang(lang) === 'he';
  const title = pageTitle(studio, lang);
  const description = metaDescription(studio, lang);
  const url = canonicalUrl(studio, lang);
  const image = safeHttpUrl(studio.cover_photo);
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<link rel="alternate" hreflang="en" href="${esc(canonicalUrl(studio, 'en'))}" />`,
    `<link rel="alternate" hreflang="he" href="${esc(canonicalUrl(studio, 'he'))}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl(studio, 'en'))}" />`,
    `<meta property="og:type" content="website" />`,
    `<link rel="icon" href="${esc(studioIconDataUri(studio))}" type="image/svg+xml" />`,
    `<meta property="og:site_name" content="${esc(BRAND)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:locale" content="${he ? 'he_IL' : 'en_US'}" />`,
    `<meta property="og:locale:alternate" content="${he ? 'en_US' : 'he_IL'}" />`,
    image ? `<meta property="og:image" content="${esc(image)}" />` : null,
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<script type="application/ld+json">${jsonForScript(buildJsonLd(studio, lang))}</script>`,
  ].filter(Boolean).join('\n    ');
}

function paragraphs(text) {
  return String(text).split(/\n\s*\n|\r?\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`).join('');
}

export function bodyHtml(studio, lang) {
  const lg = normLang(lang);
  const t = UI[lg];
  const l = localized(studio, lg);
  const hours = hoursText(studio);
  const place = [l.location, l.neighbourhood, l.city].filter(Boolean).join(', ');
  const website = safeHttpUrl(studio.website);
  const insta = instagramUrl(studio.instagram);
  const parts = [
    `<main class="pt-24 pb-16 px-4 max-w-4xl mx-auto" data-prerendered="studio">`,
    `<article>`,
    `<h1>${esc(l.name)}</h1>`,
    l.tagline ? `<p>${esc(l.tagline)}</p>` : '',
    l.serviceLabels.length
      ? `<section><h2>${t.services}</h2><ul>${l.serviceLabels.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : '',
    place ? `<section><h2>${t.address}</h2><address>${esc(place)}</address></section>` : '',
    hours ? `<section><h2>${t.hours}</h2><p dir="ltr">${esc(hours)}</p></section>` : '',
    l.about ? `<section><h2>${t.about}</h2>${paragraphs(l.about)}</section>` : '',
    (studio.phone || website || insta)
      ? `<section><h2>${t.contact}</h2><ul>${[
        studio.phone ? `<li><a href="tel:${esc(String(studio.phone).replace(/[^\d+]/g, ''))}" dir="ltr">${esc(studio.phone)}</a></li>` : '',
        website ? `<li><a href="${esc(website)}" rel="noopener">${esc(website)}</a></li>` : '',
        insta ? `<li><a href="${esc(insta)}" rel="noopener">${esc(studio.instagram)}</a></li>` : '',
      ].join('')}</ul></section>` : '',
    `<p><a href="${esc(studioPath(studio, t.otherLang))}" hreflang="${t.otherLang}" lang="${t.otherLang}">${t.other}</a></p>`,
    `<p>${esc(t.book)}</p>`,
    `</article>`,
    `</main>`,
  ];
  return parts.filter(Boolean).join('');
}

// Tags in index.html that a studio page replaces with its own.
const REPLACED_HEAD = [
  /<title>[\s\S]*?<\/title>\s*/i,
  /<meta\s+name="description"[^>]*>\s*/gi,
  /<link\s+rel="canonical"[^>]*>\s*/gi,
  /<link\s+rel="alternate"\s+hreflang[^>]*>\s*/gi,
  /<meta\s+property="og:[^"]*"[^>]*>\s*/gi,
  /<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi,
  /<link\s+rel="icon"[^>]*>\s*/gi,
];

function setHtmlLang(html, lang) {
  const he = normLang(lang) === 'he';
  return html.replace(/<html\b[^>]*>/i, () => `<html lang="${he ? 'he' : 'en'}" dir="${he ? 'rtl' : 'ltr'}">`);
}

const ROOT = /<div id="root">\s*<\/div>/i;

export function renderStudioPage(indexHtml, studio, lang) {
  let html = setHtmlLang(indexHtml, lang);
  for (const re of REPLACED_HEAD) html = html.replace(re, '');
  // Function replacers throughout: a studio's text containing "$&", "$'" or "$1" must stay literal.
  const head = headTags(studio, lang);
  html = html.replace(/<\/head>/i, () => `${head}\n  </head>`);
  const body = `<div id="root">${bodyHtml(studio, lang)}</div>`;
  return ROOT.test(html) ? html.replace(ROOT, () => body) : html.replace(/<body([^>]*)>/i, (m) => `${m}${body}`);
}

// index.html as it is, for a missing studio (with noindex) or when the API is down.
export function renderPlain(indexHtml, { noindex = false } = {}) {
  if (!noindex) return indexHtml;
  return indexHtml.replace(/<\/head>/i, () => '<meta name="robots" content="noindex" />\n  </head>');
}

// Last resort when index.html itself can't be fetched: the content plus a link into the app.
export const MINIMAL_INDEX = '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n' +
  '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  </head>\n' +
  '  <body>\n    <div id="root"></div>\n  </body>\n</html>\n';
