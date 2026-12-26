// src/pages/running/RouteList.jsx — saved routes as cards (thumbnail, distance, elevation) + "New route"
// and "Suggest a route". No routes yet → an empty state with the same two ways forward.
import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Mountain, Sparkles } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import RouteThumb from '../../components/running/RouteThumb';
import { formatDistance } from '../../utils/runFormat';
import { Button, EmptyState } from '../../components/ui';
import { RunArt } from '../home/Illustrations';
import { Panel, outlineBtn } from '../../components/running/RunUi';

const api = import.meta.env.VITE_API_URL;

export default function RouteList() {
  const { t } = useTranslation();
  const { prefs } = useOutletContext();
  const [routes, setRoutes] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await authFetch(`${api}/running/routes`);
        const data = await res.json();
        if (!res.ok) throw new Error();
        if (live) setRoutes(data.routes || []);
      } catch { if (live) setError(t('running.loadError')); }
    })();
    return () => { live = false; };
  }, [t]);

  const actions = (
    <>
      <Link to="/running/routes/new?suggest=1" className={outlineBtn}>
        <Sparkles className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('running.suggest.tool')}
      </Link>
      <Button to="/running/routes/new" size="sm" arrow={false}>
        <Plus className="w-4 h-4" aria-hidden="true" /> {t('running.routes.new')}
      </Button>
    </>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-xl text-ink-900">{t('running.routes.title')}</h2>
        {routes?.length !== 0 && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {error && <div role="alert" className="p-3.5 rounded-2xl text-sm font-medium bg-red-100 text-red-700">{error}</div>}
      {routes === null && !error ? (
        <div className="py-16 text-center text-ink-500" aria-busy="true">…</div>
      ) : routes?.length === 0 ? (
        <Panel>
          <EmptyState Art={RunArt} title={t('running.routes.emptyTitle')} body={t('running.routes.emptyBody')}
            action={<div className="flex flex-wrap justify-center gap-3">{actions}</div>} />
        </Panel>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {routes?.map(r => (
            <li key={r.id}>
              <Link to={`/running/routes/${r.id}`} className="pop-card flex gap-4 items-center bg-surface rounded-2xl p-4">
                <RouteThumb geometry={r.geometry} className="w-20 h-20 shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-ink-900 truncate" dir="auto">{r.name}</p>
                  <p className="text-sm font-bold text-ink-800 tabular-nums" dir="ltr">{formatDistance(r.distance_m, prefs.unit)}</p>
                  {r.elevation_gain_m != null && (
                    <p className="text-xs text-ink-600 inline-flex items-center gap-1 tabular-nums"><Mountain className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" /> <span dir="ltr">+{r.elevation_gain_m} m</span></p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
