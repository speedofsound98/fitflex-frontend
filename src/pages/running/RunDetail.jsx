// src/pages/running/RunDetail.jsx — one run: map, headline stats, charts over distance (pace, heart
// rate, elevation, cadence, power) with a shared hover that also moves a marker on the map, splits per
// km/mi, device laps, and every other metric the file carried. Lazy-loaded (Leaflet is heavy).
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, Trash2, Watch, Map as MapIcon, Loader2 } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import RunMap from '../../components/running/RunMap';
import EditRun from '../../components/running/EditRun';
import RunTogether from '../../components/running/RunTogether';
import StreamChart from '../../components/running/StreamChart';
import { formatClock, formatDistance, formatDuration, formatPace, formatPacePerKm, toUnit } from '../../utils/runFormat';
import { computeSplits, distanceAxis, paceSeries, smooth } from '../../utils/runStreams';
import { simplifyToWaypoints } from '../../utils/routeModel';
import { Button, EmptyState, Tag } from '../../components/ui';
import { Panel, BackLink, outlineBtn } from '../../components/running/RunUi';

const api = import.meta.env.VITE_API_URL;

const Card = Panel;

function Big({ label, value }) {
  return (
    <div>
      <div className="text-sm font-semibold text-ink-600">{label}</div>
      <div className="mt-1 font-sans font-bold text-2xl sm:text-3xl text-ink-900 tabular-nums"><span dir="ltr">{value}</span></div>
    </div>
  );
}

const paceClock = (s) => (s ? formatClock(s) : '–');

export default function RunDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { prefs, refresh } = useOutletContext();
  const unit = prefs.unit;
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const [run, setRun] = useState(null);
  const [state, setState] = useState('loading');
  const [hover, setHover] = useState(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let live = true;
    setState('loading');
    (async () => {
      try {
        const res = await authFetch(`${api}/running/activities/${encodeURIComponent(id)}`);
        if (!live) return;
        if (res.status === 404) { setState('missing'); return; }
        const body = await res.json();
        if (!live) return;
        if (!res.ok) throw new Error();
        setRun(body.activity); setState('ok');
      } catch { if (live) setState('error'); }
    })();
    return () => { live = false; };
  }, [id]);

  const st = run?.details?.streams;
  const x = useMemo(() => distanceAxis(st?.d, unit), [st, unit]);
  const pace = useMemo(() => paceSeries(st?.spd, unit), [st, unit]);
  const splits = useMemo(() => computeSplits(st, unit), [st, unit]);

  // Save this run's track as a route (editable in the builder) and link the run to it.
  const [savingRoute, setSavingRoute] = useState(false);
  const [routeError, setRouteError] = useState('');
  const saveAsRoute = async () => {
    setSavingRoute(true); setRouteError('');
    try {
      const geometry = run.geometry;
      const res = await authFetch(`${api}/running/routes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: run.title, waypoints: simplifyToWaypoints(geometry), geometry, snap: true,
          ...(run.elevation_gain_m != null ? { elevation_gain_m: run.elevation_gain_m } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('running.saveFailed'));
      await authFetch(`${api}/running/activities/${run.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ route_id: data.route.id }),
      });
      navigate(`/running/routes/${data.route.id}`);
    } catch (e) {
      setRouteError(e.message || t('running.saveFailed'));
      setSavingRoute(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t('running.deleteConfirm', { title: run.title }))) return;
    const res = await authFetch(`${api}/running/activities/${run.id}`, { method: 'DELETE' });
    if (res.ok) { refresh?.(); navigate('/running'); }
  };

  const back = <BackLink to="/running">{t('running.run.back')}</BackLink>;
  if (state === 'loading') return <div className="py-16 text-center text-ink-500" aria-busy="true">…</div>;
  if (state !== 'ok') {
    return (
      <div className="space-y-4">{back}
        <Card>
          <EmptyState title={state === 'missing' ? t('running.run.notFound') : t('running.loadError')}
            action={<Button to="/running" tone="light" arrow={false}>{t('running.run.back')}</Button>} />
        </Card>
      </div>
    );
  }

  const s = run.summary || {};
  const laps = run.details?.laps || [];
  const hoverLatLng = hover != null && st?.lat?.[hover] != null && st?.lng?.[hover] != null ? [st.lat[hover], st.lng[hover]] : null;
  const xl = unit;
  const charts = x ? [
    pace && { key: 'pace', title: t('running.run.paceChart', { unit }), y: pace, format: paceClock, invert: true, summary: formatPace(run.duration_s, run.distance_m, unit), minSpan: 60 },
    st.hr && { key: 'hr', title: t('running.run.hrChart'), y: st.hr, format: v => `${Math.round(v)}`, color: '#dc2626', summary: s.avg_hr ? t('running.run.avgBpm', { v: s.avg_hr }) : '', minSpan: 30 },
    st.alt && { key: 'alt', title: t('running.run.elevChart'), y: st.alt, format: v => `${Math.round(v)} m`, color: '#64748b', summary: run.elevation_gain_m != null ? `+${run.elevation_gain_m} m` : '', minSpan: 20 },
    st.cad && { key: 'cad', title: t('running.run.cadChart'), y: smooth(st.cad), minSpan: 30, format: v => `${Math.round(v)}`, color: '#7c3aed', summary: s.avg_cadence ? t('running.run.avgSpm', { v: s.avg_cadence }) : '' },
    st.pwr && { key: 'pwr', title: t('running.run.powerChart'), y: smooth(st.pwr), minSpan: 80, format: v => `${Math.round(v)} W`, color: '#0891b2', summary: s.avg_power ? `${s.avg_power} W` : '' },
  ].filter(Boolean) : [];

  // Everything else the file carried, only rows that exist.
  const more = [
    [t('running.run.elapsed'), s.elapsed_s && formatDuration(s.elapsed_s)],
    [t('running.run.maxHr'), s.max_hr && `${s.max_hr} bpm`],
    [t('running.run.minHr'), s.min_hr && `${s.min_hr} bpm`],
    [t('running.run.bestPace'), s.max_speed && formatPacePerKm(1000 / s.max_speed, unit)],
    [t('running.run.maxCadence'), s.max_cadence && `${s.max_cadence} spm`],
    [t('running.run.maxPower'), s.max_power && `${s.max_power} W`],
    [t('running.run.normPower'), s.normalized_power && `${s.normalized_power} W`],
    [t('running.run.elevLoss'), s.elevation_loss_m != null && `-${s.elevation_loss_m} m`],
    [t('running.run.altRange'), s.min_alt_m != null && s.max_alt_m != null && `${Math.round(s.min_alt_m)}–${Math.round(s.max_alt_m)} m`],
    [t('running.run.temp'), s.avg_temp_c != null && `${s.avg_temp_c}°C`],
    [t('running.run.teAerobic'), s.training_effect != null && s.training_effect.toFixed(1)],
    [t('running.run.teAnaerobic'), s.anaerobic_effect != null && s.anaerobic_effect.toFixed(1)],
    [t('running.run.vertOsc'), s.avg_vertical_oscillation_mm && `${s.avg_vertical_oscillation_mm} mm`],
    [t('running.run.gct'), s.avg_ground_contact_ms && `${s.avg_ground_contact_ms} ms`],
    [t('running.run.stride'), s.avg_stride_m && `${s.avg_stride_m.toFixed(2)} m`],
    [t('running.run.vertRatio'), s.avg_vertical_ratio && `${s.avg_vertical_ratio}%`],
    [t('running.run.gctBalance'), s.avg_gct_balance && `${s.avg_gct_balance}% L`],
  ].filter(([, v]) => v);

  const fastest = splits.length ? Math.min(...splits.map(p => p.pace_s)) : 0;
  const slowest = splits.length ? Math.max(...splits.map(p => p.pace_s)) : 0;

  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 dir="auto" className="font-bold text-2xl sm:text-3xl text-ink-900 break-words">{run.title}</h2>
          <p className="text-sm text-ink-500 mt-1">
            {new Date(run.started_at).toLocaleString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </p>
          {(run.details?.device || run.format) && (
            <p className="mt-2">
              <Tag tone="cream" icon={Watch}>
                <bdi>{[run.details?.device, run.format && run.format.toUpperCase()].filter(Boolean).join(' · ')}</bdi>
              </Tag>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {run.route_id ? (
            <Link to={`/running/routes/${run.route_id}`} className={outlineBtn}>
              <MapIcon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <bdi>{run.route_name ? t('running.onRoute', { name: run.route_name }) : t('running.run.openRoute')}</bdi>
            </Link>
          ) : run.geometry?.length >= 2 ? (
            <button type="button" onClick={saveAsRoute} disabled={savingRoute} className={outlineBtn}>
              {savingRoute ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <MapIcon className="w-4 h-4" aria-hidden="true" />} {t('running.run.saveRoute')}
            </button>
          ) : null}
          {!run.details && !editing && (
            <button type="button" onClick={() => setEditing(true)} className={outlineBtn}>
              <Pencil className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('running.together.editRun')}
            </button>
          )}
          <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold text-ink-600 hover:text-red-700 hover:bg-red-50">
            <Trash2 className="w-4 h-4" aria-hidden="true" /> {t('running.delete')}
          </button>
        </div>
      </div>
      {routeError && <p role="alert" className="text-sm text-red-700">{routeError}</p>}

      <Card>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
          <Big label={t('running.distance')} value={formatDistance(run.distance_m, unit)} />
          <Big label={t('running.run.moving')} value={formatDuration(run.duration_s)} />
          <Big label={t('running.pace')} value={formatPace(run.duration_s, run.distance_m, unit)} />
          <Big label={t('running.elevation')} value={run.elevation_gain_m != null ? `${run.elevation_gain_m} m` : '–'} />
          {s.avg_hr ? <Big label={t('running.run.avgHr')} value={`${s.avg_hr}`} /> : null}
          {s.calories ? <Big label={t('running.run.calories')} value={`${s.calories}`} /> : null}
        </div>
        {editing && <EditRun run={run} unit={unit} onClose={() => setEditing(false)} onSaved={(a) => { setRun(a); setEditing(false); refresh?.(); }} />}
        {run.notes && <p dir="auto" className="mt-5 max-w-prose text-ink-700 whitespace-pre-wrap">{run.notes}</p>}
      </Card>

      <RunTogether key={run.id} runId={run.id} unit={unit} />

      {run.geometry?.length >= 2 && (
        <Card className="!p-1.5 !border-ink-900">
          <RunMap points={run.geometry} highlight={hoverLatLng} className="h-72 sm:h-96" label={t('running.run.mapLabel')} />
        </Card>
      )}

      {charts.length > 0 && (
        <Card className="space-y-6">
          {charts.map(c => (
            <StreamChart key={c.key} title={c.title} x={x} y={c.y} format={c.format} invert={c.invert} color={c.color} minSpan={c.minSpan}
              summary={c.summary} hover={hover} onHover={setHover} xLabel={xl} />
          ))}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {splits.length > 0 && (
          <Card>
            <h3 className="font-bold text-lg text-ink-900 mb-3">{t('running.run.splits', { unit })}</h3>
            <table className="w-full text-sm tabular-nums">
              <thead><tr className="text-xs text-ink-600 text-start">
                <th className="py-1.5 text-start font-semibold">{unit.toUpperCase()}</th>
                <th className="py-1.5 text-start font-semibold">{t('running.pace')}</th>
                <th className="py-1.5 w-2/5" aria-hidden="true" />
                <th className="py-1.5 text-end font-semibold">{t('running.run.elevShort')}</th>
                {splits.some(p => p.hr) && <th className="py-1.5 text-end font-semibold">{t('running.run.hrShort')}</th>}
              </tr></thead>
              <tbody className="divide-y divide-ink-100">
                {splits.map(p => {
                  const partial = p.distance_m < (unit === 'mi' ? 1609 : 999);
                  const w = slowest > fastest ? 35 + 65 * ((slowest - p.pace_s) / (slowest - fastest)) : 100;
                  return (
                    <tr key={p.n}>
                      <td className="py-2 text-ink-600">{partial ? toUnit(p.distance_m, unit).toFixed(2) : p.n}</td>
                      <td className="py-2 font-semibold text-ink-900">{paceClock(p.pace_s)}</td>
                      <td className="py-2"><div className="h-2.5 rounded-full bg-brand-500/80" style={{ width: `${w}%` }} /></td>
                      <td className="py-2 text-end text-ink-600">{p.elev != null ? `${p.elev > 0 ? '+' : ''}${p.elev}` : '–'}</td>
                      {splits.some(q => q.hr) && <td className="py-2 text-end text-ink-600">{p.hr ?? '–'}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}

        {more.length > 0 && (
          <Card>
            <h3 className="font-bold text-lg text-ink-900 mb-3">{t('running.run.more')}</h3>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {more.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-ink-100 pb-2">
                  <dt className="text-ink-500">{k}</dt><dd className="font-semibold text-ink-900 tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        )}
      </div>

      {laps.length >= 2 && (
        <Card>
          <h3 className="font-bold text-lg text-ink-900 mb-3">{t('running.run.laps')}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums min-w-[28rem]">
              <thead><tr className="text-xs text-ink-600">
                <th className="py-1.5 text-start font-semibold">#</th>
                <th className="py-1.5 text-start font-semibold">{t('running.distance')}</th>
                <th className="py-1.5 text-start font-semibold">{t('running.time')}</th>
                <th className="py-1.5 text-start font-semibold">{t('running.pace')}</th>
                <th className="py-1.5 text-end font-semibold">{t('running.run.hrShort')}</th>
                <th className="py-1.5 text-end font-semibold">{t('running.run.cadShort')}</th>
              </tr></thead>
              <tbody className="divide-y divide-ink-100">
                {laps.map((l, i) => (
                  <tr key={i}>
                    <td className="py-2 text-ink-600">{i + 1}</td>
                    <td className="py-2">{formatDistance(l.distance_m, unit, { digits: 2 })}</td>
                    <td className="py-2">{formatClock(l.duration_s)}</td>
                    <td className="py-2 font-semibold text-ink-900">{formatPace(l.duration_s, l.distance_m, unit)}</td>
                    <td className="py-2 text-end">{l.avg_hr ?? '–'}</td>
                    <td className="py-2 text-end">{l.avg_cadence ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!run.details && <p className="text-sm text-ink-500">{t('running.run.manualHint')}</p>}
    </div>
  );
}
