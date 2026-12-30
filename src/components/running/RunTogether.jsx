// src/components/running/RunTogether.jsx — "Ran with" on a run's page. Everyone keeps their own run, so the
// distances can differ. A ticked name is on the run; unticking takes them off.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, UserPlus } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { formatClock, formatDistance } from '../../utils/runFormat';
import PeoplePicker from './PeoplePicker';
import { Panel, outlineBtn } from './RunUi';

const api = import.meta.env.VITE_API_URL;

export default function RunTogether({ runId, unit }) {
  const { t } = useTranslation();
  const [people, setPeople] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = `${api}/running/activities/${runId}/together`;

  const call = async (path = '', init) => {
    const res = await authFetch(url + path, init);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(), { code: res.status === 429 ? 'limit' : body.code });
    setPeople(body.people);
  };
  useEffect(() => {
    let live = true;
    authFetch(url).then(r => (r.ok ? r.json() : null)).then(b => { if (live && b) setPeople(b.people); }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  if (!people) return null;

  const invite = async (p) => {
    await call('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: p.id }) });
    setAdding(false);
  };
  const remove = async (id) => {
    setBusy(true); setError('');
    try { await call(`/${id}`, { method: 'DELETE' }); } catch { setError(t('running.together.errors.failed')); }
    setBusy(false);
  };
  const leave = () => { if (window.confirm(t('running.together.leaveConfirm'))) remove(localStorage.getItem('userId')); };
  // Whoever I can untick, I untick; leaving is for a run someone else put me on.
  const joined = people.some(p => p.status === 'accepted' && !p.can_remove);

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-ink-900">{t('running.together.title')}</h3>
        <button type="button" onClick={() => setAdding(a => !a)} aria-expanded={adding} className={`${outlineBtn} min-h-11`}>
          <UserPlus className="h-4 w-4" aria-hidden="true" /> {t('running.together.add')}
        </button>
      </div>
      {people.length > 0 && (
        <ul className="mt-3 divide-y divide-ink-100">
          {people.map(p => (
            <li key={p.id} className="flex min-h-12 items-center gap-3 py-1">
              {p.can_remove ? (
                <button type="button" role="checkbox" aria-checked="true" disabled={busy} onClick={() => remove(p.id)}
                  aria-label={t('running.together.uncheck', { name: p.name })} title={t('running.together.uncheck', { name: p.name })}
                  className="-ms-2.5 grid h-11 w-11 shrink-0 place-items-center">
                  <span className={`grid h-6 w-6 place-items-center rounded-md border-2 ${p.status === 'accepted' ? 'border-ink-900 bg-ink-900 text-cream' : 'border-dashed border-ink-400 text-ink-600'}`}><Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /></span>
                </button>
              ) : null}
              <span className="min-w-0 flex-1 truncate font-bold text-ink-900"><bdi>{p.name}</bdi></span>
              <span className="shrink-0 text-sm tabular-nums text-ink-600">
                {p.status === 'accepted' ? <span dir="ltr">{formatDistance(p.distance_m, unit)} · {formatClock(p.duration_s)}</span> : t('running.together.waiting')}
              </span>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {adding && <div className="mt-4"><PeoplePicker taken={people.map(p => p.id)} onPick={invite} /><p className="mt-3 text-xs text-ink-500">{t('running.together.whatShows')}</p></div>}
      {joined && <button type="button" onClick={leave} disabled={busy} className="mt-1 min-h-11 text-sm font-bold text-ink-600 hover:underline">{t('running.together.leave')}</button>}
    </Panel>
  );
}
