// src/pages/dashboard/Bookings.jsx — every booking, newest first. Upcoming ones can be
// cancelled (credits come back until the class starts).
import React, { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { classKind } from '../../utils/classKind';
import { Button, EmptyState, Tag } from '../../components/ui';
import { CreditsArt } from '../home/Illustrations';

export default function Bookings() {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const { bookings, cancelBooking } = useOutletContext();

  const sorted = useMemo(
    () => [...bookings].sort((a, b) => new Date(b.datetime) - new Date(a.datetime)),
    [bookings]
  );

  return (
    <section>
      <h2 className="text-xl font-bold text-ink-900 mb-1">{t('dashboard.myBookings')}</h2>
      <p className="text-sm text-ink-600 mb-4">{t('dashboard.reserved')}</p>

      {sorted.length === 0 ? (
        <div className="rounded-2xl bg-surface border-2 border-ink-100 px-6">
          <EmptyState Art={CreditsArt}
            title={t('dashboard.noBookings')}
            body={t('dashboard.reserveShows')}
            action={<Button to="/dashboard/classes" size="sm">{t('dashboard.browseClasses')}</Button>} />
        </div>
      ) : (
        <ul className="rounded-2xl bg-surface border-2 border-ink-100 divide-y divide-ink-100 overflow-hidden">
          {sorted.map(b => {
            const isPast = new Date(b.datetime) < new Date();
            const look = classKind(b);
            const when = new Date(b.datetime);
            return (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-4 min-w-0">
                  <span aria-hidden="true" className={`w-2 self-stretch rounded-full border border-ink-900/30 shrink-0 ${isPast ? 'opacity-40' : ''}`} style={{ background: look.bg }} />
                  <div className="min-w-0">
                    <p dir="auto" className="font-semibold text-ink-900 truncate">{b.class_name}</p>
                    <p className="text-sm text-ink-600 truncate">
                      <bdi>{b.studio_name}</bdi>
                      {b.studio_location && <> · <bdi>{b.studio_location}</bdi></>}
                      {' · '}{when.toLocaleDateString(dateLocale, { weekday: 'short', month: 'short', day: 'numeric' })}
                      {' '}<span dir="ltr" className="tabular-nums">{when.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Tag tone={isPast ? 'cream' : 'sage'}>{isPast ? t('dashboard.completed') : t('dashboard.upcoming')}</Tag>
                  {!isPast && (
                    <button type="button" onClick={() => cancelBooking(b.id)}
                      aria-label={t('dashboard.cancelBookingFor', { name: b.class_name })}
                      className="rounded-full border-2 border-ink-900 bg-surface px-4 py-1.5 text-sm font-bold text-ink-900 transition-colors hover:bg-ink-900 hover:text-cream">
                      {t('common.cancel')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
