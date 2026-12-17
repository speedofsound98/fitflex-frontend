// src/pages/running/Progress.jsx — /running: this week, weekly mileage, totals, recent runs
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Footprints, TrendingUp, Trophy, Gauge, Calendar, Target, Trash2, Pencil, Check, X } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import WeeklyMileageChart from '../../components/running/WeeklyMileageChart';
import RouteThumb from '../../components/running/RouteThumb';
import { formatDistance, formatDuration, formatPace, formatPacePerKm, toUnit } from '../../utils/runFormat';

const api = import.meta.env.VITE_API_URL;
const PAGE = 10;

function Card({ children, className = '' }) {
  return <div className={`bg-surface rounded-3xl shadow-card p-5 sm:p-6 ${className}`}>{children}</div>;
}

// `to`: the card opens that page (the run behind the longest run / best pace).
function Stat({ Icon, label, value, sub, to }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-ink-500 text-xs font-semibold uppercase tracking-wide">
        <span className="w-7 h-7 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center"><Icon className="w-3.5 h-3.5" /></span>
        {label}
      </div>
      <div className="mt-3 font-display font-black text-2xl text-ink-900 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-ink-500 mt-0.5">{sub}</div>}
    </>
  );
  return to
    ? <Link to={to} className="block bg-surface rounded-3xl shadow-card p-5 hover:ring-2 hover:ring-brand-200 transition">{body}</Link>
    : <Card className="!p-5">{body}</Card>;
}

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
            <span className={`text-[11px] ${isToday ? 'font-bold text-ink-900' : 'text-ink-400'}`}>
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
      <button type="button" onClick={start} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-brand-600">
        <Pencil className="w-3 h-3" /> {goalKm ? t('running.editGoal') : t('running.setGoal')}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <input
        autoFocus type="number" min="0" step="0.5" value={val} onChange={e => setVal(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
        className="w-20 px-2 py-1 text-xs rounded-xl border border-ink-200 bg-surface text-ink-900"
        aria-label={t('running.weeklyGoal')}
      />
      <span className="text-xs text-ink-500">{unit}</span>
      <button type="button" onClick={save} aria-label={t('common.save', 'Save')} className="text-emerald-600"><Check className="w-4 h-4" /></button>
      <button type="button" onClick={() => setEditing(false)} aria-label={t('common.cancel', 'Cancel')} className="text-ink-400"><X className="w-4 h-4" /></button>
      {err && <span className="text-xs text-red-600">{err}</span>}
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
    return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map(i => <Card key={i} className="h-40 animate-pulse" />)}</div>;
  }

  const wk = stats.this_week;
  const goalKm = prefs.weekly_goal_km;
  const goalPct = goalKm ? Math.min(100, (wk.distance_m / (goalKm * 1000)) * 100) : null;
  const tot = stats.totals;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* This week: the headline */}
        <Card className="lg:col-span-1 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-ink-900">{t('running.thisWeek')}</h2>
            <GoalEditor goalKm={goalKm} unit={unit} onSave={savePrefs} t={t} />
          </div>
          <div className="mt-4 font-display font-black text-5xl text-ink-900 tabular-nums tracking-tight">
            {formatDistance(wk.distance_m, unit, { withUnit: false })}
            <span className="text-xl font-bold text-ink-400 ml-1.5">{unit}</span>
          </div>
          {goalPct !== null && (
            <div className="mt-3">
              <div className="h-2 rounded-full bg-ink-100 overflow-hidden" role="progressbar" aria-valuenow={Math.round(goalPct)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-brand-500 rounded-full" style={{ width: `${goalPct}%` }} />
              </div>
              <div className="text-xs text-ink-500 mt-1.5 flex items-center gap-1">
                <Target className="w-3 h-3" />
                {t('running.goalProgress', { pct: Math.round(goalPct), goal: formatDistance(goalKm * 1000, unit, { digits: 1 }) })}
              </div>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 mt-5 text-sm">
            <div><div className="text-ink-400 text-xs">{t('running.time')}</div><div className="font-semibold text-ink-900 tabular-nums">{formatDuration(wk.duration_s)}</div></div>
            <div><div className="text-ink-400 text-xs">{t('running.elevation')}</div><div className="font-semibold text-ink-900 tabular-nums">{wk.elevation_gain_m} m</div></div>
            <div><div className="text-ink-400 text-xs">{t('running.runsLabel')}</div><div className="font-semibold text-ink-900 tabular-nums">{wk.runs}</div></div>
          </div>
          <DayStrip days={wk.days} unit={unit} locale={locale} />
        </Card>

        {/* Weekly mileage chart */}
        <Card className="lg:col-span-2 min-w-0">
          <WeeklyMileageChart weekly={stats.weekly} unit={unit} goalKm={goalKm} />
        </Card>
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
      <Card>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display font-bold text-lg text-ink-900">{t('running.recentRuns')}</h2>
          <Link to="/running/log" className="text-sm font-semibold text-brand-600 hover:text-brand-700">+ {t('running.tabLog')}</Link>
        </div>
        {loadingRuns ? (
          <div className="py-10 text-center text-ink-400 text-sm">…</div>
        ) : runs.length === 0 ? (
          <div className="py-12 text-center">
            <Footprints className="w-8 h-8 mx-auto text-ink-300" />
            <p className="mt-3 text-ink-500">{t('running.empty')}</p>
            <Link to="/running/log" className="inline-block mt-4 px-5 py-2.5 rounded-full bg-brand-500 text-white text-sm font-semibold shadow-pill hover:bg-brand-600">
              {t('running.logFirst')}
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {runs.map(r => (
              <li key={r.id} className="py-4 flex items-center gap-4">
                <Link to={`/running/runs/${r.id}`} className="shrink-0" aria-hidden="true" tabIndex={-1}><RouteThumb geometry={r.geometry} className="w-16 h-16" /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <Link to={`/running/runs/${r.id}`} className="font-semibold text-ink-900 truncate hover:text-brand-600">{r.title}</Link>
                    <span className="text-xs text-ink-400">
                      {new Date(r.started_at).toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="mt-1 flex gap-5 text-sm tabular-nums">
                    <span><span className="text-ink-400 text-xs block">{t('running.distance')}</span><span className="font-semibold text-ink-900">{formatDistance(r.distance_m, unit)}</span></span>
                    <span><span className="text-ink-400 text-xs block">{t('running.pace')}</span><span className="font-semibold text-ink-900">{formatPace(r.duration_s, r.distance_m, unit)}</span></span>
                    <span><span className="text-ink-400 text-xs block">{t('running.time')}</span><span className="font-semibold text-ink-900">{formatDuration(r.duration_s)}</span></span>
                    {r.summary?.avg_hr && (
                      <span className="hidden sm:inline"><span className="text-ink-400 text-xs block">{t('running.run.hrShort')}</span><span className="font-semibold text-ink-900">{r.summary.avg_hr}</span></span>
                    )}
                    {r.elevation_gain_m != null && (
                      <span className="hidden sm:inline"><span className="text-ink-400 text-xs block">{t('running.elevation')}</span><span className="font-semibold text-ink-900">{r.elevation_gain_m} m</span></span>
                    )}
                  </div>
                  {r.route_name && <div className="text-xs text-ink-500 mt-1">{t('running.onRoute', { name: r.route_name })}</div>}
                </div>
                <button type="button" onClick={() => remove(r)} aria-label={t('running.delete')} className="p-2 rounded-full text-ink-300 hover:text-red-600 hover:bg-red-50">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {more && (
          <button type="button" onClick={loadMore} className="mt-3 w-full py-2.5 rounded-full text-sm font-semibold text-ink-600 hover:bg-ink-50">
            {t('running.loadMore')}
          </button>
        )}
      </Card>
    </div>
  );
}

