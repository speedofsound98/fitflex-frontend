// Studio settings editors for studio profile 2.0: weekly hours, session lengths, treatment
// styles, languages, accessibility and the contact buttons. English-only, like the settings page.
import React, { useState } from 'react';
import { Plus, X, Star } from 'lucide-react';
import Toggle from './Toggle';
import { inputClass } from './AuthShell';
import { outlineBtnSm, linkCls } from './WorkTools';
import { SERVICE_LABELS } from '../utils/studioPage';
import { DAYS, TEXT, LANGUAGES, LANGUAGE_CODES, SESSION_PRESETS, normalisePhone } from '../utils/studioProfile';

const small = `${inputClass} !bg-surface !py-2`;
// Chips like the studios list's: chosen = ink, others outlined.
const chip = (on) => `inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-colors
  ${on ? 'bg-ink-900 border-ink-900 text-cream' : 'bg-surface border-ink-200 text-ink-700 hover:border-ink-900'}`;
const fieldLabel = 'text-xs font-semibold text-ink-600';
const removeBtn = 'p-1.5 rounded-full text-ink-500 hover:text-red-700 dark:hover:text-red-300 hover:bg-surface';

export function Panel({ title, hint, children }) {
  return (
    <div className="p-4 bg-paper rounded-xl">
      <p className="text-sm font-bold text-ink-900 mb-1">{title}</p>
      {hint && <p className="text-xs text-ink-500 mb-3">{hint}</p>}
      {children}
    </div>
  );
}

// value: { sun: [["09:00","18:00"]], … } (all seven days; [] = closed)
export function OpeningHoursEditor({ value, onChange }) {
  const set = (day, ranges) => onChange({ ...value, [day]: ranges });
  const copySunday = () => onChange({ ...value, ...Object.fromEntries(['mon', 'tue', 'wed', 'thu'].map(d => [d, value.sun.map(r => [...r])])) });
  return (
    <div className="space-y-2" role="group" aria-label="Hours">
      {DAYS.map((day, i) => {
        const name = TEXT.en.days[i];
        const ranges = value[day] || [];
        return (
          <div key={day} className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-sm font-semibold text-ink-800">{name}</span>
            {ranges.length === 0 && <span className="text-sm text-ink-500 w-20">Closed</span>}
            {ranges.map((r, j) => (
              <span key={j} className="inline-flex items-center gap-1">
                <input type="time" aria-label={`${name} opens${j ? ' (second range)' : ''}`} className={`${small} !w-28`} value={r[0]}
                  onChange={e => set(day, ranges.map((x, k) => (k === j ? [e.target.value, x[1]] : x)))} />
                <span className="text-ink-500" aria-hidden="true">–</span>
                <input type="time" aria-label={`${name} closes${j ? ' (second range)' : ''}`} className={`${small} !w-28`} value={r[1]}
                  onChange={e => set(day, ranges.map((x, k) => (k === j ? [x[0], e.target.value] : x)))} />
                <button type="button" aria-label={`Remove ${name} hours${j ? ' (second range)' : ''}`}
                  onClick={() => set(day, ranges.filter((_, k) => k !== j))}
                  className={removeBtn}><X className="w-4 h-4" aria-hidden="true" /></button>
              </span>
            ))}
            {ranges.length < 2 && (
              <button type="button" onClick={() => set(day, [...ranges, ranges.length ? ['16:00', '20:00'] : ['09:00', '18:00']])}
                className={`inline-flex items-center gap-1 text-xs ${linkCls}`}
                aria-label={ranges.length ? `Add a second range on ${name}` : `Open on ${name}`}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /> {ranges.length ? 'Add a break' : 'Add hours'}
              </button>
            )}
            {day === 'sun' && ranges.length > 0 && (
              <button type="button" onClick={copySunday} className="text-xs font-semibold text-ink-700 underline hover:text-ink-900">
                Copy to Monday–Thursday
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// value: [60, 45] — the first is the default length of a new appointment slot.
export function SessionLengthsEditor({ value, onChange }) {
  const [custom, setCustom] = useState('');
  const toggle = (m) => onChange(value.includes(m) ? value.filter(x => x !== m) : [...value, m]);
  const n = Number(custom);
  const customOk = Number.isInteger(n) && n >= 15 && n <= 240 && !value.includes(n) && value.length < 6;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Session lengths">
        {[...new Set([...SESSION_PRESETS, ...value])].sort((a, b) => a - b).map(m => (
          <button key={m} type="button" aria-pressed={value.includes(m)} onClick={() => toggle(m)}
            disabled={!value.includes(m) && value.length >= 6} className={`${chip(value.includes(m))} disabled:opacity-40`}>
            {m} min {value[0] === m && <Star className="w-3 h-3" aria-label="default" />}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input type="number" min="15" max="240" inputMode="numeric" aria-label="Custom session length in minutes"
          placeholder="Other (min)" className={`${small} !w-36`} value={custom} onChange={e => setCustom(e.target.value)} />
        <button type="button" disabled={!customOk} onClick={() => { onChange([...value, n]); setCustom(''); }}
          className={outlineBtnSm}>
          Add
        </button>
      </div>
      {value.length > 1 && (
        <p className="text-xs text-ink-600">
          New appointment slots default to <strong>{value[0]} min</strong>.{' '}
          {value.slice(1).map(m => (
            <button key={m} type="button" onClick={() => onChange([m, ...value.filter(x => x !== m)])}
              className="font-semibold underline hover:text-ink-900 me-2">Make {m} min the default</button>
          ))}
        </p>
      )}
    </div>
  );
}

// value: { shiatsu: { en, he } } for the services the studio offers.
export function ServiceDetailsEditor({ services, value, onChange }) {
  if (!services.length) return <p className="text-xs text-ink-500">Choose what you offer above first.</p>;
  const set = (svc, lang, text) => onChange({ ...value, [svc]: { ...(value[svc] || {}), [lang]: text } });
  return (
    <div className="space-y-3">
      {services.map(svc => (
        <div key={svc} className="grid sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className={fieldLabel}>{SERVICE_LABELS.en[svc]}: style (English)</span>
            <input type="text" maxLength={120} className={small} placeholder={svc === 'shiatsu' ? 'e.g. Zen shiatsu, Namikoshi' : ''}
              value={value[svc]?.en || ''} onChange={e => set(svc, 'en', e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={fieldLabel}>{SERVICE_LABELS.en[svc]}: style (Hebrew)</span>
            <input type="text" dir="rtl" lang="he" maxLength={120} className={small}
              value={value[svc]?.he || ''} onChange={e => set(svc, 'he', e.target.value)} />
          </label>
        </div>
      ))}
    </div>
  );
}

// value: [{ code: 'he', level: 'fluent' }]
export function LanguagesEditor({ value, onChange }) {
  const [code, setCode] = useState('');
  const free = LANGUAGE_CODES.filter(c => !value.some(x => x.code === c));
  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="space-y-1.5" aria-label="Languages you speak">
          {value.map(l => (
            <li key={l.code} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-24 font-semibold text-ink-800">{LANGUAGES.en[l.code]}</span>
              <select aria-label={`${LANGUAGES.en[l.code]} level`} className={`${small} !w-44`} value={l.level}
                onChange={e => onChange(value.map(x => (x.code === l.code ? { ...x, level: e.target.value } : x)))}>
                <option value="fluent">Fluent</option>
                <option value="conversational">Conversational</option>
              </select>
              <button type="button" aria-label={`Remove ${LANGUAGES.en[l.code]}`} className={removeBtn}
                onClick={() => onChange(value.filter(x => x.code !== l.code))}><X className="w-4 h-4" aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2">
        <select aria-label="Add a language" className={`${small} !w-48`} value={code} onChange={e => setCode(e.target.value)}>
          <option value="">Add a language…</option>
          {free.map(c => <option key={c} value={c}>{LANGUAGES.en[c]}</option>)}
        </select>
        <button type="button" disabled={!code} onClick={() => { onChange([...value, { code, level: 'fluent' }]); setCode(''); }}
          className={outlineBtnSm}>
          Add
        </button>
      </div>
    </div>
  );
}

function Pair({ label, en, he, max, rows = 2, onChange }) {
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>{label} (English)</span>
        <textarea rows={rows} maxLength={max} className={small} value={en.value} onChange={e => onChange(en.key, e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>{label} (Hebrew)</span>
        <textarea rows={rows} dir="rtl" lang="he" maxLength={max} className={small} value={he.value} onChange={e => onChange(he.key, e.target.value)} />
      </label>
    </div>
  );
}

// Fields: step_free, floor, parking(_he), access_notes(_he), bring(_he).
export function AccessEditor({ form, set }) {
  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Step-free access</span>
          <select className={small} value={form.step_free === null ? '' : String(form.step_free)}
            onChange={e => set('step_free', e.target.value === '' ? null : e.target.value === 'true')}>
            <option value="">Not set</option>
            <option value="true">Yes, step-free</option>
            <option value="false">No, there are steps</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Floor</span>
          <input type="text" maxLength={60} className={small} placeholder='e.g. "ground" or "1 (elevator)"'
            value={form.floor} onChange={e => set('floor', e.target.value)} />
        </label>
      </div>
      <label className="flex flex-col gap-1 sm:w-1/2 sm:ms-auto sm:ps-1">
        <span className={fieldLabel}>Floor (Hebrew)</span>
        <input type="text" dir="rtl" lang="he" maxLength={60} className={small} placeholder="למשל: קומת קרקע"
          value={form.floor_he} onChange={e => set('floor_he', e.target.value)} />
      </label>
      <Pair label="Parking" max={160} rows={1} en={{ key: 'parking', value: form.parking }} he={{ key: 'parking_he', value: form.parking_he }} onChange={set} />
      <Pair label="Access notes" max={300} en={{ key: 'access_notes', value: form.access_notes }} he={{ key: 'access_notes_he', value: form.access_notes_he }} onChange={set} />
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Exact map location (so directions go to your door)</span>
        <input type="text" dir="ltr" className={small} placeholder="31.7607, 35.2197 — or paste a Google Maps link to your building"
          value={form.geo || ''} onChange={e => set('geo', e.target.value)} />
        <span className="text-xs text-ink-500">In Google Maps, right-click your building and click the numbers to copy them.</span>
      </label>
    </div>
  );
}

export function ProgramsEditor({ form, set }) {
  return <Pair label="Programs your sessions are also available through" max={200} rows={1} en={{ key: 'programs', value: form.programs }} he={{ key: 'programs_he', value: form.programs_he }} onChange={set} />;
}

export function BringEditor({ form, set }) {
  return <Pair label="What to bring and wear" max={300} rows={3} en={{ key: 'bring', value: form.bring }} he={{ key: 'bring_he', value: form.bring_he }} onChange={set} />;
}

// value: { whatsapp, show_whatsapp, show_phone, email, show_email }; phone is the studio's phone field.
export function ContactEditor({ value, phone, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const wa = value.whatsapp ? normalisePhone(value.whatsapp) : '';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 flex-1 min-w-[12rem]">
          <span className={fieldLabel}>WhatsApp number</span>
          <input type="tel" dir="ltr" className={small} placeholder="050-123-4567 or +33 6 12 34 56 78"
            value={value.whatsapp} onChange={e => set('whatsapp', e.target.value)} />
        </label>
        <span className="flex items-center gap-2 pb-2 text-sm text-ink-700">
          <Toggle label="Show WhatsApp button" checked={value.show_whatsapp} onChange={() => set('show_whatsapp', !value.show_whatsapp)} /> Show
        </span>
      </div>
      {value.whatsapp && (wa
        ? <p className="text-xs text-ink-500">Saved as <span dir="ltr">{wa}</span></p>
        : <p className="text-xs font-semibold text-red-700 dark:text-red-300">Not a phone number we can link to. Use +country code, or an Israeli 05X number.</p>)}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-ink-700">
          Call button for your phone {phone ? <span dir="ltr" className="text-ink-500">({phone})</span> : <span className="text-ink-500">(add a phone number above)</span>}
        </span>
        <Toggle label="Show call button" checked={value.show_phone} disabled={!phone && !value.show_phone}
          onChange={() => set('show_phone', !value.show_phone)} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 flex-1 min-w-[12rem]">
          <span className={fieldLabel}>Email for clients</span>
          <input type="email" dir="ltr" className={small} placeholder="hello@yourstudio.com"
            value={value.email} onChange={e => set('email', e.target.value)} />
        </label>
        <span className="flex items-center gap-2 pb-2 text-sm text-ink-700">
          <Toggle label="Show email button" checked={value.show_email} onChange={() => set('show_email', !value.show_email)} /> Show
        </span>
      </div>
    </div>
  );
}
