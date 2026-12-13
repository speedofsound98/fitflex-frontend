// src/components/running/DashboardRunningCard.jsx — compact running summary on the member dashboard:
// this week vs goal, the last 8 weeks as mini bars, and the latest run. Everything links into /running.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Footprints, ArrowRight } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { browserTz, formatDistance, formatPace, toUnit } from '../../utils/runFormat';

const api = import.meta.env.VITE_API_URL;

export default function DashboardRunningCard() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [s, a] = await Promise.all([
          authFetch(`${api}/running/stats?weeks=8&tz=${encodeURIComponent(browserTz())}`),
          authFetch(`${api}/running/activities?limit=1`),
        ]);
        if (!s.ok || !a.ok) throw new Error();
        const [stats, acts] = await Promise.all([s.json(), a.json()]);
        if (live) setData({ stats, last: acts.activities?.[0] || null });
      } catch { if (live) setFailed(true); }
    })();
    return () => { live = false; };
  }, []);

  if (failed) return null; // the dashboard stays useful without it
  const shell = 'rounded-3xl bg-surface shadow-card p-5 sm:p-6';
  if (!data) return <div className={`${shell} h-[132px] animate-pulse`} aria-hidden="true" />;

  const { stats, last } = data;
  const unit = stats.prefs?.unit || 'km';
  const week = stats.this_week?.distance_m || 0;
  const goalKm = stats.prefs?.weekly_goal_km;
  const pct = goalKm ? Math.min(100, Math.round((week / (goalKm * 1000)) * 100)) : null;
  const weeks = stats.weekly || [];
  const maxW = Math.max(1, ...weeks.map(w => w.distance_m));

  if (!stats.totals?.all?.runs) {
    return (
      <Link to="/running" className={`${shell} flex items-center gap-4 hover:shadow-pill transition`}>
        <span className="w-12 h-12 rounded-2xl bg-brand-100 text-brand-600 grid place-items-center shrink-0"><Footprints className="w-6 h-6" /></span>
        <div className="min-w-0">
          <p className="font-semibold text-ink-900">{t('running.dash.emptyTitle')}</p>
          <p className="text-sm text-ink-500">{t('running.dash.emptyBody')}</p>
        </div>
        <ArrowRight className="w-5 h-5 text-brand-600 ms-auto shrink-0 rtl:rotate-180" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <section className={shell}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display font-bold text-xl text-ink-900 flex items-center gap-2">
          <Footprints className="w-5 h-5 text-brand-500" aria-hidden="true" /> {t('running.dash.title')}
        </h2>
        <Link to="/running" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
          {t('running.dash.open')} <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-6 sm:grid-cols-3 items-end">
        {/* this week */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{t('running.thisWeek')}</p>
          <p className="mt-1 font-display font-black text-3xl text-ink-900 tabular-nums">
            {toUnit(week, unit).toFixed(1)} <span className="text-base font-bold text-ink-400">{unit}</span>
          </p>
          {pct !== null ? (
            <>
              <div className="mt-2 h-2 rounded-full bg-ink-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-brand-500 rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-xs text-ink-500 mt-1">{t('running.dash.ofGoal', { pct, goal: formatDistance(goalKm * 1000, unit, { digits: 0 }) })}</p>
            </>
          ) : (
            <p className="text-xs text-ink-500 mt-1">{t('running.nRuns', { count: stats.this_week?.runs || 0 })}</p>
          )}
        </div>

        {/* last 8 weeks */}
        <Link to="/running" className="block" aria-label={t('running.dash.weeksAria', { count: weeks.length })}>
          {/* time runs left→right in every language, like the weekly chart on the Running page */}
          <div dir="ltr" className="flex items-end gap-1.5 h-16">
            {weeks.map((w, i) => {
              const cur = i === weeks.length - 1;
              return (
                <div key={w.week_start} className="flex-1 flex flex-col justify-end h-full" title={`${w.week_start}: ${formatDistance(w.distance_m, unit)}`}>
                  <div className={`rounded-t-md rounded-b-sm ${cur ? 'bg-brand-500' : 'bg-[#8494a4]'}`}
                    style={{ height: `${Math.max(w.distance_m ? 8 : 3, (w.distance_m / maxW) * 100)}%` }} />
                </div>
              );
            })}
          </div>
          <p className="text-xs text-ink-500 mt-1.5">{t('running.dash.lastWeeks', { count: weeks.length })}</p>
        </Link>

        {/* latest run */}
        {last && (
          <Link to={`/running/runs/${last.id}`} className="block rounded-2xl bg-ink-50 hover:bg-ink-100 transition p-3.5 min-w-0">
            <p className="text-xs text-ink-500">{t('running.dash.lastRun')} · {new Date(last.started_at).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
            <p className="font-semibold text-ink-900 truncate">{last.title}</p>
            <p className="text-sm text-ink-600 tabular-nums">
              {formatDistance(last.distance_m, unit)} · {formatPace(last.duration_s, last.distance_m, unit)}
              {last.summary?.avg_hr ? ` · ${last.summary.avg_hr} bpm` : ''}
            </p>
          </Link>
        )}
      </div>
    </section>
  );
}
