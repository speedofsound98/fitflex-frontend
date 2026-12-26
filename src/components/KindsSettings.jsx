// KindsSettings.jsx — "What kind of mover are you?" in the member's settings: change or clear
// the kinds chosen at sign-up. Saves to PATCH /api/users/:id/kinds (owner only, private) and keeps
// the browser's copy (localStorage `userKinds`) in step. Members only; renders nothing for others.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import authFetch from '../utils/authFetch';
import { readUserKinds, saveUserKinds } from '../utils/userKinds';
import KindChips from './KindChips';
import { Button } from './ui';

export default function KindsSettings() {
  const { t } = useTranslation();
  const api = import.meta.env.VITE_API_URL;
  const userId = localStorage.getItem('userId');
  const isMember = localStorage.getItem('userRole') === 'user' && !!userId;
  const [saved, setSaved] = useState(readUserKinds);
  const [kinds, setKinds] = useState(saved);
  const [status, setStatus] = useState(''); // '', 'saving', 'saved', 'cleared', 'failed'

  if (!isMember) return null;

  const save = async (next) => {
    setStatus('saving');
    try {
      const res = await authFetch(`${api}/users/${encodeURIComponent(userId)}/kinds`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kinds: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.kinds)) throw new Error('save failed');
      saveUserKinds(data.kinds);
      setSaved(data.kinds);
      setKinds(data.kinds);
      setStatus(data.kinds.length ? 'saved' : 'cleared');
    } catch {
      setStatus('failed');
    }
  };

  const changed = kinds.join() !== saved.join();
  const busy = status === 'saving';

  return (
    <section aria-labelledby="kinds-settings" className="mt-6 bg-surface rounded-2xl border-2 border-ink-100 p-6">
      <h2 id="kinds-settings" className="text-lg font-bold text-ink-900">{t('auth.kinds.title')}</h2>
      <p className="text-sm text-ink-600 mt-1 mb-4">{t('auth.kinds.settingsHint')}</p>
      <KindChips value={kinds} onChange={(k) => { setKinds(k); setStatus(''); }} labelledBy="kinds-settings" disabled={busy} />
      <div className="flex flex-wrap items-center gap-3 mt-5">
        <Button size="sm" onClick={() => save(kinds)} disabled={busy || !changed}>
          {busy ? t('auth.kinds.saving') : t('auth.kinds.save')}
        </Button>
        {saved.length > 0 && (
          <button type="button" onClick={() => save([])} disabled={busy}
            className="rounded-full border-2 border-ink-900 px-4 py-2 text-sm font-bold text-ink-900 hover:bg-ink-900 hover:text-cream transition-colors disabled:opacity-60">
            {t('auth.kinds.clear')}
          </button>
        )}
        <p aria-live="polite" className={`text-sm font-medium ${status === 'failed' ? 'text-rose-700 dark:text-rose-300' : 'text-ink-600'}`}>
          {status === 'saved' && t('auth.kinds.saved')}
          {status === 'cleared' && t('auth.kinds.cleared')}
          {status === 'failed' && t('auth.kinds.failed')}
        </p>
      </div>
    </section>
  );
}
