// src/pages/running/RunnerView.jsx — read-only view of another runner who shares their running with you.
// The server sends only what's safe to share: weekly stats, totals and recent runs (no maps, notes or goals).
import React, { useEffect, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Calendar, TrendingUp, Footprints, Trophy, Gauge } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import WeeklyMileageChart from '../../components/running/WeeklyMileageChart';
import { browserTz, formatDistance, formatDuration, formatPace, formatPacePerKm } from '../../utils/runFormat';
import { Button, EmptyState } from '../../components/ui';
import { Panel, Stat, BackLink, RUN } from '../../components/running/RunUi';

const api = import.meta.env.VITE_API_URL;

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

  const back = <BackLink to="/running/people">{t('running.share.back')}</BackLink>;

  if (state === 'loading') return <div className="py-16 text-center text-ink-500" aria-busy="true">…</div>;
  if (state !== 'ok') {
    return (
      <div className="space-y-4">
        {back}
        <Panel>
          <EmptyState title={state === 'hidden' ? t('running.share.notAvailable') : t('running.loadError')}
            action={<Button to="/running/people" tone="light" arrow={false}>{t('running.share.back')}</Button>} />
        </Panel>
      </div>
    );
  }

  const { runner, weekly, totals: tot, recent } = data;
  return (
    <div className="space-y-6">
      {back}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 shrink-0 rounded-full border-2 font-bold text-lg grid place-items-center" style={{ background: RUN.bg, color: RUN.fg, borderColor: '#15202b' }} aria-hidden="true">{runner.name?.[0]?.toUpperCase()}</div>
        <div className="min-w-0">
          <h2 dir="auto" className="font-bold text-2xl text-ink-900">{runner.name}</h2>
          <p className="text-sm text-ink-500">{t('running.share.thisWeek', { distance: formatDistance(weekly[weekly.length - 1]?.distance_m || 0, unit) })}</p>
        </div>
      </div>

      <Panel>
        <WeeklyMileageChart weekly={weekly} unit={unit} />
      </Panel>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        <Stat Icon={Calendar} label={t('running.thisMonth')} value={formatDistance(tot.month.distance_m, unit, { digits: 1 })} sub={t('running.nRuns', { count: tot.month.runs })} />
        <Stat Icon={TrendingUp} label={t('running.yearToDate')} value={formatDistance(tot.ytd.distance_m, unit, { digits: 1 })} sub={t('running.nRuns', { count: tot.ytd.runs })} />
        <Stat Icon={Footprints} label={t('running.allTime')} value={formatDistance(tot.all.distance_m, unit, { digits: 0 })} sub={t('running.nRuns', { count: tot.all.runs })} />
        <Stat Icon={Trophy} label={t('running.longestRun')} value={tot.longest_m ? formatDistance(tot.longest_m, unit, { digits: 1 }) : '–'} />
        <Stat Icon={Gauge} label={t('running.bestPace')} value={formatPacePerKm(tot.best_pace_s_per_km, unit)} sub={t('running.bestPaceSub')} />
      </div>

      <Panel>
        <h3 className="font-bold text-lg text-ink-900 mb-2">{t('running.recentRuns')}</h3>
        {recent.length === 0 ? (
          <p className="py-8 text-center text-ink-600">{t('running.share.noRuns')}</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {recent.map(r => (
              <li key={r.id} className="py-3.5">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span dir="auto" className="font-bold text-ink-900">{r.title}</span>
                  <span className="text-xs text-ink-500">{new Date(r.started_at).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold tabular-nums text-ink-800">
                  <span dir="ltr">{formatDistance(r.distance_m, unit)}</span>
                  <span dir="ltr">{formatPace(r.duration_s, r.distance_m, unit)}</span>
                  <span dir="ltr">{formatDuration(r.duration_s)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
