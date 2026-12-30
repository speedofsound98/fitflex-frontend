// Titles and descriptions of the public list pages: shared by the React app and the Vercel
// Function api/list-page.js, so what Google reads first and what the app sets are the same.
// (Plain JS, like studioPage.js: no React, no JSON imports, no browser globals.)
import { BRAND, normLang } from './studioPage.js';

const PAGES = {
  studios: {
    en: {
      path: '/studios',
      name: 'Find a Fitness Studio', // usePageTitle adds the brand
      title: `Find a Fitness Studio — ${BRAND}`,
      description: `Browse fitness and wellness studios on ${BRAND}: classes, hours and appointments. No account needed.`,
    },
  },
  // True both before and after buying credits opens (VITE_PRICING_OPEN).
  pricing: {
    en: {
      path: '/pricing',
      name: 'Class Credits',
      title: `Class Credits — ${BRAND}`,
      description: `One ${BRAND} credit balance works at every studio. Use credits to book classes, and get them back if you cancel before the class starts.`,
    },
  },
  privacy: {
    en: {
      path: '/privacy',
      title: `Privacy Policy — ${BRAND}`,
      description: `What ${BRAND} knows about you, why, who else sees it, and how to have it deleted.`,
    },
    he: {
      path: '/he/privacy',
      title: `מדיניות פרטיות | ${BRAND}`,
      description: `מה ${BRAND} יודעת עליכם, למה, מי עוד רואה את זה ואיך מוחקים.`,
    },
  },
  blog: {
    en: {
      path: '/blog',
      title: `${BRAND} Blog`,
      description: `Training tips, running routes, and fitness inspiration from the ${BRAND} community.`,
    },
    he: {
      path: '/he/blog',
      title: `הבלוג של ${BRAND} | ${BRAND}`,
      description: `טיפים לאימון, מסלולי ריצה והשראה לכושר בבלוג של ${BRAND}.`,
    },
  },
};

// → { lang, path, title, description, translated } or null for a page that isn't listed.
// A page without a version in `lang` is the English one.
export function listPage(page, lang = 'en') {
  const versions = Object.hasOwn(PAGES, page) ? PAGES[page] : null;
  if (!versions) return null;
  const lg = versions[normLang(lang)] ? normLang(lang) : 'en';
  return { ...versions[lg], lang: lg, translated: Boolean(versions.he), paths: { en: versions.en.path, he: versions.he?.path } };
}
