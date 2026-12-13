// src/pages/running/RouteList.jsx — saved routes as cards (thumbnail, distance, elevation) + "New route".
import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Map as MapIcon, Mountain, Sparkles } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import RouteThumb from '../../components/running/RouteThumb';
import { formatDistance } from '../../utils/runFormat';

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

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display font-bold text-xl text-ink-900">{t('running.routes.title')}</h2>
        <div className="flex flex-wrap gap-2">
        <Link to="/running/routes/new?suggest=1" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border-2 border-brand-500 text-brand-600 text-sm font-semibold hover:bg-brand-50">
          <Sparkles className="w-4 h-4" aria-hidden="true" /> {t('running.suggest.tool')}
        </Link>
        <Link to="/running/routes/new" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-brand-500 text-white text-sm font-semibold shadow-pill hover:bg-brand-600">
          <Plus className="w-4 h-4" aria-hidden="true" /> {t('running.routes.new')}
        </Link>
        </div>
      </div>
      {error && <div className="p-3.5 rounded-2xl text-sm font-medium bg-red-100 text-red-700">{error}</div>}
      {routes === null && !error ? (
        <div className="py-16 text-center text-ink-400">…</div>
      ) : routes?.length === 0 ? (
        <div className="bg-surface rounded-3xl shadow-card p-10 text-center">
          <MapIcon className="w-8 h-8 mx-auto text-ink-300" aria-hidden="true" />
          <p className="mt-3 text-ink-600">{t('running.routes.empty')}</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {routes?.map(r => (
            <li key={r.id}>
              <Link to={`/running/routes/${r.id}`} className="flex gap-4 items-center bg-surface rounded-3xl shadow-card p-4 hover:shadow-pill transition">
                <RouteThumb geometry={r.geometry} className="w-20 h-20 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-ink-900 truncate">{r.name}</p>
                  <p className="text-sm text-ink-600 tabular-nums">{formatDistance(r.distance_m, prefs.unit)}</p>
                  {r.elevation_gain_m != null && (
                    <p className="text-xs text-ink-500 inline-flex items-center gap-1"><Mountain className="w-3.5 h-3.5" aria-hidden="true" /> +{r.elevation_gain_m} m</p>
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
