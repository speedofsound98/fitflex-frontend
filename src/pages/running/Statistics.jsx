// src/pages/running/Statistics.jsx — /running/statistics: Strava-style statistics. Totals and the
// top 3 best efforts per distance (400 m … marathon), this year or all time; every effort opens
// its run.
import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Footprints, Clock, Mountain, Trophy, Route as RouteIcon } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { browserTz, formatClock, formatDistance, formatDuration, formatPace } from '../../utils/runFormat';

const api = import.meta.env.VITE_API_URL;

function Card({ children, className = '' }) {
  return <div className={`bg-surface rounded-3xl shadow-card p-5 sm:p-6 ${className}`}>{children}</div>;
}

function Total({ Icon, label, value, to }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-ink-500 text-xs font-semibold uppercase tracking-wide">
        <span className="w-7 h-7 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center"><Icon className="w-3.5 h-3.5" /></span>
        {label}
      </div>
      <div className="mt-3 font-display font-black text-2xl text-ink-900 tabular-nums">{value}</div>
    </>
  );
  return to
    ? <Link to={to} className="block bg-surface rounded-3xl shadow-card p-5 hover:ring-2 hover:ring-brand-200 transition">{body}</Link>
    : <Card className="!p-5">{body}</Card>;
}

// 1st, 2nd, 3rd: the first one large (the PR), the others smaller.
const RANK_CLS = ['bg-brand-500 text-white', 'bg-ink-200 text-ink-700', 'bg-ink-100 text-ink-600'];

function Effort({ effort, rank, meters, unit, locale, t }) {
  const date = new Date(effort.started_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <Link
      to={`/running/runs/${effort.activity_id}`}
      className="flex items-center gap-3 rounded-2xl px-2 py-1.5 -mx-2 hover:bg-ink-50 transition min-w-0"
      aria-label={t('running.stats.openRun', { rank, title: effort.title })}
    >
      <span className={`w-6 h-6 shrink-0 rounded-full grid place-items-center text-xs font-bold ${RANK_CLS[rank - 1]}`}>{rank}</span>
      <span className={`tabular-nums font-display ${rank === 1 ? 'font-black text-xl text-ink-900' : 'font-bold text-ink-700'}`}>{formatClock(effort.time_s)}</span>
      <span className="text-xs text-ink-400 tabular-nums">{formatPace(effort.time_s, meters, unit)}</span>
      <span className="ms-auto text-xs text-ink-500 truncate text-end">{effort.title} · {date}</span>
    </Link>
  );
}

export default function Statistics() {
  const { t, i18n } = useTranslation();
  const { prefs, version } = useOutletContext();
  const unit = prefs.unit;
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('ytd');

  useEffect(() => {
    let alive = true;
    authFetch(`${api}/running/bests?tz=${encodeURIComponent(browserTz())}`)
      .then(async res => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (alive) { setData(body); setError(''); }
      })
      .catch(() => alive && setError(t('running.loadError')));
    return () => { alive = false; };
  }, [t, version]);

  if (error) return <div className="py-16 text-center text-red-600">{error}</div>;
  if (!data) return <div className="py-16 text-center text-ink-400">…</div>;

  const tot = data.totals[period];
  const listKey = period === 'ytd' ? 'ytd' : 'all_time';
  const PERIODS = [
    { key: 'ytd', label: t('running.stats.thisYear', { year: data.year }) },
    { key: 'all', label: t('running.allTime') },
  ];

  return (
    <div className="space-y-6">
      <div className="flex gap-1 bg-surface rounded-full shadow-card p-1 w-fit" role="group" aria-label={t('running.stats.period')}>
        {PERIODS.map(p => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPeriod(p.key)}
            aria-pressed={period === p.key}
            className={`px-4 py-1.5 text-sm font-semibold rounded-full transition ${period === p.key ? 'bg-ink-900 text-surface' : 'text-ink-500 hover:bg-ink-50'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        <Total Icon={Footprints} label={t('running.runsLabel')} value={tot.runs} />
        <Total Icon={RouteIcon} label={t('running.distance')} value={formatDistance(tot.distance_m, unit, { digits: tot.distance_m >= 100000 ? 0 : 1 })} />
        <Total Icon={Clock} label={t('running.time')} value={formatDuration(tot.duration_s)} />
        <Total Icon={Mountain} label={t('running.elevation')} value={`${tot.elevation_gain_m.toLocaleString('en-US')} m`} />
        <Total
          Icon={Trophy}
          label={t('running.longestRun')}
          value={tot.longest ? formatDistance(tot.longest.distance_m, unit, { digits: 1 }) : '–'}
          to={tot.longest ? `/running/runs/${tot.longest.activity_id}` : null}
        />
      </div>

      <Card>
        <h2 className="font-display font-bold text-lg text-ink-900">{t('running.stats.bestEfforts')}</h2>
        <p className="text-xs text-ink-500 mt-1">{t('running.stats.bestEffortsHelp')}</p>
        <ul className="mt-4 divide-y divide-ink-100">
          {data.distances.map(d => {
            const list = d[listKey];
            return (
              <li key={d.key} className="py-3 grid gap-2 sm:grid-cols-[9rem_1fr] sm:items-start">
                <div className="font-semibold text-ink-900 pt-1">{t(`running.stats.dist.${d.key}`)}</div>
                {list.length === 0 ? (
                  <div className="text-sm text-ink-400 pt-1">{t('running.stats.none')}</div>
                ) : (
                  <div className="min-w-0">
                    {list.map((e, i) => <Effort key={e.activity_id} effort={e} rank={i + 1} meters={d.meters} unit={unit} locale={locale} t={t} />)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
