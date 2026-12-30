// src/pages/running/RunningLayout.jsx — shell for /running: the section's poster title on a band in the
// Road Runner colours (the one page title for every running page), the km/mi switch, sticker tabs, and
// the shared stats/prefs every tab reads from the outlet context.
import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrendingUp, CalendarDays, Plus, Watch, Users, Map as MapIcon, Medal } from 'lucide-react';
import Navbar from '../../components/NavBar';
import { SiteFooter } from '../../components/ui';
import authFetch from '../../utils/authFetch';
import usePageTitle from '../../hooks/usePageTitle';
import { RunArt } from '../home/Illustrations';
import Invites from '../../components/running/Invites';
import { RUN } from '../../components/running/RunUi';
import { browserTz } from '../../utils/runFormat';

const api = import.meta.env.VITE_API_URL;

export default function RunningLayout() {
  const { t } = useTranslation();
  usePageTitle(t('nav.running'));
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0); // bumps when runs change so children refetch

  const loadStats = useCallback(async () => {
    try {
      const res = await authFetch(`${api}/running/stats?weeks=12&tz=${encodeURIComponent(browserTz())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setStats(data);
      setError('');
    } catch {
      setError(t('running.loadError'));
    }
  }, [t]);

  useEffect(() => { loadStats(); }, [loadStats, version]);

  const refresh = useCallback(() => setVersion(v => v + 1), []);

  const savePrefs = useCallback(async (patch) => {
    const res = await authFetch(`${api}/running/prefs`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed');
    setStats(s => (s ? { ...s, prefs: data.prefs } : s));
    return data.prefs;
  }, []);

  const prefs = stats?.prefs || { unit: 'km', weekly_goal_km: null, visibility: 'private' };

  const TABS = [
    { to: '/running', label: t('running.tabProgress'), Icon: TrendingUp, end: true },
    { to: '/running/plan', label: t('running.plan.tab'), Icon: CalendarDays },
    { to: '/running/statistics', label: t('running.stats.tab'), Icon: Medal },
    { to: '/running/routes', label: t('running.routes.tab'), Icon: MapIcon },
    { to: '/running/log', label: t('running.tabLog'), Icon: Plus },
    { to: '/running/devices', label: t('running.garmin.devices'), Icon: Watch },
    { to: '/running/people', label: t('running.share.tab'), Icon: Users },
  ];
  const tabCls = ({ isActive }) =>
    `inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-full border-2 transition-colors whitespace-nowrap ${
      isActive ? 'border-ink-900' : 'border-transparent text-ink-600 hover:border-ink-200 hover:text-ink-900'
    }`;
  const tabStyle = ({ isActive }) => (isActive ? { background: RUN.bg, color: RUN.fg, borderColor: '#15202b' } : undefined);

  return (
    <>
    <div className="min-h-screen bg-paper">
      <Navbar />
      <div className="pt-20 pb-16 sm:pt-28 px-4 max-w-6xl mx-auto">
        {/* the section's band: fixed colours (allowed to stay light in dark mode) */}
        <header className="mb-5 flex items-stretch overflow-hidden rounded-2xl border-2"
          style={{ background: RUN.bg, color: RUN.fg, borderColor: '#15202b' }}>
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-4 min-[360px]:px-5 sm:block sm:px-8 sm:py-8">
            <h1 className="page-title max-[359px]:!text-4xl" style={{ color: RUN.fg, '--title-shadow': RUN.shadow }}>{t('running.title')}</h1>
            <p className="mt-2 hidden max-w-md font-semibold sm:block">{t('running.subtitle')}</p>
            <div className="inline-flex shrink-0 gap-1 sm:mt-4 rounded-full border-2 p-1" style={{ borderColor: RUN.fg, background: RUN.shadow }} role="group" aria-label={t('running.units')}>
              {['km', 'mi'].map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => savePrefs({ unit: u }).catch(() => {})}
                  aria-pressed={prefs.unit === u}
                  className="min-w-11 px-3.5 py-1.5 text-sm font-bold rounded-full transition-colors"
                  style={prefs.unit === u ? { background: RUN.fg, color: RUN.shadow } : { color: RUN.fg }}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
          {/* the Road Runner's dawn city, decorative; mirrored in Hebrew so the runner runs forward */}
          <div className="hidden w-72 shrink-0 self-end overflow-hidden md:block lg:w-96" aria-hidden="true">
            <RunArt className="block h-auto w-full rtl:-scale-x-100" />
          </div>
        </header>

        <nav className="flex gap-1.5 mb-6 max-w-full overflow-x-auto py-1" aria-label={t('running.title')}>
          {TABS.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={tabCls} style={tabStyle}>
              <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </nav>

        {error && <div role="alert" className="mb-6 p-3.5 rounded-2xl text-sm font-medium bg-red-100 text-red-700 border-2 border-red-200">{error}</div>}

        <Invites unit={prefs.unit} onChange={refresh} />

        <Outlet context={{ stats, prefs, refresh, savePrefs, version }} />
      </div>
    </div>
    <SiteFooter />
    </>
  );
}
