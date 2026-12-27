// Mechanical checks on the Hebrew translation. These can't tell whether a sentence makes sense
// (that needs a reader), but they catch the mistakes that break a page: missing keys, English
// left behind, placeholders lost or renamed, and missing Hebrew plural forms.
import { describe, it, expect } from 'vitest';
import en from './en.json';
import he from './he.json';
import { STYLE_RULES, LATIN_WORDS_OK, QUOTES_ENGLISH_UI } from './hebrewStyle.js';

const flat = (obj, prefix = '', out = {}) => {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') flat(v, key, out);
    else out[key] = v;
  }
  return out;
};
const EN = flat(en);
const HE = flat(he);

// Hebrew-only keys: i18next plural "exactly two" forms and gendered variants.
const EXTRA_SUFFIX = /_(two|female|male)$/;
const baseKey = (k) => k.replace(/_(zero|one|two|few|many|other|female|male)$/, '');

// Values that are meant to stay in Latin letters in Hebrew.
const LATIN_OK = new Set([
  'auth.emailPlaceholder', // you@example.com
  'blog.readInEnglish', // link to the English version, written in English on purpose
  'landing.world.language', // the name of the other language
  'landing.scroll.nav.languageName',
  'landing.world.press', // the keyboard key
  'running.garmin.businessTitle', // product name
  'running.stats.thisYear', // just the year
  'services.hiit',
  'landing.world.zones.hiit.title',
  'groups.sports.HIIT',
]);

const placeholders = (s) =>
  [...String(s).matchAll(/\{\{\s*([\w.]+)[^}]*\}\}/g)].map((m) => m[1]).sort();
const tags = (s) => [...String(s).matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();
const hasHebrew = (s) => /[֐-׿]/.test(s);

describe('Hebrew translation', () => {
  it('has every English key', () => {
    const missing = Object.keys(EN).filter((k) => !(k in HE));
    expect(missing).toEqual([]);
  });

  it('has no keys that English does not have (except plural/gender forms)', () => {
    const extra = Object.keys(HE).filter((k) => !(k in EN) && !EXTRA_SUFFIX.test(k));
    expect(extra).toEqual([]);
  });

  it('extra plural/gender forms belong to a real English key', () => {
    const orphans = Object.keys(HE)
      .filter((k) => !(k in EN) && EXTRA_SUFFIX.test(k))
      .filter((k) => !Object.keys(EN).some((e) => baseKey(e) === baseKey(k)));
    expect(orphans).toEqual([]);
  });

  it('every _one/_other plural also has a _two form (i18next does not fall back for 2)', () => {
    const bases = new Set(Object.keys(HE).filter((k) => /_other$/.test(k)).map(baseKey));
    const missing = [...bases].filter((b) => !(`${b}_two` in HE));
    expect(missing).toEqual([]);
  });

  it('keeps the same placeholders as English', () => {
    const bad = Object.keys(EN)
      .filter((k) => k in HE)
      // Hebrew singular may say the number in words ("סטודיו אחד") and drop {{count}}.
      .filter((k) => {
        const e = placeholders(EN[k]);
        const h = placeholders(HE[k]);
        if (/_one$/.test(k)) return h.some((p) => !e.includes(p));
        return e.join() !== h.join();
      })
      .map((k) => `${k}: "${EN[k]}" -> "${HE[k]}"`);
    expect(bad).toEqual([]);
  });

  it('every plural form of a key uses only placeholders English knows', () => {
    const bad = Object.keys(HE)
      .filter((k) => /_two$/.test(k))
      .filter((k) => {
        const other = EN[`${baseKey(k)}_other`];
        return other !== undefined && placeholders(HE[k]).some((p) => !placeholders(other).includes(p));
      });
    expect(bad).toEqual([]);
  });

  it('keeps the same markup tags as English', () => {
    const bad = Object.keys(EN)
      .filter((k) => k in HE && tags(EN[k]).join() !== tags(HE[k]).join())
      .map((k) => `${k}: "${EN[k]}" -> "${HE[k]}"`);
    expect(bad).toEqual([]);
  });

  it('has Hebrew in every value that has words (no English left behind)', () => {
    const bad = Object.entries(HE)
      .filter(([k, v]) => typeof v === 'string' && !LATIN_OK.has(k))
      .filter(([, v]) => /[A-Za-z]{3}/.test(v.replace(/\{\{[^}]*\}\}|<\/?\w+>|FitFlex|https?:\S+/g, '')))
      .filter(([, v]) => !hasHebrew(v))
      .map(([k, v]) => `${k} = ${v}`);
    expect(bad).toEqual([]);
  });

  it('has no empty values', () => {
    const empty = Object.entries(HE).filter(([, v]) => typeof v === 'string' && !v.trim()).map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it('has no leftover machine/markdown junk', () => {
    const bad = Object.entries(HE)
      .filter(([, v]) => typeof v === 'string' && /TODO|FIXME|\?\?\?|undefined|\[object|translation/i.test(v))
      .map(([k, v]) => `${k} = ${v}`);
    expect(bad).toEqual([]);
  });
});

describe('Hebrew style (src/locales/HEBREW.md)', () => {
  for (const rule of STYLE_RULES) {
    it(`no ${rule.name}`, () => {
      const bad = Object.entries(HE)
        .filter(([, v]) => typeof v === 'string' && rule.re.test(v))
        .map(([k, v]) => `${k} = ${v}`);
      expect(bad).toEqual([]);
    });
  }

  it('no plain English words left inside a Hebrew sentence (except names and units)', () => {
    const OK = LATIN_WORDS_OK;
    const bad = Object.entries(HE)
      .filter(([k, v]) => typeof v === 'string' && !LATIN_OK.has(k) && !QUOTES_ENGLISH_UI.has(k) && hasHebrew(v))
      .filter(([, v]) => (v.replace(/\{\{[^}]*\}\}|<\/?\w+>|https?:\S+|\S+@\S+/g, '').match(/[A-Za-z]{2,}/g) || []).some((w) => !OK.test(w)))
      .map(([k, v]) => `${k} = ${v}`);
    expect(bad).toEqual([]);
  });
});
