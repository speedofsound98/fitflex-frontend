// src/components/running/PlanOverview.jsx — the whole plan on one card: a line per week with its distance as a bar,
// filled by what was run. A line opens that week.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatDistance } from '../../utils/runFormat';
import { doneKm, phaseLabel, plannedKm, shortDate, weekStart } from '../../utils/trainingPlan';
import { Tag } from '../ui';

export default function PlanOverview({ plan, now, unit, locale, onPick }) {
  const { t } = useTranslation();
  const byKm = plan.weeks.some(w => plannedKm(w));
  // Kilometres, or sessions in a plan without running.
  const rows = plan.weeks.map(w => (byKm ? { all: plannedKm(w), done: doneKm(w) } : { all: w.sessions.length, done: w.sessions.filter(s => s.result).length }));
  const max = Math.max(...rows.map(r => r.all), 1);
  const text = ({ all, done }, i) => {
    if (!byKm) return t('running.plan.nSessions', { count: all });
    const total = formatDistance(all * 1000, unit, { digits: 1 });
    return <span dir="ltr">{i <= now ? `${formatDistance(done * 1000, unit, { digits: 1, withUnit: false })} / ${total}` : total}</span>;
  };
  return (
    <ol className="overflow-hidden rounded-2xl border-2 border-ink-900 bg-surface">
      {plan.weeks.map((w, i) => {
        const starts = w.phase && w.phase !== plan.weeks[i - 1]?.phase;
        return (
          <li key={i} className={i ? 'border-t border-ink-100' : ''}>
            {starts && <p className="px-4 pt-3 text-sm font-bold text-ink-600 sm:px-5"><bdi>{phaseLabel(t, w.phase)}</bdi></p>}
            <button type="button" onClick={() => onPick(i)} aria-current={i === now ? 'date' : undefined}
              className={`flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start hover:bg-ink-50 sm:px-5 ${i === now ? 'bg-ink-50' : ''}`}>
              <span className="w-20 shrink-0 leading-tight">
                <span className="block font-bold text-ink-900">{i === now ? t('running.thisWeek') : t('running.plan.week', { n: i + 1 })}</span>{' '}
                <span className="block text-xs text-ink-500">{shortDate(weekStart(plan, i), locale)}</span>
              </span>
              <span className="min-w-0 flex-1" aria-hidden="true">
                <span className="block h-3 overflow-hidden rounded-full bg-ink-200" style={{ width: `${Math.max(4, (rows[i].all / max) * 100)}%` }}>
                  <span className={`block h-full ${i === now ? 'bg-brand-500' : 'bg-ink-500'}`} style={{ width: `${rows[i].all ? Math.min(100, (rows[i].done / rows[i].all) * 100) : 0}%` }} />
                </span>
              </span>
              {/* one width, so the bars share a scale */}
              <span className="flex w-[6.5rem] shrink-0 flex-col items-end gap-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-ink-900">
                {w.sessions.some(s => s.type === 'race') && <Tag tone="ink">{t('running.plan.types.race')}</Tag>}{text(rows[i], i)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
