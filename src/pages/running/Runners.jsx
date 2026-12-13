// src/pages/running/Runners.jsx — who can see your running, plus friends / public runners to follow and view.
import React, { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, Users, Globe, Search, UserPlus, UserCheck, ChevronRight, Loader2 } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { inputClass } from '../../components/AuthShell';

const api = import.meta.env.VITE_API_URL;

const OPTIONS = [
  { value: 'private', Icon: Lock },
  { value: 'friends', Icon: Users },
  { value: 'public', Icon: Globe },
];

function VisibilityCard({ prefs, savePrefs, t }) {
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const current = prefs.visibility || 'private';
  const choose = async (value) => {
    if (value === current || saving) return;
    setSaving(value); setError('');
    try { await savePrefs({ visibility: value }); } catch { setError(t('running.share.saveError')); }
    setSaving('');
  };
  return (
    <div className="bg-surface rounded-3xl shadow-card p-5 sm:p-6">
      <h2 className="font-display font-bold text-lg text-ink-900">{t('running.share.title')}</h2>
      <p className="text-sm text-ink-500 mt-1">{t('running.share.subtitle')}</p>
      <div role="radiogroup" aria-label={t('running.share.title')} className="mt-4 grid gap-3 sm:grid-cols-3">
        {OPTIONS.map(({ value, Icon }) => {
          const on = current === value;
          return (
            <button key={value} type="button" role="radio" aria-checked={on} onClick={() => choose(value)}
              className={`text-start rounded-2xl border-2 p-4 transition ${on ? 'border-brand-500 bg-brand-500/5' : 'border-ink-100 hover:border-ink-200'}`}>
              <div className="flex items-center gap-2 font-semibold text-ink-900">
                {saving === value ? <Loader2 className="w-4 h-4 animate-spin text-brand-500" aria-hidden="true" />
                  : <Icon className={`w-4 h-4 ${on ? 'text-brand-600' : 'text-ink-400'}`} aria-hidden="true" />}
                {t(`running.share.${value}`)}
              </div>
              <p className="text-xs text-ink-500 mt-1.5">{t(`running.share.${value}Desc`)}</p>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-ink-400 mt-3">{t('running.share.whatShows')}</p>
      {error && <p className="text-sm text-red-600 mt-2" role="alert">{error}</p>}
    </div>
  );
}

function FollowButton({ person, onChange, t }) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      const res = await authFetch(`${api}/users/${person.id}/follow`, { method: person.i_follow ? 'DELETE' : 'POST' });
      if (res.ok) onChange({ ...person, i_follow: !person.i_follow });
    } finally { setBusy(false); }
  };
  const label = person.i_follow ? t('running.share.following') : person.follows_me ? t('running.share.followBack') : t('running.share.follow');
  const Icon = person.i_follow ? UserCheck : UserPlus;
  return (
    <button type="button" onClick={toggle} disabled={busy}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition disabled:opacity-60 ${person.i_follow ? 'bg-ink-50 text-ink-700 hover:bg-ink-100' : 'bg-brand-500 text-white hover:bg-brand-600 shadow-pill'}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {label}
    </button>
  );
}

function PersonRow({ person, onChange, t }) {
  const status = person.i_follow && person.follows_me ? t('running.share.friends')
    : person.follows_me ? t('running.share.followsYou') : null;
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 font-bold grid place-items-center shrink-0">{person.name?.[0]?.toUpperCase()}</div>
      <div className="min-w-0 flex-1">
        {person.can_view ? (
          <Link to={`/running/u/${person.id}`} className="font-semibold text-ink-900 hover:text-brand-600 inline-flex items-center gap-0.5">
            {person.name}<ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        ) : <span className="font-semibold text-ink-900">{person.name}</span>}
        <div className="text-xs text-ink-500">
          {status}{status && ' · '}{person.can_view ? t('running.share.canView') : t('running.share.notShared')}
        </div>
      </div>
      <FollowButton person={person} onChange={onChange} t={t} />
    </li>
  );
}

export default function Runners() {
  const { t } = useTranslation();
  const { prefs, savePrefs } = useOutletContext();
  const [q, setQ] = useState('');
  const [people, setPeople] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length === 1) return undefined; // the server needs 2+ characters
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      try {
        const res = await authFetch(`${api}/running/people${term ? `?q=${encodeURIComponent(term)}` : ''}`);
        const data = await res.json();
        if (!res.ok) throw new Error();
        if (id === seq.current) { setPeople(data.people); setError(''); }
      } catch {
        if (id === seq.current) setError(t('running.loadError'));
      }
    }, term ? 300 : 0);
    return () => clearTimeout(timer);
  }, [q, t, reload]);

  // Show the new follow state at once, then refetch: a follow-back can make you friends (and change can_view).
  const update = (p) => {
    setPeople(list => list.map(x => (x.id === p.id ? p : x)));
    setReload(n => n + 1);
  };

  return (
    <div className="space-y-6">
      <VisibilityCard prefs={prefs} savePrefs={savePrefs} t={t} />

      <div className="bg-surface rounded-3xl shadow-card p-5 sm:p-6">
        <h2 className="font-display font-bold text-lg text-ink-900">{t('running.share.peopleTitle')}</h2>
        <div className="relative mt-3">
          <Search className="w-4 h-4 text-ink-400 absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={50}
            placeholder={t('running.share.searchPlaceholder')} aria-label={t('running.share.searchPlaceholder')}
            className={`${inputClass} ps-10`} />
        </div>
        {error && <p className="text-sm text-red-600 mt-3" role="alert">{error}</p>}
        {people === null ? (
          <div className="py-8 text-center text-ink-400 text-sm">…</div>
        ) : people.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-500">{q.trim() ? t('running.share.noMatches') : t('running.share.empty')}</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink-100">
            {people.map(p => <PersonRow key={p.id} person={p} onChange={update} t={t} />)}
          </ul>
        )}
        <p className="text-xs text-ink-400 mt-3">{t('running.share.friendsHint')}</p>
      </div>
    </div>
  );
}
