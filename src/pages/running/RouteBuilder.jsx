// src/pages/running/RouteBuilder.jsx — Strava-style route builder: click the map to add waypoints, the
// route snaps to foot paths (Valhalla, from the browser), drag a waypoint to move it, click one to
// remove it. Side panel: live distance, elevation gain + profile, est. time at your average pace,
// Undo / Clear / Out & back / Loop / Snap toggle / Locate me, Save, then export to Garmin or log a run.
// Lazy-loaded (Leaflet).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Undo2, Trash2, Repeat, RotateCcw, LocateFixed, Save, Footprints, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import RouteBuilderMap from '../../components/running/RouteBuilderMap';
import RouteSuggestPanel from '../../components/running/RouteSuggestPanel';
import StreamChart from '../../components/running/StreamChart';
import GarminExportButton from './GarminExportButton';
import { inputClass } from '../../components/AuthShell';
import { formatDistance, formatDuration, toUnit } from '../../utils/runFormat';
import {
  DEFAULT_CENTER, MAX_WAYPOINTS, addWaypoint, buildGeometry, elevationGain, legKey, loopToStart, missingLegs, moveWaypoint,
  outAndBack, pathLength, removeWaypoint, seedCacheFromGeometry,
} from '../../utils/routeModel';
import { heightProfile, routeLeg } from '../../utils/valhalla';
import { smooth } from '../../utils/runStreams';

const api = import.meta.env.VITE_API_URL;
function Tool({ Icon, label, onClick, disabled, active }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={active}
      className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-xs font-semibold transition disabled:opacity-40 ${active ? 'bg-brand-500 text-white' : 'bg-ink-50 text-ink-700 hover:bg-ink-100'}`}>
      <Icon className="w-4 h-4" aria-hidden="true" /> {label}
    </button>
  );
}

export default function RouteBuilder() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { prefs, stats } = useOutletContext();
  const unit = prefs.unit;

  const [name, setName] = useState('');
  const [history, setHistory] = useState([[]]);          // undo stack of waypoint arrays
  const waypoints = history[history.length - 1];
  const [snap, setSnap] = useState(true);
  const [cache, setCacheState] = useState(() => new Map()); // legKey → snapped path
  // The routing loop reads the cache through a ref, so a leg arriving doesn't restart (and abort) it.
  const cacheRef = useRef(cache);
  const setCache = useCallback((next) => {
    setCacheState(prev => {
      const value = typeof next === 'function' ? next(prev) : next;
      cacheRef.current = value;
      return value;
    });
  }, []);
  const failed = useRef(new Set());
  const [routing, setRouting] = useState(0);
  const [snapFailed, setSnapFailed] = useState(false);
  const [profile, setProfile] = useState(null);         // [{d, h}] or null
  const [center, setCenter] = useState(null);
  const [fit, setFit] = useState(null);
  const [loadState, setLoadState] = useState(isNew ? 'ok' : 'loading');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);                 // { kind: 'error'|'info', text }
  const [savedId, setSavedId] = useState(isNew ? null : Number(id));
  const [dirty, setDirty] = useState(false);
  // "Suggest a route": a start pin + 3 previews (RouteSuggestPanel). /running/routes/new?suggest=1 opens it.
  const [params] = useSearchParams();
  const [suggesting, setSuggesting] = useState(isNew && params.get('suggest') === '1');
  const [suggestStart, setSuggestStart] = useState(null);
  const [previews, setPreviews] = useState([]);
  const [activePreview, setActivePreview] = useState(null);
  const [markMode, setMarkMode] = useState(false);     // "Can't pass here": the next map click marks a spot
  const [markPoint, setMarkPoint] = useState(null);
  const [closedAreas, setClosedAreas] = useState([]);

  const push = useCallback((next) => {
    setHistory(h => (next === h[h.length - 1] ? h : [...h.slice(-199), next]));
    setDirty(true);
  }, []);

  // Load a saved route; its stored geometry seeds the leg cache so nothing is re-routed.
  useEffect(() => {
    if (isNew) return undefined;
    let live = true;
    (async () => {
      try {
        const res = await authFetch(`${api}/running/routes/${encodeURIComponent(id)}`);
        if (res.status === 404) { if (live) setLoadState('missing'); return; }
        const data = await res.json();
        if (!res.ok) throw new Error();
        if (!live) return;
        const r = data.route;
        setName(r.name);
        setSnap(r.snap !== false);
        setCache(seedCacheFromGeometry(r.waypoints, r.geometry));
        setHistory([r.waypoints]);
        setFit(r.geometry);
        setLoadState('ok');
      } catch { if (live) setLoadState('error'); }
    })();
    return () => { live = false; };
  }, [id, isNew, setCache]);

  // New route: center on the runner (if they allow it), else a default.
  useEffect(() => {
    if (!isNew) return;
    setCenter(DEFAULT_CENTER);
    navigator.geolocation?.getCurrentPosition((p) => setCenter([p.coords.latitude, p.coords.longitude]), () => {}, { timeout: 5000 });
  }, [isNew]);

  // Route any legs we don't have yet, one at a time (be gentle with the public server).
  useEffect(() => {
    if (!snap) return undefined;
    const todo = missingLegs(waypoints, cacheRef.current, failed.current);
    if (!todo.length) return undefined;
    const ctrl = new AbortController();
    (async () => {
      setRouting(n => n + 1);
      try {
        for (const [a, b] of todo) {
          if (ctrl.signal.aborted) return;
          try {
            const path = await routeLeg(a, b, { signal: ctrl.signal });
            setCache(c => new Map(c).set(legKey(a, b), path));
          } catch (e) {
            if (ctrl.signal.aborted) return;
            failed.current.add(legKey(a, b));
            setSnapFailed(true);
            void e;
          }
        }
      } finally { setRouting(n => n - 1); }
    })();
    return () => ctrl.abort();
  }, [waypoints, snap, setCache]);

  const geometry = useMemo(() => buildGeometry(waypoints, cache), [waypoints, cache]);
  const distance = useMemo(() => pathLength(geometry), [geometry]);

  // Elevation profile, debounced; only for the settled route.
  useEffect(() => {
    if (geometry.length < 2 || routing) { if (geometry.length < 2) setProfile(null); return undefined; }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try { setProfile(await heightProfile(geometry, { signal: ctrl.signal })); } catch { if (!ctrl.signal.aborted) setProfile(null); }
    }, 900);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [geometry, routing]);
  // Map elevation data is noisy (bridges, buildings): smooth over ~350 m before counting climbs,
  // or a flat park loop reports 3-4x its real gain.
  const heights = useMemo(() => (profile?.length ? smooth(profile.map(p => p.h), 4) : null), [profile]);
  const gain = heights ? elevationGain(heights) : null;

  // Your average pace over the last 12 weeks → estimated time for this route.
  const avgPace = useMemo(() => {
    const w = stats?.weekly || [];
    const d = w.reduce((s, x) => s + x.distance_m, 0), s = w.reduce((s2, x) => s2 + x.duration_s, 0);
    return d > 1000 ? s / d : null; // s per metre
  }, [stats]);

  const add = (p) => {
    if (waypoints.length >= MAX_WAYPOINTS) { setMsg({ kind: 'error', text: t('running.routes.maxWaypoints', { max: MAX_WAYPOINTS }) }); return; }
    setMsg(null);
    push(addWaypoint(waypoints, p));
  };
  const openSuggest = () => { setSuggesting(true); setSuggestStart(waypoints[0] || null); setPreviews([]); setActivePreview(null); };
  const closeSuggest = () => { setSuggesting(false); setPreviews([]); setActivePreview(null); setMarkMode(false); setClosedAreas([]); };
  // Take a suggestion: its stops become the waypoints and its snapped legs seed the cache (no re-routing).
  const takeSuggestion = (c) => {
    setCache(prev => {
      const m = new Map(prev);
      c.legs.forEach((leg, i) => m.set(legKey(c.stops[i], c.stops[i + 1]), leg));
      return m;
    });
    setSnap(true);
    push(c.stops);
    if (!name.trim()) setName(t('running.suggest.defaultName', { dist: formatDistance(c.distance, unit, { digits: 1 }) }));
    setFit(c.geometry);
    closeSuggest();
  };
  const undo = () => { if (history.length > 1) { setHistory(h => h.slice(0, -1)); setDirty(true); } };

  const save = async () => {
    setMsg(null);
    if (!name.trim()) { setMsg({ kind: 'error', text: t('running.routes.nameRequired') }); return; }
    if (waypoints.length < 2) { setMsg({ kind: 'error', text: t('running.routes.needTwo') }); return; }
    setSaving(true);
    try {
      const body = { name: name.trim(), waypoints, geometry, snap, ...(gain != null ? { elevation_gain_m: gain } : {}) };
      const res = await authFetch(savedId ? `${api}/running/routes/${savedId}` : `${api}/running/routes`, {
        method: savedId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('running.saveFailed'));
      setDirty(false);
      setMsg({ kind: 'info', text: t('running.routes.saved') });
      if (!savedId) { setSavedId(data.route.id); navigate(`/running/routes/${data.route.id}`, { replace: true }); }
    } catch (e) {
      setMsg({ kind: 'error', text: e.message });
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!savedId || !window.confirm(t('running.routes.deleteConfirm', { name }))) return;
    const res = await authFetch(`${api}/running/routes/${savedId}`, { method: 'DELETE' });
    if (res.ok) navigate('/running/routes');
  };

  if (loadState !== 'ok') {
    return (
      <div className="space-y-4">
        <Link to="/running/routes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600"><ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('running.routes.back')}</Link>
        <div className="bg-surface rounded-3xl shadow-card p-10 text-center text-ink-600">
          {loadState === 'loading' ? '…' : loadState === 'missing' ? t('running.routes.notFound') : t('running.loadError')}
        </div>
      </div>
    );
  }

  const profileX = profile?.map(p => toUnit(p.d, unit));
  const profileY = heights;

  return (
    <div className="space-y-4">
      <Link to="/running/routes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {t('running.routes.back')}
      </Link>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative bg-surface rounded-3xl shadow-card p-2 min-w-0">
          <div className="relative z-0 h-[60vh] min-h-[380px] lg:h-[calc(100vh-15rem)] overflow-hidden rounded-2xl">
            <RouteBuilderMap center={center} fit={fit}
              geometry={suggesting && previews.length ? [] : geometry} waypoints={suggesting ? [] : waypoints}
              onAdd={suggesting ? (p) => (markMode ? setMarkPoint(p) : setSuggestStart(p)) : add}
              previews={suggesting ? previews.map(r => r.geometry) : []} activePreview={activePreview} onPreviewClick={setActivePreview}
              startPin={suggesting ? suggestStart : null} closedAreas={suggesting ? closedAreas : []}
              onMove={(i, p) => push(moveWaypoint(waypoints, i, p))} onRemove={(i) => push(removeWaypoint(waypoints, i))}
              waypointTitle={t('running.routes.waypointHint')} />
          </div>
          {(suggesting ? !suggestStart : waypoints.length === 0) && (
            <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center z-10">
              <span className="rounded-full bg-ink-900/85 text-white text-sm px-4 py-2 shadow">{t(suggesting ? 'running.suggest.pickStart' : 'running.routes.clickHint')}</span>
            </div>
          )}
          {routing > 0 && (
            <span className="absolute top-5 end-5 z-10 inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink-600 shadow">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> {t('running.routes.routing')}
            </span>
          )}
        </div>

        <aside className="bg-surface rounded-3xl shadow-card p-5 space-y-5 min-w-0">
          {suggesting ? (
            <RouteSuggestPanel start={suggestStart} onStart={(p) => { setSuggestStart(p); setCenter(p); }} unit={unit}
              onResults={(r) => { setPreviews(r); if (r.length) setFit(r.flatMap(x => x.geometry)); }}
              active={activePreview} onActive={setActivePreview} onUse={takeSuggestion} onClose={closeSuggest}
              markMode={markMode} onMarkMode={setMarkMode} markPoint={markPoint} onAreas={setClosedAreas} />
          ) : (<>
          <div>
            <label htmlFor="route-name" className="block text-xs font-semibold text-ink-500 uppercase tracking-wide mb-1.5">{t('running.routes.name')}</label>
            <input id="route-name" value={name} maxLength={120} onChange={(e) => { setName(e.target.value); setDirty(true); }} className={inputClass} placeholder={t('running.routes.namePlaceholder')} />
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div><div className="text-xs text-ink-500">{t('running.distance')}</div><div className="font-display font-black text-xl text-ink-900 tabular-nums">{formatDistance(distance, unit, { digits: 2 })}</div></div>
            <div><div className="text-xs text-ink-500">{t('running.elevation')}</div><div className="font-display font-black text-xl text-ink-900 tabular-nums">{gain != null ? `${gain} m` : '–'}</div></div>
            <div><div className="text-xs text-ink-500">{t('running.routes.estTime')}</div><div className="font-display font-black text-xl text-ink-900 tabular-nums">{avgPace && distance ? formatDuration(avgPace * distance) : '–'}</div></div>
          </div>
          <p className="text-xs text-ink-400 -mt-3 text-center">{t('running.routes.waypoints', { count: waypoints.length })}</p>

          <button type="button" onClick={openSuggest}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-brand-500 text-brand-600 py-2.5 text-sm font-semibold hover:bg-brand-50">
            <Sparkles className="w-4 h-4" aria-hidden="true" /> {t('running.suggest.tool')}
          </button>
          <div className="grid grid-cols-3 gap-2">
            <Tool Icon={Undo2} label={t('running.routes.undo')} onClick={undo} disabled={history.length <= 1} />
            <Tool Icon={Trash2} label={t('running.routes.clear')} onClick={() => push([])} disabled={!waypoints.length} />
            <Tool Icon={Repeat} label={t('running.routes.outBack')} onClick={() => push(outAndBack(waypoints))} disabled={waypoints.length < 2} />
            <Tool Icon={RotateCcw} label={t('running.routes.loop')} onClick={() => push(loopToStart(waypoints))} disabled={waypoints.length < 2} />
            <Tool Icon={Footprints} label={t('running.routes.snap')} onClick={() => { setSnap(s => !s); setDirty(true); }} active={snap} />
            <Tool Icon={LocateFixed} label={t('running.routes.locate')} onClick={() => navigator.geolocation?.getCurrentPosition((p) => setCenter([p.coords.latitude, p.coords.longitude]), () => setMsg({ kind: 'error', text: t('running.routes.locateFailed') }))} />
          </div>

          {snapFailed && snap && (
            <p className="text-xs text-amber-700 bg-amber-50 rounded-xl p-2.5">{t('running.routes.snapFailed')}</p>
          )}

          {profileX && profileX.length >= 2 && (
            <StreamChart title={t('running.run.elevChart')} x={profileX} y={profileY} format={v => `${Math.round(v)} m`} color="#64748b" xLabel={unit} minSpan={20} summary={gain != null ? `+${gain} m` : ''} />
          )}

          {msg && (
            <p role={msg.kind === 'error' ? 'alert' : 'status'} className={`text-sm flex items-center gap-2 ${msg.kind === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>
              {msg.kind === 'error' && <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />} {msg.text}
            </p>
          )}

          <button type="button" onClick={save} disabled={saving || (!dirty && !!savedId)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand-500 text-white py-3 font-semibold shadow-pill hover:bg-brand-600 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Save className="w-4 h-4" aria-hidden="true" />}
            {savedId ? t('running.routes.saveChanges') : t('running.routes.save')}
          </button>

          {savedId && !dirty && (
            <div className="space-y-2">
              <Link to={`/running/log?route=${savedId}`} className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-ink-900 text-surface py-2.5 text-sm font-semibold hover:bg-ink-800">
                <Footprints className="w-4 h-4" aria-hidden="true" /> {t('running.routes.logOnRoute')}
              </Link>
              <GarminExportButton routeId={savedId} routeName={name} className="w-full justify-center" />
              <button type="button" onClick={remove} className="w-full text-sm font-semibold text-ink-400 hover:text-red-600 py-1.5">{t('running.routes.delete')}</button>
            </div>
          )}
          </>)}
        </aside>
      </div>
    </div>
  );
}
