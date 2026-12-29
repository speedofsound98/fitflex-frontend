// src/components/running/PlanDialogs.jsx — "New plan" and the check before an imported spreadsheet is saved.
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addDays, dayName, emptyWeek, fieldCls, localToday, shortDate, snapStart } from '../../utils/trainingPlan';
import { Button } from '../ui';
import { outlineBtn } from './RunUi';

const labelCls = 'block text-sm font-semibold text-ink-700';

function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="plan-dialog-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto max-h-[90vh] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border-2 border-ink-900 bg-surface p-5 text-ink-800 backdrop:bg-black/60 sm:p-6">
      <h2 id="plan-dialog-title" className="mb-4 text-xl font-bold text-ink-900">{title}</h2>
      {children}
    </dialog>
  );
}

function Buttons({ label, busy, onClose, disabled }) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end gap-3 pt-2">
      <button type="button" onClick={onClose} className={outlineBtn}>{t('common.cancel')}</button>
      <Button type="submit" size="sm" disabled={busy || disabled}>{busy ? t('running.saving') : label}</Button>
    </div>
  );
}

function StartDate({ value, onChange, locale }) {
  const { t } = useTranslation();
  const start = value && snapStart(value);
  return (
    <label className={labelCls}>{t('running.plan.firstDay')}
      <input type="date" required min="2000-01-01" max="2099-12-31" value={value} onChange={e => onChange(e.target.value)} className={`${fieldCls} mt-1 font-normal`} />
      {start && start !== value && <span className="mt-1 block font-normal text-ink-600">{t('running.plan.snapped', { date: shortDate(start, locale) })}</span>}
    </label>
  );
}

export function NewPlanDialog({ locale, onCreate, onImport, onClose }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [weeks, setWeeks] = useState('8');
  const [start, setStart] = useState(() => snapStart(addDays(localToday(), 7)));
  const [days, setDays] = useState([0, 2, 5]);
  const submit = (e) => {
    e.preventDefault();
    const n = Math.min(60, Math.max(1, Math.round(Number(weeks)) || 1));
    onCreate({ id: null, name: name.trim(), start_date: snapStart(start), days, weeks: Array.from({ length: n }, () => emptyWeek(days)) });
  };
  return (
    <Dialog title={t('running.plan.new')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className={labelCls}>{t('running.plan.name')}
          <input dir="auto" required pattern=".*\S.*" maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder={t('running.plan.namePlaceholder')} className={`${fieldCls} mt-1 font-normal`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelCls}>{t('running.plan.howManyWeeks')}
            <input type="number" min="1" max="60" required value={weeks} onChange={e => setWeeks(e.target.value)} className={`${fieldCls} mt-1 font-normal`} />
          </label>
          <StartDate value={start} onChange={setStart} locale={locale} />
        </div>
        <fieldset>
          <legend className={labelCls}>{t('running.plan.usualDays')}</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4, 5, 6].map(d => (
              <button key={d} type="button" aria-pressed={days.includes(d)}
                onClick={() => setDays(v => (v.includes(d) ? v.filter(x => x !== d) : [...v, d].sort((a, b) => a - b)))}
                className={`min-h-11 rounded-full border-2 px-3.5 text-sm font-bold ${days.includes(d) ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-200 text-ink-700 hover:border-ink-900'}`}>
                {dayName(d, locale)}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" onClick={onImport} className="min-h-11 text-sm font-bold text-brand-700 hover:underline dark:text-brand-300">{t('running.plan.fromExcel')}</button>
        <Buttons label={t('running.plan.create')} onClose={onClose} disabled={!days.length} />
      </form>
    </Dialog>
  );
}

// drafts: what the server read, one per sheet. onSave(plan, replace)
export function ImportDialog({ drafts, current, locale, onSave, onClose }) {
  const { t } = useTranslation();
  const [i, setI] = useState(0);
  const [edits, setEdits] = useState({});        // per sheet, so switching sheets keeps what was typed
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const d = { ...drafts[i], ...edits[i] };
  const set = (patch) => setEdits(v => ({ ...v, [i]: { ...v[i], ...patch } }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await onSave({ name: d.name.trim(), start_date: snapStart(d.start_date), days: d.days, weeks: d.weeks }, replace);
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Dialog title={t('running.plan.checkTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {drafts.length > 1 && (
          <label className={labelCls}>{t('running.plan.sheet')}
            <select value={i} onChange={e => setI(Number(e.target.value))} className={`${fieldCls} mt-1 font-normal`}>
              {drafts.map((x, k) => <option key={k} value={k}>{x.sheet}</option>)}
            </select>
          </label>
        )}
        <p className="text-2xl font-bold text-ink-900">
          {t('running.plan.nWeeks', { count: d.stats.weeks })}, {t('running.plan.nSessions', { count: d.stats.sessions })}
        </p>
        {d.stats.no_amount > 0 && <p className="text-sm text-ink-700">{t('running.plan.noDistance', { count: d.stats.no_amount })}</p>}
        <label className={labelCls}>{t('running.plan.name')}
          <input dir="auto" required pattern=".*\S.*" maxLength={80} value={d.name} onChange={e => set({ name: e.target.value })} className={`${fieldCls} mt-1 font-normal`} />
        </label>
        <StartDate value={d.start_date} onChange={v => set({ start_date: v })} locale={locale} />
        <fieldset>
          <legend className={labelCls}>{t('running.plan.usualDays')}</legend>
          {d.guessed_days && <p className="text-sm text-ink-600">{t('running.plan.guessedDays')}</p>}
          <UsualDays days={d.days} locale={locale} onChange={days => set({ days })} />
        </fieldset>
        {current && (
          <fieldset className="space-y-1">
            <legend className="sr-only">{t('running.plan.where')}</legend>
            {[[false, t('running.plan.addAsNew')], [true, t('running.plan.replace', { name: current.name })]].map(([v, text]) => (
              <label key={String(v)} className="flex min-h-9 items-center gap-2.5 text-sm font-semibold text-ink-800">
                <input type="radio" name="where" checked={replace === v} onChange={() => setReplace(v)} className="h-5 w-5 shrink-0 accent-brand-700" /> <bdi>{text}</bdi>
              </label>
            ))}
          </fieldset>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>}
        <Buttons label={t('running.plan.import')} busy={busy} onClose={onClose} />
      </form>
    </Dialog>
  );
}

export function UsualDays({ days, onChange, locale }) {
  const { t } = useTranslation();
  return (
    <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
      {days.map((d, slot) => (
        <label key={slot} className="text-xs font-semibold text-ink-600">{t('running.plan.slot', { n: slot + 1 })}
          <select value={d} onChange={e => onChange(days.map((x, k) => (k === slot ? Number(e.target.value) : x)))} className={`${fieldCls} mt-1 font-normal`}>
            {[0, 1, 2, 3, 4, 5, 6].map(k => <option key={k} value={k}>{dayName(k, locale, 'long')}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
