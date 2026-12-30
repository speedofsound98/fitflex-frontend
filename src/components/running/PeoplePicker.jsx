// src/components/running/PeoplePicker.jsx — choose a member to invite: the people you follow and who follow you
// first, anyone else by name. `taken` are ids already on it. onPick(person) may reject; its error is shown here.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { inviteError } from '../../utils/inviteError';
import { fieldClass } from './RunUi';

const api = import.meta.env.VITE_API_URL;

export default function PeoplePicker({ taken = [], onPick }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [people, setPeople] = useState(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const term = q.trim();
  useEffect(() => {
    if (term.length === 1) return undefined;     // the server needs 2 letters
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const res = await authFetch(`${api}/running/people${term ? `?q=${encodeURIComponent(term)}` : ''}`);
        if (!res.ok) throw new Error();
        const list = (await res.json()).people;
        // Without a search the list also has every public runner; those are strangers here.
        if (live) { setPeople(term ? list : list.filter(p => p.i_follow || p.follows_me)); setError(''); }
      } catch { if (live) setError(t('running.loadError')); }
    }, term ? 300 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [term, t]);
  const pick = async (p) => {
    setBusy(p.id); setError('');
    try { await onPick(p); setQ(''); } catch (e) { setError(inviteError(t, e.code)); }
    setBusy(0);
  };
  const shown = people?.filter(p => !taken.includes(p.id));
  return (
    <div>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} maxLength={50} className={`${fieldClass} min-h-11 !text-base`}
        placeholder={t('running.share.searchPlaceholder')} aria-label={t('running.share.searchPlaceholder')} />
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {shown && (shown.length ? (
        <ul className="mt-2 max-h-64 divide-y divide-ink-100 overflow-y-auto">
          {shown.map(p => (
            <li key={p.id}>
              <button type="button" disabled={!!busy} onClick={() => pick(p)}
                className="flex min-h-11 w-full items-center gap-2 px-1 text-start font-semibold text-ink-900 hover:bg-ink-50 disabled:opacity-50">
                <span className="min-w-0 flex-1 truncate"><bdi>{p.name}</bdi></span>
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-brand-700 dark:text-brand-300"><Plus className="h-4 w-4" aria-hidden="true" /> {t('running.together.invite')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-ink-600">{term ? t('running.share.noMatches') : t('running.together.searchHint')}</p>)}
    </div>
  );
}
