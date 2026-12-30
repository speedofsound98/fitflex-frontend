// src/pages/running/Plan.jsx — /running/plan: the member's training plan. Opens on this week alone; the
// other weeks and the chart are behind one button. Tapping a session edits it. Several named
// plans, one of them the main one. Spreadsheets only come in and go out (the ⋯ menu).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Download, Ellipsis, LogOut, Pencil, Plus, Trash2, Upload, Users } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { browserTz, formatDistance } from '../../utils/runFormat';
import {
  PHASES, addDays, currentWeek, emptySession, emptyWeek, fieldCls, phaseLabel, plannedKm, sessionDate, shortDate,
  snapStart, weekStart, weekdayOf,
} from '../../utils/trainingPlan';
import { Button, EmptyState, Tag } from '../../components/ui';
import { Panel, outlineBtn } from '../../components/running/RunUi';
import PlanWeek from '../../components/running/PlanWeek';
import { ImportDialog, NewPlanDialog, PeopleDialog, UsualDays } from '../../components/running/PlanDialogs';
import { RunArt } from '../home/Illustrations';

const api = `${import.meta.env.VITE_API_URL}/running/plans`;
const tz = () => `tz=${encodeURIComponent(browserTz())}`;

async function call(path, method = 'GET', body) {
  const file = body instanceof FormData;
  const res = await authFetch(`${api}${path}`, {
    method,
    ...(body ? { body: file ? body : JSON.stringify(body) } : {}),
    ...(body && !file ? { headers: { 'Content-Type': 'application/json' } } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Failed'), { code: res.status === 429 ? 'limit' : data.code, status: res.status });
  return data;
}

// Closes on Escape or a click outside. On phones it spans the page (the header row places it), so it
// can't run off the side wherever its button wrapped to.
function Menu({ label, trigger, triggerClass, align = 'end', children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current?.contains(e.target))) setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', away);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', away); };
  }, [open]);
  return (
    <div ref={ref} className="min-w-0 sm:relative">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(o => !o)} className={triggerClass}>{trigger}</button>
      {open && (
        <div onClick={() => setOpen(false)}
          className={`absolute inset-x-0 top-full z-20 mt-2 rounded-xl border-2 border-ink-900 bg-surface p-1.5 shadow-card sm:w-72 ${align === 'end' ? 'sm:start-auto' : 'sm:end-auto'}`}>
          {children}
        </div>
      )}
    </div>
  );
}
const itemCls = 'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm font-semibold text-ink-900 hover:bg-ink-50';

// Kilometres per week (sessions per week in a plan without running); a bar opens its week.
function PlanShape({ plan, now, unit, onPick }) {
  const { t } = useTranslation();
  const km = plan.weeks.map(plannedKm);
  const byKm = km.some(Boolean);
  const values = byKm ? km : plan.weeks.map(w => w.sessions.length);
  const max = Math.max(...values, 1);
  return (
    <div>
      {/* time runs left→right in every language, like the weekly chart */}
      <div dir="ltr" className="flex h-24 items-end gap-0.5 sm:gap-1">
        {values.map((v, i) => {
          const label = `${t('running.plan.week', { n: i + 1 })}: ${byKm ? formatDistance(v * 1000, unit, { digits: 1 }) : t('running.plan.nSessions', { count: v })}`;
          return (
            <button key={i} type="button" onClick={() => onPick(i)} aria-label={label} title={label} className="group flex h-full min-w-0 flex-1 items-end rounded">
              <span style={{ height: `${Math.max(4, (v / max) * 100)}%` }}
                className={`block w-full rounded-t ${i === now ? 'bg-brand-500' : i < now ? 'bg-ink-300' : 'bg-ink-200'} group-hover:opacity-70`} />
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-center text-xs text-ink-500">{byKm ? t('running.plan.perWeek', { unit }) : t('running.plan.sessionsPerWeek')}</p>
    </div>
  );
}

export default function Plan() {
  const { t, i18n } = useTranslation();
  const { prefs } = useOutletContext();
  const unit = prefs.unit;
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-GB';
  const [params, setParams] = useSearchParams();
  const wanted = Number(params.get('plan')) || null;

  const [list, setList] = useState(null);          // { plans, main_id }
  const [plan, setPlan] = useState(null);          // as saved
  const [draft, setDraft] = useState(null);        // while editing; id null = a new plan
  const [openWeeks, setOpenWeeks] = useState(new Set());
  const [openSession, setOpenSession] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [dialog, setDialog] = useState(null);      // 'new' | { drafts }
  const [error, setError] = useState(null);        // { text }
  const [notice, setNotice] = useState(null);      // { text, label, act }
  const [busy, setBusy] = useState('');            // 'tick' | 'save' | 'read' | 'export'
  const fileRef = useRef(null);
  const noticeTimer = useRef(null);
  const loadedId = useRef(null);

  const say = useCallback((text, label, act) => {
    clearTimeout(noticeTimer.current);
    setNotice({ text, label, act });
    noticeTimer.current = setTimeout(() => setNotice(null), label ? 9000 : 4000);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  // Shows a plan that just arrived, opened on its current week.
  const show = useCallback((p) => {
    loadedId.current = p.id;
    setPlan(p);
    setOpenWeeks(new Set([Math.min(Math.max(currentWeek(p), 0), p.weeks.length - 1)]));
    setOpenSession(null);
    setShowAll(false);
  }, []);

  useEffect(() => {
    let live = true;
    call('').then(d => live && setList(d)).catch(() => live && setError({ text: t('running.plan.loadError') }));
    return () => { live = false; };
  }, [t]);

  // An invitation just accepted: the list doesn't have that plan yet.
  const tried = useRef(null);
  useEffect(() => {
    if (!list || !wanted || tried.current === wanted || list.plans.some(p => p.id === wanted)) return;
    tried.current = wanted;
    call('').then(setList).catch(() => {});
  }, [list, wanted]);

  const id = list && (list.plans.some(p => p.id === wanted) ? wanted : list.main_id);
  useEffect(() => {
    if (!id || loadedId.current === id) return undefined;
    let live = true;
    call(`/${id}?${tz()}`).then(d => live && show(d.plan)).catch(() => live && setError({ text: t('running.plan.loadError') }));
    return () => { live = false; };
  }, [id, show, t]);

  // Leaving the site with unsaved changes asks first.
  useEffect(() => {
    if (!draft) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft]);

  const select = (planId) => setParams(planId === list?.main_id ? {} : { plan: String(planId) }, { replace: true });
  const reloadList = async () => setList(await call(''));
  const explain = (e) => setError({ text: e.code === 'stale' ? t('running.plan.stale') : t('running.plan.saveFailed') });

  // ---------- ticking ----------
  const patch = async (s, body) => {
    setBusy('tick'); setError(null);
    try {
      const d = await call(`/${plan.id}/sessions/${s.id}?${tz()}`, 'PATCH', body);
      setPlan(d.plan);
      return true;
    } catch (e) { explain(e); return false; } finally { setBusy(''); }
  };
  const tick = (s, done) => patch(s, { done });
  const unlink = async (s) => { if (await patch(s, { unlink: s.result.run.id })) say(t('running.plan.unlinked')); };

  // ---------- a shared plan ----------
  const saveMine = async (s, mine) => { if (await patch(s, { mine })) { setOpenSession(null); say(t('running.plan.savedShort')); } };
  const invitePerson = async (p) => { setPlan((await call(`/${plan.id}/people?${tz()}`, 'POST', { user_id: p.id })).plan); };
  const removePerson = async (p) => {
    try { setPlan((await call(`/${plan.id}/people/${p.id}?${tz()}`, 'DELETE')).plan); } catch (e) { explain(e); }
  };
  const leave = async () => {
    if (!confirm(t('running.together.leavePlanConfirm', { name: plan.name }))) return;
    try {
      await call(`/${plan.id}/people/${localStorage.getItem('userId')}`, 'DELETE');
      loadedId.current = null; setPlan(null);
      await reloadList();
      setParams({}, { replace: true });
    } catch (e) { explain(e); }
  };

  // ---------- one session, edited in place ----------
  const saveWeeks = async (weeks, days = plan.days, rev = plan.rev) => {
    setBusy('tick'); setError(null);
    try {
      const d = await call(`/${plan.id}?${tz()}`, 'PUT', { ...plan, rev, days, weeks });
      setPlan(d.plan);
      return d.plan;
    } catch (e) { explain(e); return null; } finally { setBusy(''); }
  };
  const withSessions = (from, i, fn) => from.weeks.map((w, k) => (k === i ? { ...w, sessions: fn(w.sessions) } : w));
  const saveSession = async (i, s) => {
    const old = plan.weeks[i].sessions.find(x => x.id === s.id);
    const saved = await saveWeeks(withSessions(plan, i, l => (old ? l.map(x => (x.id === s.id ? s : x)) : [...l, s])));
    if (!saved) return false;
    setOpenSession(null);
    // Its day changed from the usual one: that's for this week, unless they want it every week.
    if (old && s.slot !== null && s.day !== null && s.day !== old.day) {
      say(t('running.plan.movedOnce'), t('running.plan.makeUsual'), () => saveWeeks(
        withSessions(saved, i, l => l.map(x => (x.id === s.id ? { ...x, day: null } : x))),
        saved.days.map((x, k) => (k === s.slot ? s.day : x)), saved.rev));
    } else say(t('running.plan.savedShort'));
    return true;
  };
  const removeSession = async (i, s) => {
    const before = plan.weeks;
    const saved = await saveWeeks(withSessions(plan, i, l => l.filter(x => x.id !== s.id)));
    if (saved) { setOpenSession(null); say(t('running.plan.sessionRemoved'), t('running.plan.undo'), () => saveWeeks(before, saved.days, saved.rev)); }
  };

  // ---------- editing the whole plan ----------
  const editing = !!draft;
  const setWeek = (i, fn) => setDraft(d => ({ ...d, weeks: d.weeks.map((w, k) => (k === i ? fn(w) : w)) }));
  const setSession = (i, sid, patchOf) => setWeek(i, w => ({ ...w, sessions: w.sessions.map(s => (s.id === sid ? { ...s, ...patchOf } : s)) }));
  const edit = editing && {
    week: (i, p) => setWeek(i, w => ({ ...w, ...p })),
    session: setSession,
    day: (i, s, day) => {
      if (s.slot === null || day === draft.days[s.slot]) return setSession(i, s.id, { day: s.slot === null ? day : null });
      setSession(i, s.id, { day });
      say(t('running.plan.movedOnce'), t('running.plan.makeUsual'), () => {
        setDraft(d => d && ({ ...d, days: d.days.map((x, k) => (k === s.slot ? day : x)) }));
        setSession(i, s.id, { day: null });
      });
    },
    usualDays: (i) => setWeek(i, w => ({ ...w, sessions: w.sessions.map(s => (s.slot === null ? s : { ...s, day: null })) })),
    addSession: (i) => setWeek(i, w => (w.sessions.length >= 21 ? w : { ...w, sessions: [...w.sessions, emptySession({ day: weekdayOf(draft.start_date) })] })),
    removeSession: (i, s) => {
      const before = draft.weeks[i].sessions;
      setWeek(i, w => ({ ...w, sessions: w.sessions.filter(x => x.id !== s.id) }));
      say(t('running.plan.sessionRemoved'), t('running.plan.undo'), () => setDraft(d => d && ({ ...d, weeks: d.weeks.map((w, k) => (k === i ? { ...w, sessions: before } : w)) })));
    },
    removeWeek: (i) => {
      const before = draft.weeks;
      setDraft(d => ({ ...d, weeks: d.weeks.filter((_, k) => k !== i) }));
      say(t('running.plan.weekRemoved'), t('running.plan.undo'), () => setDraft(d => d && ({ ...d, weeks: before })));
    },
  };
  const addWeek = () => {
    setOpenWeeks(o => new Set([...o, draft.weeks.length]));
    setDraft(d => ({ ...d, weeks: [...d.weeks, emptyWeek(d.days)] }));
  };
  const startEdit = () => { setError(null); setOpenSession(null); setDraft(structuredClone(plan)); };
  const stopEdit = () => {
    if (JSON.stringify(draft) !== JSON.stringify(plan) && !confirm(t('running.plan.discard'))) return;
    setDraft(null); setNotice(null); setError(null);
  };
  const save = async () => {
    if (!draft.name.trim()) { setError({ text: t('running.plan.needsName') }); return; }
    setBusy('save'); setError(null);
    try {
      const d = await call(draft.id ? `/${draft.id}?${tz()}` : `?${tz()}`, draft.id ? 'PUT' : 'POST', draft);
      await arrived(d.plan, !draft.id);
      setDraft(null);
      say(t('running.plan.saved'));
    } catch (e) { explain(e); } finally { setBusy(''); }
  };
  // After a save: a new plan opens like any other, an edited one keeps the weeks that were open.
  const arrived = async (p, fresh) => {
    if (fresh) show(p); else { loadedId.current = p.id; setPlan(p); }
    const l = await call('');
    setList(l);
    setParams(p.id === l.main_id ? {} : { plan: String(p.id) }, { replace: true });
  };

  // ---------- plans ----------
  const makeMain = async () => {
    try { const d = await call(`/${plan.id}/main`, 'POST'); setList(l => ({ ...l, main_id: d.main_id })); say(t('running.plan.isMain')); } catch (e) { explain(e); }
  };
  const remove = async () => {
    if (!confirm(t('running.plan.deleteConfirm', { name: plan.name }))) return;
    try {
      await call(`/${plan.id}`, 'DELETE');
      loadedId.current = null; setPlan(null);
      await reloadList();
      setParams({}, { replace: true });
    } catch (e) { explain(e); }
  };

  // ---------- spreadsheets ----------
  const pickFile = () => { setDialog(null); fileRef.current?.click(); };
  const readFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('read'); setError(null);
    try {
      if (file.size > 2 * 1024 * 1024) throw Object.assign(new Error(), { code: 'too_big' });
      const form = new FormData();
      form.append('file', file);
      setDialog(await call('/parse', 'POST', form));
    } catch (err) {
      const code = ['too_big', 'file_type', 'unreadable', 'no_plan'].includes(err.code) ? err.code : 'unreadable';
      setError({ text: t(`running.plan.fileErrors.${code}`) });
    } finally { setBusy(''); }
  };
  const saveImport = async (p, replace) => {
    let d;
    try {
      d = await call(replace ? `/${plan.id}?${tz()}` : `?${tz()}`, replace ? 'PUT' : 'POST', { ...p, rev: plan?.rev });
    } catch (e) { throw new Error(e.code === 'stale' ? t('running.plan.stale') : t('running.plan.saveFailed')); }
    await arrived(d.plan, true);
    setDialog(null);
    say(t('running.plan.imported'));
  };
  const exportFile = async () => {
    setBusy('export'); setError(null);
    try {
      const res = await authFetch(`${api}/${plan.id}/export`);
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${plan.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'training-plan'}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch { setError({ text: t('running.plan.exportFailed') }); } finally { setBusy(''); }
  };

  // ---------- page ----------
  const p = draft || plan;
  const now = p ? currentWeek(p) : 0;
  const jump = (i) => {
    setOpenWeeks(o => new Set([...o, i]));
    setTimeout(() => document.getElementById(`week-${i}`)?.scrollIntoView({ block: 'center' }), 0);
  };
  const toggleWeek = (i) => setOpenWeeks(o => { const n = new Set(o); if (!n.delete(i)) n.add(i); return n; });

  const shared = (
    <>
      <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={readFile} aria-label={t('running.plan.importExcel')} />
      {dialog === 'new' && <NewPlanDialog locale={locale} onClose={() => setDialog(null)} onImport={pickFile}
        onCreate={(d) => { setDialog(null); setError(null); setOpenWeeks(new Set([0])); setShowAll(false); setDraft(d); }} />}
      {dialog?.drafts && <ImportDialog drafts={dialog.drafts} current={plan?.owned === false ? null : plan} locale={locale} onSave={saveImport} onClose={() => setDialog(null)} />}
      {dialog === 'people' && plan && <PeopleDialog plan={plan} onInvite={invitePerson} onRemove={removePerson} onClose={() => setDialog(null)} />}
      {error && (
        <div role="alert" className="rounded-2xl border-2 border-red-200 bg-red-100 p-3.5 text-sm font-medium text-red-700">
          {error.text}
        </div>
      )}
      {notice && (
        <div role="status" className={`fixed inset-x-4 ${editing ? 'bottom-24' : 'bottom-5'} z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-x-4 rounded-xl border-2 border-white bg-[#15202b] px-4 py-2 text-sm text-white shadow-card`}>
          <span className="py-1.5">{notice.text}</span>
          {notice.label && <button type="button" className="min-h-9 font-bold text-[#f1a878] hover:underline" onClick={() => { notice.act(); setNotice(null); }}>{notice.label}</button>}
        </div>
      )}
      {busy === 'read' && <p role="status" className="text-sm text-ink-600">{t('running.plan.reading')}</p>}
    </>
  );

  if (!p) {
    if (!list || list.plans.length) return <div className="space-y-5">{shared}{!error && <Panel className="h-64 animate-pulse" aria-busy="true" />}</div>;
    return (
      <div className="space-y-5">
        {shared}
        <Panel>
          <EmptyState Art={RunArt} title={t('running.plan.emptyTitle')} body={t('running.plan.emptyBody')}
            action={(
              <div className="flex flex-wrap justify-center gap-3">
                <Button arrow={false} onClick={() => setDialog('new')}>{t('running.plan.scratch')}</Button>
                <button type="button" onClick={pickFile} disabled={!!busy} className={outlineBtn}><Upload className="h-4 w-4" aria-hidden="true" /> {t('running.plan.importExcel')}</button>
              </div>
            )} />
        </Panel>
      </div>
    );
  }

  const total = p.weeks.length;
  const main = p.id === list?.main_id;
  const owned = p.owned !== false, people = p.people || [];
  const from = Math.min(Math.max(now, 0), total - 1);
  const visible = p.weeks.map((_, i) => i).filter(i => showAll || i === from || (editing && openWeeks.has(i)));
  const race = p.weeks.map((w, i) => ({ i, s: w.sessions.find(s => s.type === 'race') })).filter(x => x.s).pop();
  const summary = [
    now < 0 ? t('running.plan.starts', { date: shortDate(p.start_date, locale) }) : now >= total ? t('running.plan.finished') : t('running.plan.weekOf', { n: now + 1, total }),
    race && t('running.plan.raceOn', { date: shortDate(sessionDate(p, race.i, race.s), locale) }),
  ].filter(Boolean).join(' · ');

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {shared}
      <datalist id="plan-phases">{[...new Set([...PHASES, ...p.weeks.map(w => w.phase)].map(x => phaseLabel(t, x)))].filter(Boolean).map(x => <option key={x} value={x} />)}</datalist>
      <header>
        <div className="relative flex flex-wrap items-center gap-2">
          <div className="me-auto min-w-0">
            {editing ? <h2 dir="auto" className="text-2xl font-bold text-ink-900">{draft.id ? t('running.plan.editTitle') : t('running.plan.new')}</h2> : (
              <h2 className="text-2xl font-bold text-ink-900">
                <Menu align="start" triggerClass="flex min-h-11 items-center gap-1.5 text-start" trigger={<><bdi className="break-words">{p.name}</bdi> <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" /></>}>
                  {list.plans.map(x => (
                    <button key={x.id} type="button" className={itemCls} aria-current={x.id === p.id || undefined} onClick={() => select(x.id)}>
                      <span className="min-w-0 flex-1 truncate"><bdi>{x.name}</bdi>{x.shared_by && <span className="block text-xs font-normal text-ink-600">{t('running.together.sharedBy', { name: x.shared_by })}</span>}</span>{x.id === list.main_id && <Tag>{t('running.plan.main')}</Tag>}
                    </button>
                  ))}
                  <button type="button" className={`${itemCls} border-t border-ink-100`} onClick={() => setDialog('new')}><Plus className="h-4 w-4" aria-hidden="true" /> {t('running.plan.new')}</button>
                </Menu>
              </h2>
            )}
          </div>
          {!editing && (
            <>
              {!main && <button type="button" onClick={makeMain} className={`${outlineBtn} min-h-11`}>{t('running.plan.makeMain')}</button>}
              <Menu label={t('running.plan.options')} trigger={<Ellipsis className="h-5 w-5" aria-hidden="true" />} triggerClass={`${outlineBtn} h-11 w-11 !px-0`}>
                {owned && <button type="button" className={itemCls} onClick={startEdit}><Pencil className="h-4 w-4" aria-hidden="true" /> {t('running.plan.editWhole')}</button>}
                <button type="button" className={itemCls} onClick={() => setDialog('people')}><Users className="h-4 w-4" aria-hidden="true" /> {t('running.together.planTitle')}</button>
                <button type="button" className={itemCls} onClick={() => setDialog('new')}><Plus className="h-4 w-4" aria-hidden="true" /> {t('running.plan.new')}</button>
                <button type="button" className={itemCls} onClick={pickFile}><Upload className="h-4 w-4" aria-hidden="true" /> {t('running.plan.importExcel')}</button>
                <button type="button" className={itemCls} onClick={exportFile}><Download className="h-4 w-4" aria-hidden="true" /> {t('running.plan.exportExcel')}</button>
                {owned
                  ? <button type="button" className={`${itemCls} border-t border-ink-100`} onClick={remove}><Trash2 className="h-4 w-4" aria-hidden="true" /> {t('running.plan.delete')}</button>
                  : <button type="button" className={`${itemCls} border-t border-ink-100`} onClick={leave}><LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {t('running.together.leavePlan')}</button>}
              </Menu>
            </>
          )}
        </div>
        <p className="mt-1 text-ink-600">{summary}</p>
        {!editing && (
          <button type="button" onClick={() => setDialog('people')} className="inline-flex min-h-11 max-w-full items-center gap-1.5 text-start text-sm font-bold text-brand-700 hover:underline dark:text-brand-300">
            <Users className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <bdi className="min-w-0 truncate">{people.length ? t('running.together.with', { names: people.map(x => (x.status === 'pending' ? `${x.name} (${t('running.together.waiting')})` : x.name)).join(', ') }) : t('running.together.planTitle')}</bdi>
          </button>
        )}
      </header>

      {editing ? (
        <Panel className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-ink-700">{t('running.plan.name')}
              <input dir="auto" maxLength={80} value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} className={`${fieldCls} mt-1 font-normal`} />
            </label>
            <label className="text-sm font-semibold text-ink-700">{t('running.plan.firstDay')}
              <input type="date" min="2000-01-01" max="2099-12-31" value={draft.start_date} className={`${fieldCls} mt-1 font-normal`}
                onChange={e => { const v = e.target.value; if (v >= '2000' && v < '2100') setDraft(d => ({ ...d, start_date: snapStart(v) })); }} />
            </label>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink-700">{t('running.plan.usualDays')}</h3>
            <p className="text-sm text-ink-600">{t('running.plan.usualHint')}</p>
            <UsualDays days={draft.days} locale={locale} onChange={days => setDraft(d => ({ ...d, days }))} />
          </div>
        </Panel>
      ) : showAll && (
        <div>
          <PlanShape plan={p} now={now} unit={unit} onPick={jump} />
          <p dir="ltr" className="-mt-5 flex justify-between text-xs text-ink-500">
            <bdi>{shortDate(p.start_date, locale)}</bdi><bdi>{shortDate(addDays(weekStart(p, total - 1), 6), locale)}</bdi>
          </p>
        </div>
      )}

      <div className="space-y-3">
        {visible.map(i => (
          <PlanWeek key={i} plan={p} index={i} isNow={i === now} past={i < now} unit={unit} locale={locale}
            open={openWeeks.has(i)} onToggle={() => toggleWeek(i)} openSession={openSession}
            onOpenSession={sid => setOpenSession(o => (o === sid ? null : sid))} onTick={tick} onUnlink={unlink} onSave={saveSession} onRemove={removeSession} onMine={saveMine} busy={busy === 'tick'} edit={edit} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-6">
        {!editing && owned && showAll && (
          <button type="button" onClick={startEdit} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline dark:text-brand-300">
            <Pencil className="h-4 w-4" aria-hidden="true" /> {t('running.plan.editWhole')}
          </button>
        )}
        {(showAll || visible.length < total) && (
          <button type="button" onClick={() => setShowAll(v => !v)} className="min-h-11 text-sm font-bold text-brand-700 hover:underline dark:text-brand-300">
            {showAll ? t('running.plan.showThisWeek') : t('running.plan.showAll', { count: total })}
          </button>
        )}
        {editing && total < 60 && (
          <button type="button" onClick={addWeek} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand-700 hover:underline dark:text-brand-300">
            <Plus className="h-4 w-4" aria-hidden="true" /> {t('running.plan.addWeek')}
          </button>
        )}
      </div>
      {/* stays in reach however long the plan is, on a phone or a computer */}
      {editing && (
        <div className="sticky bottom-3 z-30 flex items-center justify-end gap-3 rounded-2xl border-2 border-ink-900 bg-surface p-3 shadow-card">
          <button type="button" onClick={stopEdit} className={`${outlineBtn} min-h-11 flex-1 sm:flex-none`}>{t('common.cancel')}</button>
          <Button size="sm" className="min-h-11 flex-1 sm:flex-none sm:!px-8" onClick={save} disabled={busy === 'save'}>{busy === 'save' ? t('running.saving') : t('common.save')}</Button>
        </div>
      )}
    </div>
  );
}
