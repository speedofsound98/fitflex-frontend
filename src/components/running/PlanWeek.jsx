// src/components/running/PlanWeek.jsx — one week of a training plan: a single line, opened into its
// sessions (each opens for details), or into fields while editing.
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Minus, Plus, X } from 'lucide-react';
import { formatDistance } from '../../utils/runFormat';
import {
  OTHER_TYPES, RUN_TYPES, TYPE_TONE, dayName, dayOf, doneKm, fieldCls, inDayOrder, inputToKm, isException, isRun,
  kmToInput, localToday, phaseKey, phaseLabel, plannedKm, sessionDate, shortDate, weekStart,
} from '../../utils/trainingPlan';
import { Tag } from '../ui';
import { outlineBtn } from './RunUi';

const linkCls = 'inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand-700 hover:underline dark:text-brand-300';

function Amount({ session, unit }) {
  const { t } = useTranslation();
  if (session.km) return <span dir="ltr">{formatDistance(session.km * 1000, unit, { digits: 1 })}</span>;
  return session.min ? <span>{t('running.plan.minutes', { n: session.min })}</span> : null;
}

function SessionRow({ plan, index, session: s, unit, locale, open, onOpen, onTick, onUnlink, busy }) {
  const { t } = useTranslation();
  const date = sessionDate(plan, index, s);
  const past = date < localToday();
  const status = s.result ? 'done' : past ? 'missed' : 'planned';
  const run = s.result?.run;
  const type = t(`running.plan.types.${s.type}`);
  const toggle = () => (run ? onUnlink(s) : onTick(s, !s.result));
  return (
    <li className="border-t border-ink-100">
      <div className="flex items-center">
        <button type="button" onClick={toggle} disabled={busy} aria-pressed={!!s.result}
          aria-label={`${type}, ${t(`running.plan.${status}`)}. ${t(run ? 'running.plan.unlink' : s.result ? 'running.plan.markNotDone' : 'running.plan.markDone')}`}
          className="group -ms-2.5 grid h-14 w-11 shrink-0 place-items-center">
          <span className={`grid h-6 w-6 place-items-center rounded-full border-2 transition-colors ${s.result ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-300 text-ink-500 group-hover:border-ink-900'}`}>
            {s.result ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : past ? <Minus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : null}
          </span>
        </button>
        <button type="button" onClick={onOpen} aria-expanded={open} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-start">
          <span className={`w-11 shrink-0 text-sm font-semibold text-ink-900 ${isException(plan, s) ? 'underline decoration-dotted decoration-2 underline-offset-4' : ''}`}>
            {dayName(dayOf(plan, s), locale)}
          </span>
          <Tag tone={TYPE_TONE[s.type] || 'cream'} className="shrink-0">{type}</Tag>
          <span dir="auto" className="min-w-0 flex-1 truncate text-sm text-ink-500">{isRun(s.type) ? '' : s.note}</span>
          <span className="shrink-0 font-bold tabular-nums text-ink-900"><Amount session={s} unit={unit} /></span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-ink-500 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="space-y-2 pb-4 text-sm text-ink-700 sm:ps-8">
          {isRun(s.type) && <p>{t(`running.plan.about.${s.type}`)}</p>}
          {s.note && <p dir="auto" className="font-semibold text-ink-900 whitespace-pre-wrap break-words">{s.note}</p>}
          <p className="text-ink-500">
            {shortDate(date, locale)}
            {isException(plan, s) && ` · ${t('running.plan.usually', { day: dayName(plan.days[s.slot], locale, 'long') })}`}
          </p>
          {run && (
            <p><Link to={`/running/runs/${run.id}`} className="font-bold text-brand-700 hover:underline dark:text-brand-300">
              {t('running.plan.matched', { distance: formatDistance(run.distance_m, unit, { digits: 1 }) })}
            </Link></p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={toggle} disabled={busy} className={outlineBtn}>
              {t(run ? 'running.plan.unlink' : s.result ? 'running.plan.markNotDone' : 'running.plan.markDone')}
            </button>
            {!s.result && !past && isRun(s.type) && s.km >= 1 && s.km <= 50 && (
              <Link to={`/running/routes/new?suggest=1&km=${s.km}`} className={outlineBtn}>{t('running.plan.suggest')}</Link>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function SessionFields({ plan, session: s, unit, locale, onChange, onDay, onRemove }) {
  const { t } = useTranslation();
  const id = (k) => `${k}-${s.id}`;
  const measure = !isRun(s.type) ? 'min' : s.measure || (s.min && !s.km ? 'min' : 'km');
  const setAmount = (v) => onChange(measure === 'km'
    ? { km: inputToKm(v, unit), min: null }
    : { km: null, min: Math.min(1440, Math.max(0, Math.round(Number(v) || 0))) || null });
  const label = 'mb-1 block text-xs font-semibold text-ink-600';
  return (
    <li className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_2.75rem] items-end gap-2 border-t border-ink-100 py-3 sm:flex">
      <div className="sm:w-36 sm:shrink-0">
        <label htmlFor={id('type')} className={label}>{t('running.plan.activity')}</label>
        <select id={id('type')} value={s.type} className={fieldCls}
          onChange={e => { const type = e.target.value; onChange(isRun(type) === isRun(s.type) ? { type } : { type, km: null, min: null, measure: undefined }); }}>
          <optgroup label={t('running.plan.running')}>{RUN_TYPES.map(k => <option key={k} value={k}>{t(`running.plan.types.${k}`)}</option>)}</optgroup>
          <optgroup label={t('running.plan.otherSports')}>{OTHER_TYPES.map(k => <option key={k} value={k}>{t(`running.plan.types.${k}`)}</option>)}</optgroup>
        </select>
      </div>
      <div className="sm:w-24 sm:shrink-0">
        <label htmlFor={id('day')} className={label}>{t('running.plan.day')}</label>
        <select id={id('day')} value={dayOf(plan, s)} className={fieldCls} onChange={e => onDay(Number(e.target.value))}>
          {[0, 1, 2, 3, 4, 5, 6].map(d => <option key={d} value={d}>{dayName(d, locale)}</option>)}
        </select>
      </div>
      <button type="button" onClick={onRemove} aria-label={t('running.plan.removeSession')}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full sm:order-last text-ink-500 hover:bg-ink-50 hover:text-ink-900"><X className="h-4 w-4" aria-hidden="true" /></button>
      <div className="col-span-3 flex items-end gap-2 sm:min-w-0 sm:flex-1">
        <div className="w-20 shrink-0">
          <label htmlFor={id('amount')} className={label}>{measure === 'km' ? t('running.distance') : t('running.time')}</label>
          {/* keyed by measure and unit, so a switch starts from the stored value; typing isn't rewritten mid-number */}
          <input key={measure + unit} id={id('amount')} type="number" inputMode="decimal" min="0" step="any" className={`${fieldCls} tabular-nums`}
            defaultValue={measure === 'km' ? kmToInput(s.km, unit) : s.min || ''} onChange={e => setAmount(e.target.value)} />
        </div>
        {isRun(s.type) ? (
          <select aria-label={t('running.plan.measure')} value={measure} className={`${fieldCls} !w-20 shrink-0`}
            onChange={e => onChange({ measure: e.target.value, km: null, min: null })}>
            <option value="km">{unit}</option><option value="min">{t('running.plan.min')}</option>
          </select>
        ) : <span className="flex h-11 shrink-0 items-center text-sm text-ink-600">{t('running.plan.min')}</span>}
        <div className="min-w-0 flex-1">
          <label htmlFor={id('note')} className={label}>{t('running.plan.note')}</label>
          <input id={id('note')} dir="auto" maxLength={300} value={s.note} onChange={e => onChange({ note: e.target.value })} className={fieldCls} />
        </div>
      </div>
    </li>
  );
}

export default function PlanWeek({ plan, index, isNow, past, unit, locale, open, onToggle, openSession, onOpenSession, onTick, onUnlink, busy, edit }) {
  const { t } = useTranslation();
  const week = plan.weeks[index];
  const planned = plannedKm(week), done = doneKm(week);
  const exceptions = week.sessions.some(s => isException(plan, s));
  const km = (v, withUnit = true) => formatDistance(v * 1000, unit, { digits: 1, withUnit });
  return (
    <section id={`week-${index}`} className={`scroll-mt-28 rounded-2xl bg-surface ${isNow ? 'pop-card' : 'border-2 border-ink-100'}`}>
      <h3>
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start sm:px-5">
          <span className="min-w-0 flex-1">
            {/* bdi: in Hebrew the week's number and the date's number would otherwise run together */}
            <bdi className={`font-bold text-ink-900 ${isNow ? 'text-xl' : ''}`}>{isNow ? t('running.thisWeek') : t('running.plan.week', { n: index + 1 })}</bdi>
            <bdi className="ms-2 text-sm font-normal text-ink-500">{[shortDate(weekStart(plan, index), locale), phaseLabel(t, week.phase)].filter(Boolean).join(' · ')}</bdi>
          </span>
          <span className="shrink-0 font-bold tabular-nums text-ink-900">
            {planned ? <span dir="ltr">{(isNow || past) && done ? `${km(done, false)} / ${km(planned)}` : km(planned)}</span> : t('running.plan.nSessions', { count: week.sessions.length })}
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-ink-500 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>
      {open && !edit && (
        <div className="px-4 pb-2 sm:px-5">
          {week.note && <p dir="auto" className="pb-3 text-sm text-ink-600">{week.note}</p>}
          {exceptions && <p className="pb-3 text-sm text-ink-600">{t('running.plan.otherDays')}</p>}
          {week.sessions.length === 0 ? <p className="border-t border-ink-100 py-4 text-sm text-ink-500">{t('running.plan.restWeek')}</p> : (
            <ul>
              {inDayOrder(plan, week).map(s => (
                <SessionRow key={s.id} plan={plan} index={index} session={s} unit={unit} locale={locale} busy={busy}
                  open={openSession === s.id} onOpen={() => onOpenSession(s.id)} onTick={onTick} onUnlink={onUnlink} />
              ))}
            </ul>
          )}
        </div>
      )}
      {open && edit && (
        <div className="px-4 pb-3 sm:px-5">
          <div className="grid gap-2 pb-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <label className="text-xs font-semibold text-ink-600">{t('running.plan.phase')}
              <input dir="auto" list="plan-phases" maxLength={30} value={phaseLabel(t, week.phase)} onChange={e => edit.week(index, { phase: phaseKey(t, e.target.value) })} className={`${fieldCls} mt-1 font-normal`} />
            </label>
            <label className="text-xs font-semibold text-ink-600">{t('running.plan.weekNote')}
              <input dir="auto" maxLength={300} value={week.note} onChange={e => edit.week(index, { note: e.target.value })} className={`${fieldCls} mt-1 font-normal`} />
            </label>
          </div>
          {/* order stays put while editing: a session that jumps when its day changes is easy to lose */}
          <ul>
            {week.sessions.map(s => (
              <SessionFields key={s.id} plan={plan} session={s} unit={unit} locale={locale}
                onChange={patch => edit.session(index, s.id, patch)} onDay={d => edit.day(index, s, d)} onRemove={() => edit.removeSession(index, s)} />
            ))}
          </ul>
          <div className="flex flex-wrap gap-x-5 border-t border-ink-100 pt-1">
            <button type="button" className={linkCls} onClick={() => edit.addSession(index)}><Plus className="h-4 w-4" aria-hidden="true" /> {t('running.plan.addSession')}</button>
            {exceptions && <button type="button" className={linkCls} onClick={() => edit.usualDays(index)}>{t('running.plan.backToUsual')}</button>}
            {plan.weeks.length > 1 && <button type="button" className={`${linkCls} !text-ink-600 sm:ms-auto`} onClick={() => edit.removeWeek(index)}>{t('running.plan.removeWeek')}</button>}
          </div>
        </div>
      )}
    </section>
  );
}
