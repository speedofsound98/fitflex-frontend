// Studio pages: shared by the React app and the Vercel Functions in api/ (which run in
// Node, so this file must stay plain JS: no React, no JSON imports, no browser globals).

// The public site address and brand: the only place they are written down.
// The domain may still change; set VITE_SITE_URL on Vercel (used at build time by the
// app and at run time by the functions).
const viteEnv = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const nodeEnv = globalThis.process?.env || {};
export const SITE_URL = String(viteEnv.VITE_SITE_URL || nodeEnv.VITE_SITE_URL || 'https://fitflex.nadavhardof.com')
  .trim().replace(/\/+$/, '');
export const BRAND = 'FitFlex';

// Same list and order as the backend (studio-public.js SERVICES).
export const SERVICES = [
  'shiatsu', 'massage', 'reflexology', 'acupuncture', 'physiotherapy', 'yoga', 'pilates',
  'meditation', 'personal-training', 'hiit', 'crossfit', 'cycling', 'boxing',
  'martial-arts', 'dance', 'swimming', 'running',
];

// The app uses the `services.*` keys in src/locales; the functions use this table.
// A test keeps the two identical.
export const SERVICE_LABELS = {
  en: {
    shiatsu: 'Shiatsu', massage: 'Massage', reflexology: 'Reflexology', acupuncture: 'Acupuncture',
    physiotherapy: 'Physiotherapy', yoga: 'Yoga', pilates: 'Pilates', meditation: 'Meditation',
    'personal-training': 'Personal training', hiit: 'HIIT', crossfit: 'CrossFit', cycling: 'Cycling',
    boxing: 'Boxing', 'martial-arts': 'Martial arts', dance: 'Dance', swimming: 'Swimming', running: 'Running',
  },
  he: {
    shiatsu: 'שיאצו', massage: 'עיסוי', reflexology: 'רפלקסולוגיה', acupuncture: 'דיקור סיני',
    physiotherapy: 'פיזיותרפיה', yoga: 'יוגה', pilates: 'פילאטיס', meditation: 'מדיטציה',
    'personal-training': 'אימון אישי', hiit: 'HIIT', crossfit: 'קרוספיט', cycling: 'רכיבה על אופניים',
    boxing: 'אגרוף', 'martial-arts': 'אומנויות לחימה', dance: 'ריקוד', swimming: 'שחייה', running: 'ריצה',
  },
};

// Hands-on treatments: such a studio is a HealthAndBeautyBusiness in schema.org terms,
// anything else a SportsActivityLocation.
export const BODYWORK = ['shiatsu', 'massage', 'reflexology', 'acupuncture', 'physiotherapy'];

export const normLang = (lng) => (String(lng || '').toLowerCase().startsWith('he') ? 'he' : 'en');

// The address of a studio's page in a language. Falls back to the id (the page then
// redirects to the slug).
export function studioPath(studio, lang = 'en') {
  const key = studio?.slug || studio?.id;
  if (key == null || key === '') return '/studios';
  return `${normLang(lang) === 'he' ? '/he' : ''}/studios/${encodeURIComponent(String(key))}`;
}

// Which page a URL is: { key, lang } or null. `/studios/x` → en, `/he/studios/x` → he.
export function parseStudioPath(pathname) {
  const m = /^\/(?:(he)\/)?studios\/([^/]+)\/?$/.exec(String(pathname || ''));
  if (!m) return null;
  let key;
  try { key = decodeURIComponent(m[2]); } catch { return null; }
  return { key, lang: m[1] ? 'he' : 'en' };
}

// A slug, an old slug or a numeric id. Same rule the backend uses for slugs, plus ids.
export const validKey = (key) => typeof key === 'string' && /^[a-z0-9-]{1,60}$/i.test(key);

// Page address rule, word for word the backend's (studio-public.js validSlug).
export const SLUG_RULE = 'Page address: 3–60 lowercase letters, digits and dashes, with at least one letter';
export function validSlug(s) {
  return typeof s === 'string' && s.length >= 3 && s.length <= 60 && /^[a-z0-9-]+$/.test(s) &&
    /[a-z]/.test(s) && !s.startsWith('-') && !s.endsWith('-') && !s.includes('--');
}

const clean = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());
const hasHebrew = (s) => /[\u0590-\u05FF]/.test(s);

// The text shown on the page in a language: Hebrew fields on the Hebrew page, English
// otherwise; an empty Hebrew field falls back to the English one.
export function localized(studio, lang) {
  const he = normLang(lang) === 'he';
  const pick = (k) => (he && clean(studio?.[`${k}_he`])) || clean(studio?.[k]);
  const services = (Array.isArray(studio?.services) ? studio.services : []).filter((s) => SERVICES.includes(s));
  return {
    name: pick('name'),
    otherName: he ? clean(studio?.name) : clean(studio?.name_he),
    tagline: pick('tagline'),
    about: pick('about'),
    location: pick('location'),
    city: pick('city'),
    neighbourhood: pick('neighbourhood'),
    services,
    serviceLabels: services.map((s) => SERVICE_LABELS[he ? 'he' : 'en'][s]),
  };
}

// "{name} – {services} in {city} | FitFlex" / "{name} – {services} ב{city} | FitFlex",
// leaving out the parts the studio hasn't filled in. At most three services.
export function pageTitle(studio, lang) {
  const he = normLang(lang) === 'he';
  const l = localized(studio, lang);
  const services = l.serviceLabels.slice(0, 3).join(', ');
  // Hebrew attaches ב to the city; before a non-Hebrew word it takes a hyphen (ב-Jerusalem).
  const inCity = !l.city ? '' : he ? `ב${hasHebrew(l.city) ? '' : '-'}${l.city}` : `in ${l.city}`;
  let what = '';
  if (services && inCity) what = `${services} ${inCity}`;
  else if (services) what = services;
  else if (l.city) what = l.city;
  const name = l.name || BRAND;
  return `${what ? `${name} – ${what}` : name} | ${BRAND}`;
}

// About text (or tagline) shortened for a meta description; a generated sentence otherwise.
export function metaDescription(studio, lang) {
  const he = normLang(lang) === 'he';
  const l = localized(studio, lang);
  const text = (l.about || l.tagline).replace(/\s+/g, ' ').trim();
  if (text) return text.length <= 160 ? text : `${text.slice(0, 157).replace(/\s+\S*$/, '')}…`;
  const services = l.serviceLabels.join(', ');
  if (he) {
    const where = l.city ? ` ב${hasHebrew(l.city) ? '' : '-'}${l.city}` : '';
    return `${l.name}${services ? `: ${services}` : ''}${where}. מידע, שעות ויצירת קשר ב-${BRAND}.`;
  }
  return `${l.name}${services ? `: ${services}` : ''}${l.city ? ` in ${l.city}` : ''}. Details, hours and contact on ${BRAND}.`;
}

// "9:00–18:00", or '' when the studio hasn't set hours. Studios with weekly opening hours
// (opening_hours) get a table instead (studioProfile.js hoursRows), so this is '' for them.
export function hoursText(studio) {
  const week = studio?.opening_hours;
  if (week && typeof week === 'object' && Object.values(week).some((r) => Array.isArray(r) && r.length)) return '';
  const o = studio?.opening_hour, c = studio?.closing_hour;
  if (!Number.isInteger(o) || !Number.isInteger(c) || o < 0 || c > 24 || o >= c) return '';
  return `${o}:00–${c}:00`;
}

// Whether the schema.org type should be HealthAndBeautyBusiness.
export function isBodywork(services) {
  const list = Array.isArray(services) ? services : [];
  const body = list.filter((s) => BODYWORK.includes(s)).length;
  return body > 0 && body >= list.length - body;
}

// What a strong page still lacks, for the settings checklist. Plain list, no score.
export function pageChecklist(studio) {
  const s = studio || {};
  const filled = (v) => clean(v) !== '';
  return [
    { key: 'about', label: 'About text (English)', done: filled(s.about) },
    { key: 'about_he', label: 'About text (Hebrew)', done: filled(s.about_he) },
    { key: 'services', label: 'At least one service in "What you offer"', done: Array.isArray(s.services) && s.services.length > 0 },
    { key: 'city', label: 'City', done: filled(s.city) },
    { key: 'name_he', label: 'Hebrew name', done: filled(s.name_he) },
    { key: 'cover_photo', label: 'Cover photo', done: filled(s.cover_photo) },
    { key: 'contact', label: 'Phone or website', done: filled(s.phone) || filled(s.website) },
    { key: 'hours', label: 'Opening hours for each day', done: !!s.opening_hours && Object.values(s.opening_hours).some((r) => Array.isArray(r) && r.length > 0) },
    { key: 'sessions', label: 'Session lengths', done: Array.isArray(s.session_minutes) && s.session_minutes.length > 0 },
    { key: 'languages', label: 'Languages you speak', done: Array.isArray(s.languages) && s.languages.length > 0 },
    { key: 'access', label: 'Accessibility (step-free, floor or notes)', done: typeof s.step_free === 'boolean' || filled(s.floor) || filled(s.access_notes) || filled(s.access_notes_he) },
    { key: 'contact_button', label: 'A contact button (WhatsApp, call or email)', done: !!s.contact && Object.keys(s.contact).length > 0 },
  ];
}

// Hebrew page fields, with the backend's length limits (studio-public.js TEXT_LIMITS).
export const HE_FIELDS = [
  { key: 'name_he', label: 'Name', max: 80, placeholder: 'למשל: לורנס ברמן – שיאצו' },
  { key: 'tagline_he', label: 'Tagline', max: 140 },
  { key: 'about_he', label: 'About', max: 3000, type: 'textarea' },
  { key: 'location_he', label: 'Street address', max: 160, placeholder: 'למשל: אפרים 2' },
  { key: 'city_he', label: 'City', max: 60, placeholder: 'למשל: ירושלים' },
  { key: 'neighbourhood_he', label: 'Neighbourhood', max: 60, placeholder: 'למשל: בקעה' },
];

// Studio settings: checks the form before it is sent; the first problem as a message, or ''.
export function validateProfileForm(form, savedSlug) {
  const slug = (form.slug || '').trim().toLowerCase();
  if (slug !== (savedSlug || '') && !validSlug(slug)) return SLUG_RULE;
  for (const f of HE_FIELDS) {
    const v = (form[f.key] || '').trim();
    if (v.length > f.max) return `Hebrew ${f.label.toLowerCase()} is too long (max ${f.max} characters)`;
  }
  return '';
}
