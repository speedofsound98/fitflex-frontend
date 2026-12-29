// src/components/running/RouteSuggestPanel.jsx — "Suggest a route" in the route builder: a start pin
// (map click or your location), a distance, Familiar / Explore / Flattest → 3 snapped routes scored
// against your own running or their climbing (utils/routeSuggest). The page draws the previews on its map and takes the chosen one.
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, LocateFixed, Loader2, Mountain, X, Ban, TriangleAlert } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { suggestRoutes, heatIndex } from '../../utils/routeSuggest';
import { closedAreasNear, areasToAvoid, spotArea } from '../../utils/closedAreas';
import { routeVia, heightProfile } from '../../utils/valhalla';
import { elevationGain } from '../../utils/routeModel';
import { smooth } from '../../utils/runStreams';
import { formatDistance, formatDuration, M_PER_MI } from '../../utils/runFormat';
import { Button } from '../ui';
import { RUN, outlineBtn } from './RunUi';

const api = import.meta.env.VITE_API_URL;
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } };

const AVOID_KEY = 'fitflex.avoidClosed';
const MODES = ['familiar', 'explore', 'flat'];

// Metres climbed along a path, smoothed like the builder's elevation (map heights are noisy).
async function climbOf(geometry, { signal } = {}) {
  const hp = await heightProfile(geometry, { signal });
  return hp.length ? elevationGain(smooth(hp.map(p => p.h), 4)) : null;
}
const readAvoid = () => { try { return localStorage.getItem(AVOID_KEY) !== 'off'; } catch { return true; } };

// markMode / onMarkMode / markPoint: "Can't pass here" — the page sends the next map click as markPoint.
// onAreas: the areas being avoided, for the map to shade.
export default function RouteSuggestPanel({ distanceKm = null, start, onStart, unit, onResults, active, onActive, onUse, onClose, markMode = false, onMarkMode, markPoint, onAreas }) {
  const { t } = useTranslation();
  const perUnit = unit === 'mi' ? M_PER_MI : 1000;
  const [profile, setProfile] = useState(null);
  const [dist, setDist] = useState(() => (distanceKm >= 1 && distanceKm <= 50 ? String(Math.round((distanceKm * 1000) / perUnit * 10) / 10) : ''));
  const [mode, setMode] = useState('familiar');
  const [busy, setBusy] = useState(null);       // { done, total } while suggesting
  const [results, setResults] = useState(null);
  const [gains, setGains] = useState({});
  const [error, setError] = useState('');
  const [avoidOn, setAvoidOn] = useState(readAvoid);
  const [areasNote, setAreasNote] = useState('');   // why closed areas weren't checked, if they weren't
  const [spots, setSpots] = useState([]);            // your "can't pass here" spots near the start
  const [spotsOk, setSpotsOk] = useState(true);      // false when the server doesn't have the feature yet
  const [spotMsg, setSpotMsg] = useState('');
  const ctrl = useRef(null);

  // Your habits: default distance, pace for the time estimate, how often you run loops.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await authFetch(`${api}/running/profile?tz=${encodeURIComponent(tz())}`);
        if (!res.ok) return;
        const { profile: p } = await res.json();
        if (!live) return;
        setProfile(p);
        if (p?.distance_m?.p50) setDist(d => d || String(Math.max(1, Math.round(p.distance_m.p50 / perUnit * 2) / 2)));
      } catch { /* suggestions still work without it */ }
    })();
    return () => { live = false; ctrl.current?.abort(); };
  }, [perUnit]);

  const target = Number(dist) * perUnit;
  const validTarget = Number.isFinite(target) && target >= 1000 && target <= 50000;

  const suggest = async () => {
    if (!start || !validTarget) return;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setError(''); setResults(null); setGains({}); onResults([]);
    setBusy({ done: 0, total: 1 });
    try {
      let heat = null;
      if (profile?.runs_with_gps) {
        const radius = Math.min(15000, Math.round(target * 0.6));
        const res = await authFetch(`${api}/running/heat?lat=${start[0]}&lng=${start[1]}&radius_m=${radius}`, { signal: c.signal });
        if (res.ok) heat = await res.json();
      }
      const radius = Math.min(15000, Math.round(target * 0.6));
      // Your own "can't pass here" spots always count; campuses etc. when the toggle is on.
      let mySpots = spots;
      if (spotsOk) {
        try {
          const res = await authFetch(`${api}/running/avoid?lat=${start[0]}&lng=${start[1]}&radius_m=${radius}`, { signal: c.signal });
          if (res.status === 404) setSpotsOk(false);
          else if (res.ok) { mySpots = (await res.json()).spots || []; setSpots(mySpots); }
        } catch { if (c.signal.aborted) return; }
      }
      let areas = [];
      setAreasNote('');
      if (avoidOn) {
        try { areas = (await closedAreasNear(start, radius, { signal: c.signal })).areas; } catch {
          if (c.signal.aborted) return;
          setAreasNote(t('running.suggest.areasUnavailable'));
        }
      }
      const avoid = areasToAvoid([...areas, ...mySpots.map(spotArea)], { start, heat: heatIndex(heat) });
      onAreas?.(avoid);
      const found = await suggestRoutes({
        start, target, mode, heat, avoid, loopShare: profile?.loop_share ?? null, route: routeVia, climbOf, signal: c.signal,
        onProgress: (done, total) => setBusy({ done, total }),
      });
      if (c.signal.aborted) return;
      setBusy(null);
      if (!found.length) { setError(t('running.suggest.none')); return; }
      setResults(found);
      onResults(found);
      onActive(0);
      // Elevation for each, one at a time (Flattest has already measured them).
      for (let i = 0; i < found.length; i++) {
        if (found[i].gain != null) { setGains(x => ({ ...x, [i]: found[i].gain })); continue; }
        try {
          const g = await climbOf(found[i].geometry, { signal: c.signal });
          setGains(x => ({ ...x, [i]: g }));
        } catch { if (c.signal.aborted) return; }
      }
    } catch {
      if (!c.signal.aborted) { setBusy(null); setError(t('running.suggest.failed')); }
    }
  };

  const cancel = () => { ctrl.current?.abort(); setBusy(null); onResults([]); onAreas?.([]); onMarkMode?.(false); onClose(); };
  const toggleAvoid = () => setAvoidOn(v => { try { localStorage.setItem(AVOID_KEY, v ? 'off' : 'on'); } catch { /* private mode */ } return !v; });

  // A map click in "Can't pass here" mode → save the spot.
  useEffect(() => {
    if (!markPoint) return;
    let live = true;
    (async () => {
      setSpotMsg('');
      try {
        const res = await authFetch(`${api}/running/avoid`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat: markPoint[0], lng: markPoint[1] }),
        });
        const data = await res.json().catch(() => ({}));
        if (!live) return;
        if (res.status === 404) { setSpotsOk(false); return; }
        if (!res.ok) throw new Error(data.error);
        setSpots(s => (s.some(x => x.id === data.spot.id) ? s : [...s, data.spot]));
        setSpotMsg(t('running.suggest.marked'));
      } catch (e) {
        if (live) setSpotMsg(e.message || t('running.saveFailed'));
      } finally {
        if (live) onMarkMode?.(false);
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per new point
  }, [markPoint]);

  const removeSpot = async (id) => {
    const res = await authFetch(`${api}/running/avoid/${id}`, { method: 'DELETE' });
    if (res.ok || res.status === 404) setSpots(s => s.filter(x => x.id !== id));
  };
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => onStart([Math.round(p.coords.latitude * 1e6) / 1e6, Math.round(p.coords.longitude * 1e6) / 1e6]),
    () => setError(t('running.routes.locateFailed')), { timeout: 8000 });

  const pace = profile?.pace_s_per_km;
  return (
    <section aria-label={t('running.suggest.title')} className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-lg text-ink-900 inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('running.suggest.title')}
        </h3>
        <button type="button" onClick={cancel} className="p-2 rounded-full text-ink-600 hover:text-ink-900 hover:bg-ink-50" aria-label={t('running.suggest.close')}>
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-xl border-2 border-ink-100 bg-ink-50 p-3 text-sm text-ink-800 flex items-center justify-between gap-2">
        <span>{start ? t('running.suggest.startSet') : t('running.suggest.pickStart')}</span>
        <button type="button" onClick={locate} className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline">
          <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" /> {t('running.suggest.here')}
        </button>
      </div>

      <div className="space-y-3">
        <label className="block">
          <span className="block text-sm font-semibold text-ink-700 mb-1.5">{t('running.suggest.distance', { unit })}</span>
          <input type="number" inputMode="decimal" min="1" max={unit === 'mi' ? 31 : 50} step="0.5" value={dist}
            onChange={(e) => setDist(e.target.value)} placeholder="5"
            className="w-full rounded-full border-2 border-ink-200 bg-surface px-4 py-2.5 text-ink-900 tabular-nums focus:outline-none focus:border-ink-900 transition-colors" />
        </label>
        <div>
          <span className="block text-sm font-semibold text-ink-700 mb-1.5">{t('running.suggest.style')}</span>
          <div role="radiogroup" aria-label={t('running.suggest.style')} className="grid grid-cols-3 gap-1 rounded-full border-2 border-ink-200 bg-surface p-1 text-xs font-bold">
            {MODES.map(m => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
                className={`rounded-full py-2 transition-colors ${mode === m ? 'bg-ink-900 text-surface' : 'text-ink-600 hover:bg-ink-50'}`}>
                {t(`running.suggest.${m}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      {mode === 'flat' && <p className="text-xs text-ink-600">{t('running.suggest.flatHint')}</p>}
      {mode !== 'flat' && profile && !profile.runs_with_gps && <p className="text-xs text-ink-600">{t('running.suggest.noHistory')}</p>}
      <label className="flex items-start gap-2.5 text-sm text-ink-700 cursor-pointer">
        <input type="checkbox" checked={avoidOn} onChange={toggleAvoid} className="mt-0.5 h-4 w-4 accent-brand-500" />
        <span>{t('running.suggest.avoidClosed')}<span className="block text-xs text-ink-600">{t('running.suggest.avoidClosedHint')}</span></span>
      </label>

      <Button onClick={suggest} disabled={!start || !validTarget || !!busy} className="w-full">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Sparkles className="w-4 h-4" aria-hidden="true" />}
        {busy ? t('running.suggest.working', { done: busy.done, total: busy.total }) : t('running.suggest.go')}
      </Button>
      {busy && (
        <div className="h-3 rounded-full border-2 border-ink-900 bg-surface overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={busy.total} aria-valuenow={busy.done}>
          <div className="h-full transition-all" style={{ width: `${Math.round(busy.done / busy.total * 100)}%`, background: RUN.bg }} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {results && (
        <ul className="space-y-2">
          {results.map((r, i) => {
            const fam = r.familiarity;
            return (
              <li key={i}>
                <button type="button" onClick={() => onActive(i)} aria-pressed={active === i}
                  className={`w-full text-start rounded-xl p-3 bg-surface transition-colors ${active === i ? 'pop-card' : 'border-2 border-ink-100 hover:border-ink-400'}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-ink-900">
                      {String.fromCharCode(65 + i)} · {t(r.kind === 'loop' ? 'running.suggest.loop' : 'running.suggest.outBack')}
                    </span>
                    <span className="font-sans font-bold text-ink-900 tabular-nums" dir="ltr">{formatDistance(r.distance, unit, { digits: 1 })}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-700 tabular-nums">
                    {fam !== null && mode !== 'flat' && (
                      <span>{mode === 'explore' ? t('running.suggest.newPct', { pct: Math.round((1 - fam) * 100) }) : t('running.suggest.knownPct', { pct: Math.round(fam * 100) })}</span>
                    )}
                    {gains[i] != null && <span className="inline-flex items-center gap-1"><Mountain className="w-3 h-3" aria-hidden="true" />{t('running.suggest.climb', { m: gains[i] })}</span>}
                    {pace && <span>≈ {formatDuration(pace * r.distance / 1000)}</span>}
                  </div>
                  {r.closedM > 30 && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                      <TriangleAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      {t('running.suggest.passesThrough', { place: r.crossed?.[0]?.name || t(`running.suggest.kind.${r.crossed?.[0]?.kind || 'private'}`) })}
                    </p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {results && active != null && results[active] && (
        <Button tone="dark" size="sm" onClick={() => onUse(results[active])} className="w-full">
          {t('running.suggest.use')}
        </Button>
      )}
      {areasNote && <p className="text-xs text-amber-800 bg-amber-50 border-2 border-amber-200 rounded-xl p-2.5">{areasNote}</p>}

      {spotsOk && (results || spots.length > 0) && (
        <div className="space-y-2 border-t border-ink-100 pt-3">
          {markMode ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <span>{t('running.suggest.markHint')}</span>
              <button type="button" onClick={() => onMarkMode?.(false)} className="shrink-0 text-xs font-semibold underline">{t('running.suggest.cancel')}</button>
            </div>
          ) : (
            <button type="button" onClick={() => { setSpotMsg(''); onMarkMode?.(true); }} className={`${outlineBtn} w-full`}>
              <Ban className="w-4 h-4" aria-hidden="true" /> {t('running.suggest.cantPass')}
            </button>
          )}
          {spotMsg && <p role="status" className="text-xs text-ink-600">{spotMsg}</p>}
          {spots.length > 0 && (
            <details className="text-xs text-ink-600">
              <summary className="cursor-pointer select-none">{t('running.suggest.yourSpots', { count: spots.length })}</summary>
              <ul className="mt-1.5 space-y-1">
                {spots.map((sp, i) => (
                  <li key={sp.id} className="flex items-center justify-between gap-2">
                    <span className="truncate" dir="auto">{sp.note || t('running.suggest.spotN', { n: i + 1 })}</span>
                    <button type="button" onClick={() => removeSpot(sp.id)} className="p-1 text-ink-500 hover:text-red-700" aria-label={t('running.suggest.removeSpot')}>
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
