// src/components/running/PlanWeek.jsx — one week of a training plan, with arrows to the weeks around it. Tapping
// a session edits it in place. While the whole plan is edited, a week is a line that opens into every field.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, X } from 'lucide-react';
import { formatDistance } from '../../utils/runFormat';
import {
  OTHER_TYPES, RUN_TYPES, TYPE_TONE, addDays, asMine, dayName, dayOf, doneKm, emptySession, fieldCls, inDayOrder, inputToKm, isException, isRun,
  kmToInput, localToday, phaseKey, phaseLabel, plannedKm, sessionDate, shortDate, weekStart, weekdayOf,
} from '../../utils/trainingPlan';
import { Button, Tag } from '../ui';
import { outlineBtn } from './RunUi';

const arrowCls = 'grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-900 hover:bg-ink-100 disabled:opacity-25';
const linkCls = 'inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand-700 hover:underline dark:text-brand-300';

function Amount({ session, unit }) {
  const { t } = useTranslation();
  if (session.km) return <span dir="ltr">{formatDistance(session.km * 1000, unit, { digits: 1 })}</span>;
  return session.min ? <span>{t('running.plan.minutes', { n: session.min })}</span> : null;
}

// Fields for one session with their own Save, so a small change doesn't need the whole plan in edit mode.
function SessionEditor({ plan, index, session, unit, locale, busy, onSave, onRemove, onClose, children }) {
  const { t } = useTranslation();
  const [d, setD] = useState(session);
  const change = (patch) => setD(v => ({ ...v, ...patch }));
  return (
    <form className="pb-4" onSubmit={e => { e.preventDefault(); onSave(d); }}>
      <SessionFields plan={plan} index={index} session={d} unit={unit} locale={locale} onChange={change} flat
        onDay={day => change({ day: d.slot !== null && day === plan.days[d.slot] ? null : day })} />
      <div className="flex flex-wrap items-center gap-2 pt-3">
        <Button type="submit" size="sm" className="min-h-11" disabled={busy}>{t('common.save')}</Button>
        <button type="button" onClick={onClose} className={`${outlineBtn} min-h-11`}>{t('common.cancel')}</button>
        {onRemove && <button type="button" onClick={onRemove} disabled={busy} className={`${linkCls} !text-ink-600 ms-auto`}>{t('running.plan.remove')}</button>}
      </div>
      {children}
    </form>
  );
}

// My own version of a shared session. The plan and everyone else's stay as they are.
function MineEditor({ session: s, unit, busy, onMine, onClose, children }) {
  const { t } = useTranslation();
  const m = asMine(s);
  const byKm = isRun(s.type) && (!!m.km || !m.min) && !(s.min && !s.km && !m.km);
  const [amount, setAmount] = useState(byKm ? kmToInput(m.km ?? s.km, unit) : m.min || s.min || '');
  const save = (e) => {
    e.preventDefault();
    const km = byKm ? inputToKm(amount, unit) : null, min = byKm ? null : Math.min(1440, Math.round(Number(amount) || 0)) || null;
    if (!km && !min) return;
    onMine(s, km === s.km && min === s.min ? null : { km, min });
  };
  return (
    <form className="pb-4" onSubmit={save}>
      {s.note && <p dir="auto" className="pb-2 text-sm text-ink-700">{s.note}</p>}
      <p className="pb-2 text-sm text-ink-600">{t('running.together.mineHint')}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="w-28 text-xs font-semibold text-ink-600">{byKm ? `${t('running.distance')} (${unit})` : `${t('running.time')} (${t('running.plan.min')})`}
          <input type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} className={`${fieldCls} mt-1 font-normal tabular-nums`} />
        </label>
        <Button type="submit" size="sm" className="min-h-11" disabled={busy}>{t('common.save')}</Button>
        <button type="button" onClick={onClose} className={`${outlineBtn} min-h-11`}>{t('common.cancel')}</button>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 pt-1">
        {!m.skipped && <button type="button" disabled={busy} onClick={() => onMine(s, { skip: true })} className={`${linkCls} !text-ink-600`}>{t('running.together.skip')}</button>}
        {s.mine && <button type="button" disabled={busy} onClick={() => onMine(s, null)} className={`${linkCls} !text-ink-600`}>{t('running.together.asPlanned')}</button>}
      </div>
      {children}
    </form>
  );
}

// How the others are doing with this session: a tick, their own amount, or skipping.
function Others({ session: s, people, unit }) {
  const { t } = useTranslation();
  const news = (s.others || []).filter(o => o.done || o.mine).map(o => ({ ...o, name: people.find(p => p.id === o.id)?.name }));
  if (!news.length) return null;
  return (
    <ul className="-mt-1.5 flex flex-wrap gap-x-4 pb-2.5 ps-[2.875rem] text-xs text-ink-600">
      {news.map(o => (
        <li key={o.id} className="inline-flex items-center gap-1">
          {o.done && <Check className="h-3.5 w-3.5 text-ink-900" strokeWidth={3} aria-label={t('running.plan.done')} />}
          <bdi>{o.name}</bdi>
          {o.mine && (o.mine.skip ? <span>({t('running.together.skipped')})</span> : <Amount session={o.mine} unit={unit} />)}
        </li>
      ))}
    </ul>
  );
}

function SessionRow({ plan, index, session: s, unit, locale, open, onOpen, onTick, onUnlink, onSave, onRemove, onMine, busy }) {
  const { t } = useTranslation();
  const [justMe, setJustMe] = useState(false);
  const owned = plan.owned !== false, shared = !owned || plan.people?.some(p => p.status === 'accepted');
  const m = asMine(s);
  const date = sessionDate(plan, index, s), today = date === localToday(), past = date < localToday();
  const status = s.result ? 'done' : m.skipped ? 'skipped' : past ? 'missed' : 'planned';
  const run = s.result?.run;
  const type = t(`running.plan.types.${s.type}`);
  const canSuggest = !s.result && !past && isRun(s.type) && m.km >= 1 && m.km <= 50;
  const Editor = !owned || (shared && justMe) ? MineEditor : SessionEditor;
  const close = () => { setJustMe(false); onOpen(); };
  return (
    <li aria-current={today ? 'date' : undefined} className={`-mx-4 border-t border-ink-100 px-4 sm:-mx-5 sm:px-5 ${today ? 'bg-ink-50' : ''}`}>
      <div className="flex items-center">
        <button type="button" onClick={() => (run ? onUnlink(s) : onTick(s, !s.result))} disabled={busy} aria-pressed={!!s.result}
          aria-label={`${type}, ${t(status === 'skipped' ? 'running.together.skipped' : `running.plan.${status}`)}. ${t(run ? 'running.plan.unlink' : s.result ? 'running.plan.markNotDone' : 'running.plan.markDone')}`}
          className="group -ms-2.5 grid h-16 w-11 shrink-0 place-items-center">
          <span className={`grid h-7 w-7 place-items-center rounded-full border-2 transition-colors ${s.result ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-300 text-ink-500 group-hover:border-ink-900'}`}>
            {s.result ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : null}
          </span>
        </button>
        <button type="button" onClick={close} aria-expanded={open} className="group flex min-h-16 min-w-0 flex-1 items-center gap-2 py-2 text-start sm:gap-3">
          <span className="w-12 shrink-0 leading-tight">
            <span className={`block text-sm font-bold ${today ? 'text-brand-700 dark:text-brand-300' : 'text-ink-900'}`}>{today ? t('running.plan.today') : dayName(dayOf(plan, s), locale)}</span>{' '}
            <span className="block text-xs text-ink-500">{shortDate(date, locale)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <Tag tone={TYPE_TONE[s.type] || 'cream'} className="shrink-0">{type}</Tag>
              <span className={`shrink-0 tabular-nums ${m.skipped ? 'text-sm text-ink-600' : 'font-bold text-ink-900'}`}>
                {m.skipped ? t('running.together.skipped')
                  : run && m.km ? <span dir="ltr">{formatDistance(run.distance_m, unit, { digits: 1, withUnit: false })} / {formatDistance(m.km * 1000, unit, { digits: 1 })}</span>
                    : <Amount session={m} unit={unit} />}
              </span>
            </span>
            {s.note && !open && <span dir="auto" className="mt-1 line-clamp-2 text-sm text-ink-600">{s.note}</span>}
          </span>
          <span className="sr-only">{t('running.plan.edit')}</span>
          <Pencil className="h-4 w-4 shrink-0 text-ink-500 group-hover:text-ink-900" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <Others session={s} people={plan.people || []} unit={unit} />
      {open && (
        <Editor plan={plan} index={index} session={s} unit={unit} locale={locale} busy={busy} onSave={onSave} onMine={onMine} onRemove={() => onRemove(s)} onClose={close}>
          {owned && shared && !justMe && <button type="button" onClick={() => setJustMe(true)} className={linkCls}>{t('running.together.onlyMine')}</button>}
          {(run || canSuggest) && (
            <div className="flex flex-wrap items-center gap-x-5 pt-2 text-sm">
              {run && <Link to={`/running/runs/${run.id}`} className={linkCls}>{t('running.plan.matched', { distance: formatDistance(run.distance_m, unit, { digits: 1 }) })}</Link>}
              {run && <button type="button" onClick={() => onUnlink(s)} disabled={busy} className={`${linkCls} !text-ink-600`}>{t('running.plan.unlink')}</button>}
              {canSuggest && <Link to={`/running/routes/new?suggest=1&km=${m.km}`} className={linkCls}>{t('running.plan.suggest')}</Link>}
            </div>
          )}
        </Editor>
      )}
    </li>
  );
}

function SessionFields({ plan, index, session: s, unit, locale, onChange, onDay, onRemove, flat = false }) {
  const { t } = useTranslation();
  const id = (k) => `${k}-${s.id}`;
  const measure = !isRun(s.type) ? 'min' : s.measure || (s.min && !s.km ? 'min' : 'km');
  const setAmount = (v) => onChange(measure === 'km'
    ? { km: inputToKm(v, unit), min: null }
    : { km: null, min: Math.min(1440, Math.max(0, Math.round(Number(v) || 0))) || null });
  const label = 'mb-1 block text-xs font-semibold text-ink-600';
  const activity = (
    <>
      <label htmlFor={id('type')} className={label}>{t('running.plan.activity')}</label>
      <select id={id('type')} value={s.type} className={fieldCls}
        onChange={e => { const type = e.target.value; onChange(isRun(type) === isRun(s.type) ? { type } : { type, km: null, min: null, measure: undefined }); }}>
        <optgroup label={t('running.plan.running')}>{RUN_TYPES.map(k => <option key={k} value={k}>{t(`running.plan.types.${k}`)}</option>)}</optgroup>
        <optgroup label={t('running.plan.otherSports')}>{OTHER_TYPES.map(k => <option key={k} value={k}>{t(`running.plan.types.${k}`)}</option>)}</optgroup>
      </select>
    </>
  );
  const amount = (
    <>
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
    </>
  );
  if (flat) {
    return (
      <div className="space-y-3">
        <DayPicker plan={plan} index={index} value={dayOf(plan, s)} locale={locale} onPick={onDay} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>{activity}</div>
          <div className="flex items-end gap-2">{amount}</div>
        </div>
        <div>
          <label htmlFor={id('note')} className={label}>{t('running.plan.note')}</label>
          <textarea id={id('note')} dir="auto" rows={2} maxLength={300} value={s.note} onChange={e => onChange({ note: e.target.value })} className={`${fieldCls} block py-2`} />
        </div>
      </div>
    );
  }
  return (
    <li className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_2.75rem] items-end gap-2 border-t border-ink-100 py-3 sm:flex">
      <div className="sm:w-36 sm:shrink-0">{activity}</div>
      <div className="sm:w-24 sm:shrink-0">
        <label htmlFor={id('day')} className={label}>{t('running.plan.day')}</label>
        <select id={id('day')} value={dayOf(plan, s)} className={fieldCls} onChange={e => onDay(Number(e.target.value))}>
          {[0, 1, 2, 3, 4, 5, 6].map(d => <option key={d} value={d}>{dayName(d, locale)}</option>)}
        </select>
      </div>
      <button type="button" onClick={onRemove} aria-label={t('running.plan.removeSession')}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full sm:order-last text-ink-500 hover:bg-ink-50 hover:text-ink-900"><X className="h-4 w-4" aria-hidden="true" /></button>
      <div className="col-span-full flex items-end gap-2 sm:min-w-0 sm:flex-1">
        {amount}
        <div className="min-w-0 flex-1">
          <label htmlFor={id('note')} className={label}>{t('running.plan.note')}</label>
          <input id={id('note')} dir="auto" maxLength={300} value={s.note} onChange={e => onChange({ note: e.target.value })} className={fieldCls} />
        </div>
      </div>
    </li>
  );
}

// The week's seven days with their dates: moving a session is one tap.
function DayPicker({ plan, index, value, locale, onPick }) {
  const { t } = useTranslation();
  const start = weekStart(plan, index);
  return (
    <div role="group" aria-label={t('running.plan.day')} className="grid grid-cols-7 gap-1">
      {[0, 1, 2, 3, 4, 5, 6].map(n => {
        const date = addDays(start, n), d = weekdayOf(date), on = d === value;
        return (
          <button key={d} type="button" aria-pressed={on} aria-label={`${dayName(d, locale, 'long')} ${shortDate(date, locale)}`} onClick={() => onPick(d)}
            className={`flex h-12 min-w-0 flex-col items-center justify-center rounded-lg border-2 text-xs leading-tight ${on ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-200 text-ink-700 hover:border-ink-900'}`}>
            <span>{dayName(d, locale, locale === 'he-IL' ? 'narrow' : 'short')}</span>
            <b className="text-sm tabular-nums">{Number(date.slice(8))}</b>
          </button>
        );
      })}
    </div>
  );
}

export default function PlanWeek({ plan, index, isNow, past, unit, locale, open, onToggle, onGo, openSession, onOpenSession, onTick, onUnlink, onSave, onRemove, onMine, busy, edit }) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(null);       // a new session until it's saved
  const week = plan.weeks[index];
  const planned = plannedKm(week), done = doneKm(week), start = weekStart(plan, index);
  const exceptions = week.sessions.some(s => isException(plan, s));
  const km = (v, withUnit = true) => formatDistance(v * 1000, unit, { digits: 1, withUnit });
  return (
    <section id={`week-${index}`} className={`scroll-mt-28 overflow-hidden rounded-2xl bg-surface ${isNow || !edit ? 'pop-card' : 'border-2 border-ink-100'}`}>
      {edit ? (
        <h3>
          <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start sm:px-5">
            <span className="min-w-0 flex-1">
              {/* bdi: in Hebrew the week's number and the date's number would otherwise run together */}
              <bdi className={`font-bold text-ink-900 ${isNow ? 'text-xl' : ''}`}>{isNow ? t('running.thisWeek') : t('running.plan.week', { n: index + 1 })}</bdi>
              <bdi className="ms-2 text-sm font-normal text-ink-500">{shortDate(weekStart(plan, index), locale)}</bdi>
            </span>
            <span className="shrink-0 font-bold tabular-nums text-ink-900">
              {planned ? <span dir="ltr">{(isNow || past) && done ? `${km(done, false)} / ${km(planned)}` : km(planned)}</span> : t('running.plan.nSessions', { count: week.sessions.length })}
            </span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-ink-500 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </h3>
      ) : (
        <header className="px-4 pb-4 pt-3 sm:px-5">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onGo(index - 1)} disabled={index === 0} aria-label={t('running.plan.previousWeek')} className={arrowCls}>
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <h3 className="text-xl font-bold text-ink-900">{isNow ? t('running.thisWeek') : t('running.plan.week', { n: index + 1 })}</h3>
              <p className="text-sm text-ink-600">
                <bdi>{shortDate(start, locale)} – {shortDate(addDays(start, 6), locale)}</bdi>{week.phase && <> · <bdi>{phaseLabel(t, week.phase)}</bdi></>}
              </p>
            </div>
            <button type="button" onClick={() => onGo(index + 1)} disabled={index === plan.weeks.length - 1} aria-label={t('running.plan.nextWeek')} className={arrowCls}>
              <ChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
          {planned > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ink-900 bg-surface" role="progressbar" aria-label={t('running.distance')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((done / planned) * 100))}>
                <div className="h-full bg-brand-500" style={{ width: `${Math.min(100, (done / planned) * 100)}%` }} />
              </div>
              <span dir="ltr" className="shrink-0 font-bold tabular-nums text-ink-900">{isNow || past || done ? `${km(done, false)} / ${km(planned)}` : km(planned)}</span>
            </div>
          )}
          {week.note && <p dir="auto" className="mt-3 text-sm text-ink-700">{week.note}</p>}
        </header>
      )}
      {!edit && (
        <div className="px-4 pb-2 sm:px-5">
          {week.sessions.length === 0 && !adding && <p className="border-t border-ink-100 py-4 text-sm text-ink-500">{t('running.plan.restWeek')}</p>}
          <ul>
            {inDayOrder(plan, week).map(s => (
              <SessionRow key={s.id} plan={plan} index={index} session={s} unit={unit} locale={locale} busy={busy}
                open={openSession === s.id} onOpen={() => onOpenSession(s.id)} onTick={onTick} onUnlink={onUnlink}
                onSave={d => onSave(index, d)} onRemove={x => onRemove(index, x)} onMine={onMine} />
            ))}
          </ul>
          <div className="-mx-4 border-t border-ink-100 px-4 sm:-mx-5 sm:px-5">
            {adding ? (
              <div className="pt-3">
                <SessionEditor plan={plan} index={index} session={adding} unit={unit} locale={locale} busy={busy} onClose={() => setAdding(null)}
                  onSave={async (d) => { if (await onSave(index, d)) setAdding(null); }} />
              </div>
            ) : plan.owned !== false && week.sessions.length < 21 && (
              <button type="button" className={linkCls} onClick={() => setAdding(emptySession({ day: isNow ? weekdayOf(localToday()) : weekdayOf(plan.start_date) }))}>
                <Plus className="h-4 w-4" aria-hidden="true" /> {t('running.plan.addSession')}
              </button>
            )}
          </div>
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
