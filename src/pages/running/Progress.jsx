// src/pages/running/Progress.jsx — /running: this week, weekly mileage, totals, recent runs
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clapperboard, Footprints, TrendingUp, Trophy, Gauge, Calendar, Target, Trash2, Pencil, Check, X } from 'lucide-react';
import { yearInSeason } from '../../wrapped/years';
import { localToday } from '../../utils/trainingPlan';
import PlanNext from '../../components/running/PlanNext';
import authFetch from '../../utils/authFetch';
import WeeklyMileageChart from '../../components/running/WeeklyMileageChart';
import RouteThumb from '../../components/running/RouteThumb';
import { formatDistance, formatDuration, formatPace, formatPacePerKm, toUnit } from '../../utils/runFormat';
import { Button, EmptyState } from '../../components/ui';
import { RunArt } from '../home/Illustrations';
import { Panel, Stat, RUN, outlineBtn } from '../../components/running/RunUi';

const api = import.meta.env.VITE_API_URL;
const PAGE = 10;

// Mon–Sun strip: a dot per day, sized by distance (Strava's "this week" row).
function DayStrip({ days, unit, locale }) {
  const max = Math.max(...days.map(d => d.distance_m), 1);
  const today = new Date();
  const todayIso = new Date(today.getTime() - today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  return (
    <div className="grid grid-cols-7 gap-1 mt-5">
      {days.map(d => {
        const size = d.distance_m ? 10 + 22 * Math.sqrt(d.distance_m / max) : 6;
        const isToday = d.date === todayIso;
        return (
          <div key={d.date} className="flex flex-col items-center gap-1.5" title={d.distance_m ? formatDistance(d.distance_m, unit) : ''}>
            <div className="h-8 grid place-items-center">
              <span
                className={`rounded-full ${d.distance_m ? 'bg-brand-500' : 'bg-ink-200'}`}
                style={{ width: size, height: size }}
              />
            </div>
            <span className={`text-xs ${isToday ? 'font-bold text-ink-900 underline underline-offset-4' : 'text-ink-500'}`}>
              {new Date(`${d.date}T00:00:00`).toLocaleDateString(locale, { weekday: 'narrow' })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function GoalEditor({ goalKm, unit, onSave, t }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const start = () => { setVal(goalKm ? String(+toUnit(goalKm * 1000, unit).toFixed(1)) : ''); setErr(''); setEditing(true); };
  const save = async () => {
    const n = val.trim() === '' ? null : Number(val);
    if (n !== null && (!Number.isFinite(n) || n <= 0)) { setErr(t('running.goalInvalid')); return; }
    const km = n === null ? null : (unit === 'mi' ? n * 1.609344 : n);
    try { await onSave({ weekly_goal_km: km }); setEditing(false); } catch (e) { setErr(e.message); }
  };
  if (!editing) {
    return (
      <button type="button" onClick={start} className="inline-flex items-center gap-1 text-xs font-bold text-ink-600 hover:text-ink-900 hover:underline">
        <Pencil className="w-3 h-3" aria-hidden="true" /> {goalKm ? t('running.editGoal') : t('running.setGoal')}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <input
        autoFocus type="number" min="0" step="0.5" value={val} onChange={e => setVal(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
        className="w-20 px-3 py-1 text-xs rounded-full border-2 border-ink-200 bg-surface text-ink-900 tabular-nums focus:outline-none focus:border-ink-900"
        aria-label={t('running.weeklyGoal')}
      />
      <span className="text-xs text-ink-500">{unit}</span>
      <button type="button" onClick={save} aria-label={t('common.save', 'Save')} className="text-emerald-700"><Check className="w-4 h-4" aria-hidden="true" /></button>
      <button type="button" onClick={() => setEditing(false)} aria-label={t('common.cancel', 'Cancel')} className="text-ink-500"><X className="w-4 h-4" aria-hidden="true" /></button>
      {err && <span role="alert" className="text-xs text-red-700">{err}</span>}
    </span>
  );
}

export default function Progress() {
  const { t, i18n } = useTranslation();
  const { stats, prefs, refresh, savePrefs, version } = useOutletContext();
  const unit = prefs.unit;
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const [runs, setRuns] = useState([]);
  const [more, setMore] = useState(false);
  const [loadingRuns, setLoadingRuns] = useState(true);

  const fetchRuns = useCallback(async (cursor) => {
    const q = new URLSearchParams({ limit: String(PAGE) });
    if (cursor) { q.set('before', cursor.started_at); q.set('before_id', String(cursor.id)); }
    const res = await authFetch(`${api}/running/activities?${q}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data.activities || [];
  }, []);

  useEffect(() => {
    let alive = true;
    setLoadingRuns(true);
    fetchRuns(null)
      .then(rows => { if (alive) { setRuns(rows); setMore(rows.length === PAGE); } })
      .catch(() => {})
      .finally(() => alive && setLoadingRuns(false));
    return () => { alive = false; };
  }, [fetchRuns, version]);

  const loadMore = async () => {
    const rows = await fetchRuns(runs[runs.length - 1]).catch(() => []);
    setRuns(r => [...r, ...rows]);
    setMore(rows.length === PAGE);
  };

  const remove = async (run) => {
    if (!confirm(t('running.deleteConfirm', { title: run.title }))) return;
    const res = await authFetch(`${api}/running/activities/${run.id}`, { method: 'DELETE' });
    if (res.ok) refresh();
  };

  if (!stats) {
    return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map(i => <Panel key={i} className="h-40 animate-pulse" />)}</div>;
  }

  const wk = stats.this_week;
  const goalKm = prefs.weekly_goal_km;
  const goalPct = goalKm ? Math.min(100, (wk.distance_m / (goalKm * 1000)) * 100) : null;
  const tot = stats.totals;
  const wrapped = tot.all.runs > 0 && yearInSeason(localToday());

  return (
    <div className="space-y-6">
      <PlanNext unit={unit} always className="rounded-2xl border-2 border-ink-900 bg-surface px-5 py-3" />
      {wrapped && (
        <Link to={`/running/wrapped/${wrapped}`} className="pop-card flex min-h-14 items-center gap-3 rounded-2xl px-5 py-3 font-bold" style={{ background: RUN.bg, color: RUN.fg }}>
          <Clapperboard className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {t('running.wrapped.banner', { year: wrapped })}
        </Link>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* This week: the headline */}
        <Panel className="lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-ink-900">{t('running.thisWeek')}</h2>
            <GoalEditor goalKm={goalKm} unit={unit} onSave={savePrefs} t={t} />
          </div>
          <div className="mt-4 font-sans font-bold text-5xl text-ink-900 tabular-nums tracking-tight">
            <span dir="ltr">
              {formatDistance(wk.distance_m, unit, { withUnit: false })}
              <span className="text-xl font-bold text-ink-500 ms-1.5">{unit}</span>
            </span>
          </div>
          {goalPct !== null && (
            <div className="mt-3">
              <div className="h-3 rounded-full border-2 border-ink-900 bg-surface overflow-hidden" role="progressbar" aria-label={t('running.weeklyGoal')} aria-valuenow={Math.round(goalPct)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full" style={{ width: `${goalPct}%`, background: RUN.bg }} />
              </div>
              <div className="text-xs text-ink-500 mt-1.5 flex items-center gap-1">
                <Target className="w-3 h-3" aria-hidden="true" />
                {t('running.goalProgress', { pct: Math.round(goalPct), goal: formatDistance(goalKm * 1000, unit, { digits: 1 }) })}
              </div>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 mt-5 text-sm">
            <div><div className="text-ink-500 text-xs">{t('running.time')}</div><div className="font-bold text-ink-900 tabular-nums" dir="ltr">{formatDuration(wk.duration_s)}</div></div>
            <div><div className="text-ink-500 text-xs">{t('running.elevation')}</div><div className="font-bold text-ink-900 tabular-nums" dir="ltr">{wk.elevation_gain_m} m</div></div>
            <div><div className="text-ink-500 text-xs">{t('running.runsLabel')}</div><div className="font-bold text-ink-900 tabular-nums" dir="ltr">{wk.runs}</div></div>
          </div>
          <DayStrip days={wk.days} unit={unit} locale={locale} />
        </Panel>

        {/* Weekly mileage chart */}
        <Panel className="lg:col-span-2">
          <WeeklyMileageChart weekly={stats.weekly} unit={unit} goalKm={goalKm} />
        </Panel>
      </div>

      {/* Totals */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        <Stat Icon={Calendar} label={t('running.thisMonth')} value={formatDistance(tot.month.distance_m, unit, { digits: 1 })} sub={t('running.nRuns', { count: tot.month.runs })} />
        <Stat Icon={TrendingUp} label={t('running.yearToDate')} value={formatDistance(tot.ytd.distance_m, unit, { digits: 1 })} sub={t('running.nRuns', { count: tot.ytd.runs })} />
        <Stat Icon={Footprints} label={t('running.allTime')} value={formatDistance(tot.all.distance_m, unit, { digits: 0 })} sub={t('running.nRuns', { count: tot.all.runs })} />
        <Stat Icon={Trophy} label={t('running.longestRun')} value={tot.longest_m ? formatDistance(tot.longest_m, unit, { digits: 1 }) : '–'} to={tot.longest_id ? `/running/runs/${tot.longest_id}` : null} />
        <Stat Icon={Gauge} label={t('running.bestPace')} value={formatPacePerKm(tot.best_pace_s_per_km, unit)} sub={t('running.bestPaceSub')} to={tot.best_pace_id ? `/running/runs/${tot.best_pace_id}` : null} />
      </div>

      {/* Activity feed */}
      <Panel>
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 className="font-bold text-lg text-ink-900">{t('running.recentRuns')}</h2>
          {(loadingRuns || runs.length > 0) && <Link to="/running/log" className="text-sm font-bold text-brand-700 hover:underline">+ {t('running.tabLog')}</Link>}
        </div>
        {loadingRuns ? (
          <div className="py-10 text-center text-ink-500 text-sm" aria-busy="true">…</div>
        ) : runs.length === 0 ? (
          <EmptyState Art={RunArt} title={t('running.emptyTitle')} body={t('running.emptyBody')}
            action={<Button to="/running/log">{t('running.logFirst')}</Button>} />
        ) : (
          <ul className="divide-y divide-ink-100">
            {runs.map(r => (
              <li key={r.id} className="py-4 flex items-center gap-4">
                <Link to={`/running/runs/${r.id}`} className="shrink-0" aria-hidden="true" tabIndex={-1}><RouteThumb geometry={r.geometry} className="w-16 h-16" /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <Link to={`/running/runs/${r.id}`} dir="auto" className="font-bold text-ink-900 truncate hover:underline">{r.title}</Link>
                    <span className="text-xs text-ink-500">
                      {new Date(r.started_at).toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
                    <span><span className="text-ink-500 text-xs block">{t('running.distance')}</span><span className="font-bold text-ink-900" dir="ltr">{formatDistance(r.distance_m, unit)}</span></span>
                    <span><span className="text-ink-500 text-xs block">{t('running.pace')}</span><span className="font-bold text-ink-900" dir="ltr">{formatPace(r.duration_s, r.distance_m, unit)}</span></span>
                    <span><span className="text-ink-500 text-xs block">{t('running.time')}</span><span className="font-bold text-ink-900" dir="ltr">{formatDuration(r.duration_s)}</span></span>
                    {r.summary?.avg_hr && (
                      <span className="hidden sm:inline"><span className="text-ink-500 text-xs block">{t('running.run.hrShort')}</span><span className="font-bold text-ink-900" dir="ltr">{r.summary.avg_hr}</span></span>
                    )}
                    {r.elevation_gain_m != null && (
                      <span className="hidden sm:inline"><span className="text-ink-500 text-xs block">{t('running.elevation')}</span><span className="font-bold text-ink-900" dir="ltr">{r.elevation_gain_m} m</span></span>
                    )}
                  </div>
                  {r.route_name && <div className="text-xs text-ink-500 mt-1"><bdi>{t('running.onRoute', { name: r.route_name })}</bdi></div>}
                </div>
                <button type="button" onClick={() => remove(r)} aria-label={t('running.delete')} className="p-2.5 rounded-full text-ink-500 hover:text-red-700 hover:bg-red-50">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {more && (
          <div className="mt-3 text-center">
            <button type="button" onClick={loadMore} className={outlineBtn}>{t('running.loadMore')}</button>
          </div>
        )}
      </Panel>
    </div>
  );
}

