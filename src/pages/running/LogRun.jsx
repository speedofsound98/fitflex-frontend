// src/pages/running/LogRun.jsx — /running/log: manual run entry (route picker arrives in phase 3)
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { inputClass } from '../../components/AuthShell';
import { Button, Tag } from '../../components/ui';
import { labelClass, outlineBtn } from '../../components/running/RunUi';
import { M_PER_MI, browserTz, formatPace, localDateTimeInput, parseClock } from '../../utils/runFormat';

const api = import.meta.env.VITE_API_URL;

export default function LogRun() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { prefs, refresh } = useOutletContext();
  const unit = prefs.unit;
  const [form, setForm] = useState({
    title: '', started_at: localDateTimeInput(), distance: '', duration: '', elevation: '', notes: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // "Log a run on this route" (from the route builder): ?route=<id> pre-fills the distance.
  const [params] = useSearchParams();
  const routeParam = params.get('route');
  const [route, setRoute] = useState(null);
  useEffect(() => {
    if (!routeParam || !/^\d{1,9}$/.test(routeParam)) return undefined;
    let live = true;
    (async () => {
      try {
        const res = await authFetch(`${api}/running/routes/${routeParam}`);
        if (!res.ok) return;
        const { route: r } = await res.json();
        if (!live || !r) return;
        setRoute(r);
        setForm(f => (f.distance ? f : { ...f, distance: (r.distance_m / (unit === 'mi' ? M_PER_MI : 1000)).toFixed(2) }));
      } catch { /* the form still works without it */ }
    })();
    return () => { live = false; };
  }, [routeParam, unit]);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const distanceM = Math.round(Number(form.distance) * (unit === 'mi' ? M_PER_MI : 1000));
  const durationS = parseClock(form.duration);
  const pace = useMemo(
    () => (distanceM > 0 && durationS > 0 ? formatPace(durationS, distanceM, unit) : '–'),
    [distanceM, durationS, unit]
  );

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!(distanceM > 0)) return setError(t('running.errDistance'));
    if (!(durationS > 0)) return setError(t('running.errDuration'));
    const started = new Date(form.started_at);
    if (Number.isNaN(started.getTime())) return setError(t('running.errDate'));
    setSaving(true);
    try {
      const res = await authFetch(`${api}/running/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim() || undefined,
          started_at: started.toISOString(),
          distance_m: distanceM,
          duration_s: durationS,
          elevation_gain_m: form.elevation === '' ? undefined : Number(form.elevation),
          notes: form.notes.trim() || undefined,
          route_id: route?.id,
          tz: browserTz(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('running.saveFailed'));
      refresh();
      navigate('/running');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const label = labelClass;

  return (
    <form onSubmit={submit} className="bg-surface rounded-2xl border-2 border-ink-100 p-6 sm:p-8 max-w-2xl space-y-5">
      <h2 className="font-bold text-xl text-ink-900">{t('running.logTitle')}</h2>
      {route && (
        <p>
          <Tag tone="orange" className="text-sm">
            <bdi>{t('running.onRoute', { name: route.name })}</bdi>
            <button type="button" onClick={() => setRoute(null)} className="ms-1 -me-1 grid h-5 w-5 place-items-center rounded-full hover:bg-black/10" aria-label={t('running.routes.unlink')}>×</button>
          </Tag>
        </p>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-2xl bg-red-100 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> {error}
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <label className={label} htmlFor="run-distance">{t('running.distance')} ({unit})</label>
          <input id="run-distance" type="number" inputMode="decimal" step="0.01" min="0" required value={form.distance} onChange={set('distance')} className={inputClass} placeholder="5.00" />
        </div>
        <div>
          <label className={label} htmlFor="run-duration">{t('running.time')}</label>
          <input id="run-duration" type="text" inputMode="numeric" required value={form.duration} onChange={set('duration')} className={inputClass} placeholder="hh:mm:ss" />
        </div>
        <div>
          <span className={label}>{t('running.pace')}</span>
          <div className="px-4 py-2.5 rounded-full border-2 border-ink-100 bg-ink-50 font-bold text-ink-900 tabular-nums" dir="ltr" aria-live="polite">{pace}</div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className={label} htmlFor="run-start">{t('running.startTime')}</label>
          <input id="run-start" type="datetime-local" required value={form.started_at} max={localDateTimeInput()} onChange={set('started_at')} className={inputClass} />
        </div>
        <div>
          <label className={label} htmlFor="run-elev">{t('running.elevation')} (m) <span className="font-normal text-ink-500">· {t('running.optional')}</span></label>
          <input id="run-elev" type="number" min="0" step="1" value={form.elevation} onChange={set('elevation')} className={inputClass} />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="run-title">{t('running.runTitle')} <span className="font-normal text-ink-500">· {t('running.optional')}</span></label>
        <input id="run-title" type="text" maxLength={120} value={form.title} onChange={set('title')} className={inputClass} placeholder={t('running.titlePlaceholder')} />
      </div>

      <div>
        <label className={label} htmlFor="run-notes">{t('running.notes')} <span className="font-normal text-ink-500">· {t('running.optional')}</span></label>
        <textarea id="run-notes" rows={3} maxLength={2000} value={form.notes} onChange={set('notes')} className={inputClass} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? t('running.saving') : t('running.saveRun')}
        </Button>
        <button type="button" onClick={() => navigate('/running')} className={`${outlineBtn} px-6 py-3`}>
          {t('common.cancel', 'Cancel')}
        </button>
      </div>
    </form>
  );
}
