// src/components/running/PlanNext.jsx — the next session of the member's main plan, one line on the dashboard's
// running card and at the top of /running. With nothing to show (no plan, all done, can't load) it renders
// nothing, or with `always` a plain link to the plan.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarDays } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { browserTz, formatDistance } from '../../utils/runFormat';
import { localToday, nextSession } from '../../utils/trainingPlan';

const api = `${import.meta.env.VITE_API_URL}/running/plans`;

export default function PlanNext({ unit = 'km', className = '', always = false }) {
  const { t, i18n } = useTranslation();
  const [next, setNext] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const list = await authFetch(api);
        const id = list.ok && (await list.json()).main_id;
        if (!id) return;
        const res = await authFetch(`${api}/${id}?tz=${encodeURIComponent(browserTz())}`);
        if (res.ok && live) setNext(nextSession((await res.json()).plan));
        else if (live) setNext(null);
      } catch { /* the card is fine without it */ }
    })();
    return () => { live = false; };
  }, []);
  if (!next && !always) return null;
  const day = !next ? '' : next.date === localToday() ? t('running.plan.today')
    : new Date(`${next.date}T00:00:00`).toLocaleDateString(i18n.language === 'he' ? 'he-IL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  return (
    <Link to="/running/plan" className={`flex min-h-11 items-center gap-2 text-sm text-ink-700 hover:text-ink-900 ${className}`}>
      <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {!next ? <b className="min-w-0 flex-1 text-ink-900">{t('nav.trainingPlan')}</b> : <span className="min-w-0 flex-1">{day}: <b className="text-ink-900">{t(`running.plan.types.${next.type}`)}</b>
        {next.km ? <> <span dir="ltr" className="tabular-nums">{formatDistance(next.km * 1000, unit, { digits: 1 })}</span></> : next.min ? ` ${t('running.plan.minutes', { n: next.min })}` : ''}
      </span>}
      <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
    </Link>
  );
}
