// src/components/running/Invites.jsx — invitations waiting for an answer, at the top of every /running page:
// runs someone says you did together, and training plans. Nothing is shared before "yes".
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import authFetch from '../../utils/authFetch';
import { browserTz, formatClock, formatDistance } from '../../utils/runFormat';
import { fieldCls, shortDate } from '../../utils/trainingPlan';
import { Button } from '../ui';
import { inviteError } from '../../utils/inviteError';
import { outlineBtn } from './RunUi';

const api = `${import.meta.env.VITE_API_URL}/running/invites`;

function Invite({ title, detail, note, yes, onAnswer, children }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const answer = async (accept) => {
    setBusy(true); setError('');
    try { await onAnswer(accept); } catch (e) { setError(inviteError(t, e.code)); setBusy(false); }
  };
  return (
    <li className="pop-card rounded-2xl bg-surface p-4 sm:p-5">
      <p className="font-bold text-ink-900">{title}</p>
      <p className="mt-0.5 text-sm text-ink-600">{detail}</p>
      {children}
      <p className="mt-2 text-xs text-ink-500">{note}</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" className="min-h-11" disabled={busy} onClick={() => answer(true)}>{yes}</Button>
        <button type="button" disabled={busy} onClick={() => answer(false)} className={`${outlineBtn} min-h-11`}>{t('running.together.no')}</button>
      </div>
    </li>
  );
}

function RunInvite({ invite: v, unit, locale, onAnswer }) {
  const { t } = useTranslation();
  const [link, setLink] = useState(String(v.matches[0]?.id || ''));
  const when = (iso) => new Date(iso).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <Invite title={t('running.together.runInvite', { name: v.from_name })} yes={t('running.together.yesRun')} note={t('running.together.whatShows')}
      detail={<bdi>{when(v.started_at)}, <span dir="ltr">{formatDistance(v.distance_m, unit)} · {formatClock(v.duration_s)}</span></bdi>}
      onAnswer={accept => onAnswer(accept, accept && link ? { run_id: Number(link) } : {})}>
      {v.matches.length > 0 && (
        <label className="mt-3 block max-w-md text-sm font-semibold text-ink-700">{t('running.together.yourRun')}
          <select value={link} onChange={e => setLink(e.target.value)} className={`${fieldCls} mt-1 font-normal`}>
            {v.matches.map(m => <option key={m.id} value={m.id}>{`${m.title}, ${when(m.started_at)}, ${formatDistance(m.distance_m, unit)}`}</option>)}
            <option value="">{t('running.together.copy')}</option>
          </select>
        </label>
      )}
      {!v.matches.length && <p className="mt-2 text-sm text-ink-700">{t('running.together.copyHint')}</p>}
    </Invite>
  );
}

export default function Invites({ unit, onChange }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-GB';
  const [list, setList] = useState(null);
  const load = useCallback(async () => {
    try { const r = await authFetch(api); if (r?.ok) setList(await r.json()); } catch { /* the page works without them */ }
  }, []);
  useEffect(() => { load(); }, [load]);

  const answer = async (kind, id, body) => {
    const res = await authFetch(`${api}/${kind}/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(), { code: data.code });
    setList(l => ({ ...l, [kind]: l[kind].filter(x => x.id !== id) }));
    if (!body.accept) return;
    onChange?.();
    navigate(kind === 'runs' ? `/running/runs/${data.run_id}` : `/running/plan?plan=${data.plan_id}`);
  };
  if (!list?.runs?.length && !list?.plans?.length) return null;
  return (
    <ul className="mb-6 grid gap-4 lg:grid-cols-2" aria-label={t('running.together.invites')}>
      {list.runs.map(v => <RunInvite key={`r${v.id}`} invite={v} unit={unit} locale={locale} onAnswer={(accept, more) => answer('runs', v.id, { accept, tz: browserTz(), ...more })} />)}
      {list.plans.map(v => (
        <Invite key={`p${v.id}`} title={t('running.together.planInvite', { name: v.from_name })} yes={t('running.together.yesPlan')} note={t('running.together.planShows')}
          detail={<><bdi>{v.name}</bdi> · {t('running.plan.nWeeks', { count: v.weeks })} · {t('running.plan.starts', { date: shortDate(v.start_date, locale) })}</>}
          onAnswer={accept => answer('plans', v.id, { accept })} />
      ))}
    </ul>
  );
}
