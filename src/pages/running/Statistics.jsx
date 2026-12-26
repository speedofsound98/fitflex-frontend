// src/pages/running/Statistics.jsx — /running/statistics: Strava-style statistics. Totals and the
// top 3 best efforts per distance (400 m … marathon), this year or all time; every effort opens
// its run. The fastest one is the PR (a sticker). No runs at all → an empty state with a way to log one.
import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Footprints, Clock, Mountain, Trophy, Route as RouteIcon } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { browserTz, formatClock, formatDistance, formatDuration, formatPace } from '../../utils/runFormat';
import { Button, EmptyState, Tag } from '../../components/ui';
import { RunArt } from '../home/Illustrations';
import { Panel, Stat, RUN } from '../../components/running/RunUi';

const api = import.meta.env.VITE_API_URL;

// 1st, 2nd, 3rd: the first one large (the PR, on the Road Runner colour), the others smaller.
const RANK_CLS = ['', 'bg-ink-100 text-ink-800', 'bg-surface text-ink-700'];

function Effort({ effort, rank, meters, unit, locale, t }) {
  const date = new Date(effort.started_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <Link
      to={`/running/runs/${effort.activity_id}`}
      className="flex items-center gap-3 rounded-xl px-2 py-1.5 -mx-2 hover:bg-ink-50 transition-colors min-w-0"
      aria-label={t('running.stats.openRun', { rank, title: effort.title })}
    >
      <span className={`w-6 h-6 shrink-0 rounded-full border-[1.5px] border-ink-900 grid place-items-center text-xs font-bold ${RANK_CLS[rank - 1]}`}
        style={rank === 1 ? { background: RUN.bg, color: RUN.fg, borderColor: '#15202b' } : undefined}>{rank}</span>
      <span className={`tabular-nums font-sans font-bold ${rank === 1 ? 'text-xl text-ink-900' : 'text-ink-700'}`} dir="ltr">{formatClock(effort.time_s)}</span>
      {rank === 1 && <Tag tone="orange" icon={Trophy}>{t('running.stats.pr')}</Tag>}
      <span className="text-xs text-ink-500 tabular-nums" dir="ltr">{formatPace(effort.time_s, meters, unit)}</span>
      <span className="ms-auto text-xs text-ink-500 truncate text-end"><bdi>{effort.title}</bdi> · {date}</span>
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

  if (error) return <div role="alert" className="py-16 text-center text-red-700">{error}</div>;
  if (!data) return <div className="py-16 text-center text-ink-500" aria-busy="true">…</div>;
  if (!data.totals.all.runs) {
    return (
      <Panel>
        <EmptyState Art={RunArt} title={t('running.stats.emptyTitle')} body={t('running.stats.emptyBody')}
          action={<Button to="/running/log">{t('running.tabLog')}</Button>} />
      </Panel>
    );
  }

  const tot = data.totals[period];
  const listKey = period === 'ytd' ? 'ytd' : 'all_time';
  const PERIODS = [
    { key: 'ytd', label: t('running.stats.thisYear', { year: data.year }) },
    { key: 'all', label: t('running.allTime') },
  ];

  return (
    <div className="space-y-6">
      <div className="flex gap-1 bg-surface rounded-full border-2 border-ink-200 p-1 w-fit" role="group" aria-label={t('running.stats.period')}>
        {PERIODS.map(p => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPeriod(p.key)}
            aria-pressed={period === p.key}
            className={`px-4 py-1.5 text-sm font-bold rounded-full transition-colors ${period === p.key ? 'bg-ink-900 text-surface' : 'text-ink-600 hover:bg-ink-50'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        <Stat Icon={Footprints} label={t('running.runsLabel')} value={tot.runs} />
        <Stat Icon={RouteIcon} label={t('running.distance')} value={formatDistance(tot.distance_m, unit, { digits: tot.distance_m >= 100000 ? 0 : 1 })} />
        <Stat Icon={Clock} label={t('running.time')} value={formatDuration(tot.duration_s)} />
        <Stat Icon={Mountain} label={t('running.elevation')} value={`${tot.elevation_gain_m.toLocaleString('en-US')} m`} />
        <Stat
          Icon={Trophy}
          label={t('running.longestRun')}
          value={tot.longest ? formatDistance(tot.longest.distance_m, unit, { digits: 1 }) : '–'}
          to={tot.longest ? `/running/runs/${tot.longest.activity_id}` : null}
        />
      </div>

      <Panel>
        <h2 className="font-bold text-lg text-ink-900">{t('running.stats.bestEfforts')}</h2>
        <p className="text-sm text-ink-500 mt-1">{t('running.stats.bestEffortsHelp')}</p>
        <ul className="mt-4 divide-y divide-ink-100">
          {data.distances.map(d => {
            const list = d[listKey];
            return (
              <li key={d.key} className="py-3 grid gap-2 sm:grid-cols-[9rem_1fr] sm:items-start">
                <div className="font-bold text-ink-900 pt-1">{t(`running.stats.dist.${d.key}`)}</div>
                {list.length === 0 ? (
                  <div className="text-sm text-ink-500 pt-1">{t('running.stats.none')}</div>
                ) : (
                  <div className="min-w-0">
                    {list.map((e, i) => <Effort key={e.activity_id} effort={e} rank={i + 1} meters={d.meters} unit={unit} locale={locale} t={t} />)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
