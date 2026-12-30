// src/components/running/EditRun.jsx — correct a run's distance and time in place. Only for runs without
// recorded data: a watch's own numbers come with its charts and laps, which wouldn't follow.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import authFetch from '../../utils/authFetch';
import { formatClock, parseClock, toUnit } from '../../utils/runFormat';
import { Button } from '../ui';
import { fieldClass, labelClass, outlineBtn } from './RunUi';

export default function EditRun({ run, unit, onSaved, onClose }) {
  const { t } = useTranslation();
  const [distance, setDistance] = useState(String(Math.round(toUnit(run.distance_m, unit) * 100) / 100));
  const [time, setTime] = useState(formatClock(run.duration_s));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    const metres = Math.round(Number(distance) * (unit === 'mi' ? 1609.344 : 1000)), seconds = parseClock(time);
    if (!(metres > 0)) { setError(t('running.errDistance')); return; }
    if (!(seconds > 0)) { setError(t('running.errDuration')); return; }
    setBusy(true); setError('');
    try {
      const res = await authFetch(`${import.meta.env.VITE_API_URL}/running/activities/${run.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ distance_m: metres, duration_s: seconds }),
      });
      if (!res.ok) throw new Error();
      onSaved((await res.json()).activity);
    } catch { setError(t('running.saveFailed')); setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mt-5 border-t border-ink-100 pt-4">
      <div className="grid max-w-md grid-cols-2 gap-3">
        <label className={labelClass}>{t('running.distance')} ({unit})
          <input type="number" inputMode="decimal" min="0" step="any" required value={distance} onChange={e => setDistance(e.target.value)} className={`${fieldClass} mt-1 min-h-11 !text-base font-normal tabular-nums`} />
        </label>
        <label className={labelClass}>{t('running.time')}
          <input dir="ltr" required value={time} onChange={e => setTime(e.target.value)} placeholder="45:00" className={`${fieldClass} mt-1 min-h-11 !text-base font-normal tabular-nums`} />
        </label>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex gap-2">
        <Button type="submit" size="sm" className="min-h-11" disabled={busy}>{t('common.save')}</Button>
        <button type="button" onClick={onClose} className={`${outlineBtn} min-h-11`}>{t('common.cancel')}</button>
      </div>
    </form>
  );
}
