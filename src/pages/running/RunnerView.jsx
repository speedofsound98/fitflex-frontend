// src/pages/running/RunnerView.jsx — read-only view of another runner who shares their running with you.
// The server sends only what's safe to share: weekly stats, totals and recent runs (no maps, notes or goals).
import React, { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Calendar, TrendingUp, Footprints, Trophy, Gauge, Lock } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import WeeklyMileageChart from '../../components/running/WeeklyMileageChart';
import { browserTz, formatDistance, formatDuration, formatPace, formatPacePerKm } from '../../utils/runFormat';

const api = import.meta.env.VITE_API_URL;

function Stat({ Icon, label, value, sub }) {
  return (
    <div className="bg-surface rounded-3xl shadow-card p-5">
      <div className="flex items-center gap-2 text-ink-500 text-xs font-semibold uppercase tracking-wide">
        <span className="w-7 h-7 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center"><Icon className="w-3.5 h-3.5" /></span>
        {label}
      </div>
      <div className="mt-3 font-display font-black text-2xl text-ink-900 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-ink-500 mt-0.5">{sub}</div>}
    </div>
  );
}

export default function RunnerView() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const { prefs } = useOutletContext();
  const unit = prefs.unit;
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | ok | hidden | error

  useEffect(() => {
    let live = true;
    setState('loading');
    (async () => {
      try {
        const res = await authFetch(`${api}/running/users/${encodeURIComponent(id)}?tz=${encodeURIComponent(browserTz())}`);
        if (!live) return;
        if (res.status === 404) { setState('hidden'); return; }
        const body = await res.json();
        if (!live) return;
        if (!res.ok) throw new Error();
        setData(body); setState('ok');
      } catch {
        if (live) setState('error');
      }
    })();
    return () => { live = false; };
  }, [id]);

  const back = (
    <Link to="/running/people" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
      <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {t('running.share.back')}
    </Link>
  );

  if (state === 'loading') return <div className="py-16 text-center text-ink-400">…</div>;
  if (state !== 'ok') {
    return (
      <div className="space-y-4">
        {back}
        <div className="bg-surface rounded-3xl shadow-card p-10 text-center">
          <Lock className="w-8 h-8 mx-auto text-ink-300" aria-hidden="true" />
          <p className="mt-3 text-ink-600">{state === 'hidden' ? t('running.share.notAvailable') : t('running.loadError')}</p>
        </div>
      </div>
    );
  }

  const { runner, weekly, totals: tot, recent } = data;
  return (
    <div className="space-y-6">
      {back}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 font-bold text-lg grid place-items-center">{runner.name?.[0]?.toUpperCase()}</div>
        <div>
          <h2 className="font-display font-black text-2xl text-ink-900">{runner.name}</h2>
          <p className="text-sm text-ink-500">{t('running.share.thisWeek', { distance: formatDistance(weekly[weekly.length - 1]?.distance_m || 0, unit) })}</p>
        </div>
      </div>

      <div className="bg-surface rounded-3xl shadow-card p-5 sm:p-6 min-w-0">
        <WeeklyMileageChart weekly={weekly} unit={unit} />
      </div>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        <Stat Icon={Calendar} label={t('running.thisMonth')} value={formatDistance(tot.month.distance_m, unit, { digits: 1 })} sub={t('running.nRuns', { count: tot.month.runs })} />
        <Stat Icon={TrendingUp} label={t('running.yearToDate')} value={formatDistance(tot.ytd.distance_m, unit, { digits: 1 })} sub={t('running.nRuns', { count: tot.ytd.runs })} />
        <Stat Icon={Footprints} label={t('running.allTime')} value={formatDistance(tot.all.distance_m, unit, { digits: 0 })} sub={t('running.nRuns', { count: tot.all.runs })} />
        <Stat Icon={Trophy} label={t('running.longestRun')} value={tot.longest_m ? formatDistance(tot.longest_m, unit, { digits: 1 }) : '–'} />
        <Stat Icon={Gauge} label={t('running.bestPace')} value={formatPacePerKm(tot.best_pace_s_per_km, unit)} sub={t('running.bestPaceSub')} />
      </div>

      <div className="bg-surface rounded-3xl shadow-card p-5 sm:p-6">
        <h3 className="font-display font-bold text-lg text-ink-900 mb-2">{t('running.recentRuns')}</h3>
        {recent.length === 0 ? (
          <p className="py-8 text-center text-ink-500">{t('running.share.noRuns')}</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {recent.map(r => (
              <li key={r.id} className="py-3.5">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-semibold text-ink-900">{r.title}</span>
                  <span className="text-xs text-ink-400">{new Date(r.started_at).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                </div>
                <div className="mt-1 flex gap-5 text-sm tabular-nums text-ink-700">
                  <span>{formatDistance(r.distance_m, unit)}</span>
                  <span>{formatPace(r.duration_s, r.distance_m, unit)}</span>
                  <span>{formatDuration(r.duration_s)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
