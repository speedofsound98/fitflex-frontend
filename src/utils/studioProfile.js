// Studio profile 2.0: opening hours, sessions, treatment styles, languages, what to bring,
// accessibility, directions and contact buttons. Shared by the React app and the Vercel
// Functions in api/ (plain JS: no React, no JSON imports, no browser globals).
// Wording for both page languages lives here, so the app and the crawler HTML say the same.
import { BRAND, SERVICE_LABELS, normLang } from './studioPage.js';

// Israeli week: Sunday first. Same keys as the backend (studio-profile.js DAYS).
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SCHEMA_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Same list as the backend (studio-profile.js LANGUAGE_CODES).
export const LANGUAGES = {
  en: {
    he: 'Hebrew', en: 'English', ar: 'Arabic', ru: 'Russian', fr: 'French', es: 'Spanish', de: 'German',
    am: 'Amharic', it: 'Italian', pt: 'Portuguese', uk: 'Ukrainian', yi: 'Yiddish', ro: 'Romanian',
    hu: 'Hungarian', pl: 'Polish', nl: 'Dutch', fa: 'Persian', ti: 'Tigrinya',
  },
  he: {
    he: 'עברית', en: 'אנגלית', ar: 'ערבית', ru: 'רוסית', fr: 'צרפתית', es: 'ספרדית', de: 'גרמנית',
    am: 'אמהרית', it: 'איטלקית', pt: 'פורטוגזית', uk: 'אוקראינית', yi: 'יידיש', ro: 'רומנית',
    hu: 'הונגרית', pl: 'פולנית', nl: 'הולנדית', fa: 'פרסית', ti: 'תיגרינית',
  },
};
export const LANGUAGE_CODES = Object.keys(LANGUAGES.en);

export const TEXT = {
  en: {
    hours: 'Hours', closed: 'Closed', openNow: 'Open now', closedNow: 'Closed now',
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    sessions: 'Sessions', min: 'min', languages: 'Languages', conversational: 'conversational',
    bring: 'What to bring and wear', access: 'Accessibility and getting there', programs: 'Also available through',
    stepFree: 'Step-free access', notStepFree: 'Not step-free (there are steps)', floor: 'Floor', parking: 'Parking',
    directions: 'Get directions', contact: 'Contact', whatsapp: 'WhatsApp', call: 'Call', email: 'Email',
    wheelchair: 'Wheelchair accessible',
  },
  he: {
    hours: 'שעות פעילות', closed: 'סגור', openNow: 'פתוח עכשיו', closedNow: 'סגור עכשיו',
    days: ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'],
    sessions: 'משך טיפול', min: 'דק׳', languages: 'שפות', conversational: 'ברמת שיחה',
    bring: 'מה להביא וללבוש', access: 'נגישות והגעה', programs: 'זמין גם דרך',
    stepFree: 'גישה ללא מדרגות', notStepFree: 'יש מדרגות בכניסה', floor: 'קומה', parking: 'חניה',
    directions: 'איך מגיעים', contact: 'יצירת קשר', whatsapp: 'וואטסאפ', call: 'התקשרו', email: 'אימייל',
    wheelchair: 'נגיש לכיסאות גלגלים',
  },
};

const clean = (v) => (typeof v === 'string' ? v.trim() : '');
const t = (lang) => TEXT[normLang(lang)];
const toMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const ranges = (hours, day) => (Array.isArray(hours?.[day]) ? hours[day] : [])
  .filter((r) => Array.isArray(r) && r.length === 2 && r.every((x) => typeof x === 'string' && /^\d\d:\d\d$/.test(x)));

export const hasHours = (hours) => DAYS.some((d) => ranges(hours, d).length > 0);

// [{ day: 'sun', label: 'Sunday', text: '09:00–13:00, 15:00–19:30' | 'Closed', closed }]
export function hoursRows(studio, lang) {
  const h = studio?.opening_hours;
  if (!hasHours(h)) return [];
  const tx = t(lang);
  return DAYS.map((day, i) => {
    const r = ranges(h, day);
    return { day, label: tx.days[i], closed: !r.length, text: r.length ? r.map(([a, b]) => `${a}–${b}`).join(', ') : tx.closed };
  });
}

// Weekday and minutes since midnight in Jerusalem, whatever the visitor's own time zone.
export function jerusalemNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map((p) => [p.type, p.value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { day: DAYS[day], minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

// true / false, or null when the studio hasn't set weekly hours.
export function isOpenNow(hours, date = new Date()) {
  if (!hasHours(hours)) return null;
  const { day, minutes } = jerusalemNow(date);
  return ranges(hours, day).some(([a, b]) => minutes >= toMin(a) && minutes < toMin(b));
}

// schema.org openingHoursSpecification: days with the same ranges are grouped.
export function openingHoursSpec(hours) {
  if (!hasHours(hours)) return [];
  const groups = new Map();
  DAYS.forEach((day, i) => {
    for (const [opens, closes] of ranges(hours, day)) {
      const k = `${opens}-${closes}`;
      if (!groups.has(k)) groups.set(k, { '@type': 'OpeningHoursSpecification', dayOfWeek: [], opens, closes: closes === '24:00' ? '23:59' : closes });
      groups.get(k).dayOfWeek.push(SCHEMA_DAYS[i]);
    }
  });
  return [...groups.values()];
}

export function sessionMinutes(studio) {
  const s = Array.isArray(studio?.session_minutes) ? studio.session_minutes : [];
  return s.filter((n) => Number.isInteger(n) && n >= 15 && n <= 240);
}

// "45 / 60 min" (shortest first), or ''.
export function sessionsText(studio, lang) {
  const s = [...sessionMinutes(studio)].sort((a, b) => a - b);
  return s.length ? `${s.join(' / ')} ${t(lang).min}` : '';
}

// The studio's short description of how it does a service, in the page language (English fallback).
export function serviceDetail(studio, service, lang) {
  const d = studio?.service_details?.[service];
  if (!d || typeof d !== 'object') return '';
  return (normLang(lang) === 'he' && clean(d.he)) || clean(d.en);
}

export function studioLanguages(studio) {
  const l = Array.isArray(studio?.languages) ? studio.languages : [];
  return l.filter((x) => x && LANGUAGE_CODES.includes(x.code) && ['fluent', 'conversational'].includes(x.level));
}

// "Hebrew, French, English · German (conversational)"
export function languagesText(studio, lang) {
  const lg = normLang(lang);
  const l = studioLanguages(studio);
  const name = (x) => LANGUAGES[lg][x.code];
  const fluent = l.filter((x) => x.level === 'fluent').map(name).join(', ');
  const conv = l.filter((x) => x.level === 'conversational').map(name).join(', ');
  return [fluent, conv && `${conv} (${t(lg).conversational})`].filter(Boolean).join(' · ');
}

const pick = (studio, k, lang) => (normLang(lang) === 'he' && clean(studio?.[`${k}_he`])) || clean(studio?.[k]);

export const bringText = (studio, lang) => pick(studio, 'bring', lang);

// "Floor: 1 (elevator)" / "קומת קרקע". A value that already says "floor" (or קומה/קומת) is
// shown as is; on the Hebrew page an English "ground" with no Hebrew text becomes קומת קרקע.
export function floorText(studio, lang) {
  const he = normLang(lang) === 'he';
  let v = (he && clean(studio?.floor_he)) || clean(studio?.floor);
  if (!v) return '';
  if (he && !clean(studio?.floor_he) && /^ground( floor)?$/i.test(v)) return 'קומת קרקע';
  if (/\bfloor\b|קומ[הת]/i.test(v)) return v;
  return `${t(lang).floor}: ${v}`;
}

// The lines of the accessibility section, in the page language.
export function accessLines(studio, lang) {
  const tx = t(lang);
  const lines = [];
  if (studio?.step_free === true) lines.push(tx.stepFree);
  if (studio?.step_free === false) lines.push(tx.notStepFree);
  const floor = floorText(studio, lang);
  if (floor) lines.push(floor);
  const parking = pick(studio, 'parking', lang);
  if (parking) lines.push(`${tx.parking}: ${parking}`);
  const notes = pick(studio, 'access_notes', lang);
  if (notes) lines.push(notes);
  return lines;
}

// Street + city in the page language, for the map apps. (With the neighbourhood in it,
// Google Maps and Waze stopped at the neighbourhood instead of the building.)
export function directionsAddress(studio, lang) {
  return ['location', 'city'].map((k) => pick(studio, k, lang)).filter(Boolean).join(', ');
}

// The studio's exact spot, when it set one: { lat, lng } or null.
export function studioGeo(studio) {
  const lat = Number(studio?.geo_lat);
  const lng = Number(studio?.geo_lng);
  if (studio?.geo_lat == null || studio?.geo_lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

// "31.7607, 35.2197", or a Google Maps link with the spot in it → { lat, lng }; '' → null;
// anything else → undefined (not understood).
export function parseGeo(text) {
  const s = clean(text);
  if (!s) return null;
  const m = s.match(/@(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/) ||
    s.match(/[?&](?:q|query|destination|ll)=(-?\d{1,2}(?:\.\d+)?)(?:,|%2C)\s*(-?\d{1,3}(?:\.\d+)?)/i) ||
    s.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return undefined;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : undefined;
}

// The heading for programsText: in Hebrew it follows the studio's grammatical gender.
export function programsLabel(studio, lang) {
  if (normLang(lang) !== 'he') return TEXT.en.programs;
  return { f: 'גם מקבלת דרך', m: 'גם מקבל דרך' }[studio?.gender_he] || 'גם מקבלים דרך';
}

export function programsText(studio, lang) {
  return pick(studio, 'programs', lang);
}

// Google Maps and Waze. (Moovit's web link needs coordinates and a metro id, which
// FitFlex doesn't store, so it is left out.)
export function directionsLinks(studio, lang) {
  const geo = studioGeo(studio);
  if (geo) {
    // The exact building: both apps take coordinates.
    const ll = `${geo.lat},${geo.lng}`;
    return {
      google: `https://www.google.com/maps/dir/?api=1&destination=${ll}`,
      waze: `https://waze.com/ul?ll=${ll}&navigate=yes`,
    };
  }
  const addr = directionsAddress(studio, lang);
  if (!clean(studio?.location)) return null; // a city alone is not a destination
  const q = encodeURIComponent(addr);
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    waze: `https://waze.com/ul?q=${q}&navigate=yes`,
  };
}

// Same rule as the backend (studio-profile.js normalisePhone): 050-123 4567 → +972501234567.
export function normalisePhone(v) {
  let s = String(v ?? '').trim().replace(/[\s().-]/g, '');
  if (!s) return '';
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (/^0[2-9]\d{7,8}$/.test(s)) s = '+972' + s.slice(1);
  else if (/^972\d{8,9}$/.test(s)) s = '+' + s;
  if (!/^\+[1-9]\d{7,14}$/.test(s)) return null;
  if (s.startsWith('+9720')) s = '+972' + s.slice(5);
  return s;
}

export const validEmail = (e) => typeof e === 'string' && e.length <= 254 && /^[^\s@<>()",;:?&#/%=]+@[^\s@<>()",;:?&#/%=]+\.[a-z]{2,}$/i.test(e.trim());

// wa.me link with a message in the page language naming the studio's first service.
export function whatsappUrl(studio, lang) {
  const n = normalisePhone(studio?.contact?.whatsapp);
  if (!n) return '';
  const he = normLang(lang) === 'he';
  const svc = (Array.isArray(studio?.services) ? studio.services : []).find((s) => SERVICE_LABELS.en[s]);
  let text;
  if (he) {
    text = `שלום, מצאתי אותך ב-${BRAND} ואשמח לקבוע תור${svc ? ` ל${SERVICE_LABELS.he[svc]}` : ''}`;
  } else {
    const label = svc ? SERVICE_LABELS.en[svc] : '';
    const word = label && label !== label.toUpperCase() ? label.toLowerCase() : label;
    text = `Hi, I found you on ${BRAND} and would like to book ${word ? `a ${word} session` : 'a session'}`;
  }
  return `https://wa.me/${n.slice(1)}?text=${encodeURIComponent(text)}`;
}

export function mailtoUrl(studio, lang) {
  const e = clean(studio?.contact?.email);
  if (!validEmail(e)) return '';
  const subject = normLang(lang) === 'he' ? `פנייה דרך ${BRAND}` : `Booking enquiry via ${BRAND}`;
  return `mailto:${e}?subject=${encodeURIComponent(subject)}`;
}

export function telUrl(studio) {
  const p = clean(studio?.contact?.phone);
  return p ? `tel:${p.replace(/[^\d+]/g, '')}` : '';
}

// What the page shows as contact buttons: [{ kind, href, label }]
export function contactButtons(studio, lang) {
  const tx = t(lang);
  return [
    { kind: 'whatsapp', href: whatsappUrl(studio, lang), label: tx.whatsapp },
    { kind: 'call', href: telUrl(studio), label: tx.call },
    { kind: 'email', href: mailtoUrl(studio, lang), label: tx.email },
  ].filter((b) => b.href);
}

// ---- Settings ----

export const SESSION_PRESETS = [30, 45, 60, 75, 90, 120];
export const PROFILE_TEXT_LIMITS = {
  bring: 300, bring_he: 300, access_notes: 300, access_notes_he: 300,
  parking: 160, parking_he: 160, floor: 60, floor_he: 60, neighbourhood_he: 60,
  programs: 200, programs_he: 200,
};

// Checks the profile 2.0 parts of the settings form; the first problem, or ''.
// Messages match the backend's where it has the same check.
export function validateProfileExtras(form) {
  if (parseGeo(form.geo) === undefined) return 'Map location: paste two numbers like 31.7607, 35.2197, or a Google Maps link to the spot';
  const h = form.opening_hours || {};
  for (const day of DAYS) {
    const r = (h[day] || []).filter((x) => x[0] || x[1]);
    if (r.length > 2) return `opening_hours.${day}: at most 2 time ranges`;
    for (const [a, b] of r) {
      if (!/^\d\d:\d\d$/.test(a || '') || !/^\d\d:\d\d$/.test(b || '')) return `Opening hours (${TEXT.en.days[DAYS.indexOf(day)]}): fill in both times`;
      if (toMin(a) >= toMin(b)) return `opening_hours.${day}: each range must end after it starts`;
    }
    const s = [...r].sort((x, y) => toMin(x[0]) - toMin(y[0]));
    if (s.length === 2 && toMin(s[1][0]) < toMin(s[0][1])) return `opening_hours.${day}: the two ranges overlap`;
  }
  const sm = form.session_minutes || [];
  if (sm.length > 6 || sm.some((n) => !Number.isInteger(n) || n < 15 || n > 240)) {
    return 'Session lengths: up to 6 whole numbers of minutes between 15 and 240';
  }
  for (const [svc, d] of Object.entries(form.service_details || {})) {
    for (const lg of ['en', 'he']) {
      if (clean(d?.[lg]).length > 120) return `Treatment style for ${svc} is too long (max 120 characters)`;
    }
  }
  for (const [k, max] of Object.entries(PROFILE_TEXT_LIMITS)) {
    if (clean(form[k]).length > max) return `${k} is too long (max ${max} characters)`;
  }
  const c = form.contact || {};
  if (clean(c.whatsapp) && !normalisePhone(c.whatsapp)) {
    return 'WhatsApp number: use an international number, e.g. +972 50 123 4567, or an Israeli 05X number';
  }
  if (c.show_whatsapp && !clean(c.whatsapp)) return 'Add a WhatsApp number to show the WhatsApp button';
  if (clean(c.email) && !validEmail(c.email)) return 'Contact email is not a valid address';
  if (c.show_email && !clean(c.email)) return 'Add an email address to show the email button';
  return '';
}

// The PATCH body for these fields, from the settings form.
export function profileExtrasBody(form) {
  const hours = {};
  for (const day of DAYS) hours[day] = (form.opening_hours?.[day] || []).filter((r) => r[0] || r[1]).map((r) => [r[0], r[1]]);
  const details = {};
  for (const [svc, d] of Object.entries(form.service_details || {})) {
    if ((form.services || []).includes(svc)) details[svc] = { en: clean(d?.en), he: clean(d?.he) };
  }
  const c = form.contact || {};
  return {
    opening_hours: hasHours(hours) ? hours : null,
    session_minutes: form.session_minutes || [],
    service_details: details,
    languages: form.languages || [],
    step_free: form.step_free ?? null,
    geo: parseGeo(form.geo) ?? null,
    ...Object.fromEntries(Object.keys(PROFILE_TEXT_LIMITS).map((k) => [k, clean(form[k])])),
    contact: {
      whatsapp: clean(c.whatsapp), show_whatsapp: !!c.show_whatsapp, show_phone: !!c.show_phone,
      email: clean(c.email), show_email: !!c.show_email,
    },
  };
}

// The settings form's starting values for these fields, from the studio as loaded.
export function profileExtrasForm(studio) {
  const s = studio || {};
  const hours = {};
  for (const day of DAYS) hours[day] = ranges(s.opening_hours, day).map((r) => [...r]);
  const c = s.contact_settings || {};
  return {
    opening_hours: hours,
    session_minutes: sessionMinutes(s),
    service_details: s.service_details && typeof s.service_details === 'object' ? s.service_details : {},
    languages: studioLanguages(s),
    step_free: typeof s.step_free === 'boolean' ? s.step_free : null,
    geo: studioGeo(s) ? `${s.geo_lat}, ${s.geo_lng}` : '',
    ...Object.fromEntries(Object.keys(PROFILE_TEXT_LIMITS).map((k) => [k, s[k] || ''])),
    contact: {
      whatsapp: c.whatsapp || '', show_whatsapp: !!c.show_whatsapp, show_phone: !!c.show_phone,
      email: c.email || '', show_email: !!c.show_email,
    },
  };
}
