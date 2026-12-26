// src/pages/dashboard/Overview.jsx — the member's week at a glance: counts, the running card,
// the next class, booking activity and a few classes to book.
import React, { useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Dumbbell, Building2, Ticket, Clock, MapPin } from 'lucide-react';
import ClassCard from '../../components/ClassCard';
import { classKind } from '../../utils/classKind';
import DashboardRunningCard from '../../components/running/DashboardRunningCard';
import { Button, EmptyState, Tag } from '../../components/ui';
import { CreditsArt, StudioArt } from '../home/Illustrations';

export default function Overview() {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const { classes, studios, bookings, bookedIds, book } = useOutletContext();

  const now = new Date();

  const upcoming = useMemo(
    () => bookings
      .filter(b => new Date(b.datetime) >= now)
      .sort((a, b) => new Date(a.datetime) - new Date(b.datetime)),
    [bookings]
  );
  const nextClass = upcoming[0];

  const recommended = useMemo(
    () => classes
      .filter(c => new Date(c.datetime) >= now && !bookedIds.has(c.id))
      .sort((a, b) => new Date(a.datetime) - new Date(b.datetime))
      .slice(0, 3),
    [classes, bookedIds]
  );

  // Derived: bookings per month over the trailing 6 months (from real booking history)
  const activity = useMemo(() => {
    const buckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString(dateLocale, { month: 'short' }), count: 0 });
    }
    const index = new Map(buckets.map((b, i) => [b.key, i]));
    bookings.forEach(b => {
      const d = new Date(b.datetime);
      const k = `${d.getFullYear()}-${d.getMonth()}`;
      if (index.has(k)) buckets[index.get(k)].count += 1;
    });
    return buckets;
  }, [bookings]);

  const maxCount = Math.max(1, ...activity.map(a => a.count));
  const totalBookings = bookings.length;

  const STATS = [
    { label: t('dashboard.statUpcoming'), value: upcoming.length, Icon: CalendarDays },
    { label: t('dashboard.statAvailable'), value: classes.length, Icon: Dumbbell },
    { label: t('dashboard.statStudios'), value: studios.length, Icon: Building2 },
    { label: t('dashboard.statTotal'), value: totalBookings, Icon: Ticket },
  ];
  const nextLook = nextClass ? classKind(nextClass) : null;
  const sectionTitle = 'text-xl font-bold text-ink-900';
  const quiet = 'rounded-2xl bg-surface border-2 border-ink-100';

  return (
    <div className="flex flex-col gap-8">
      {/* Counts */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map(({ label, value, Icon }) => (
          <div key={label} className={`${quiet} p-5`}>
            <dt className="flex items-center gap-1.5 text-sm text-ink-600">
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {label}
            </dt>
            <dd className="mt-1 text-3xl font-bold text-ink-900 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <DashboardRunningCard />

      <div className="grid lg:grid-cols-[1fr_1.4fr] gap-6">
        {/* Next class */}
        <section className="flex flex-col">
          <h2 className={`${sectionTitle} mb-4`}>{t('dashboard.yourNextClass')}</h2>
          {nextClass ? (
            <div className="pop-card flex-1 flex flex-col overflow-hidden rounded-2xl bg-surface min-h-[200px]">
              <div className="flex items-center justify-between gap-3 px-6 py-3" style={{ background: nextLook.bg, color: nextLook.fg }}>
                <span dir="auto" className="text-sm font-bold">
                  {nextLook.id ? t(`studios.kinds.${nextLook.id}`) : (nextClass.sport_type || t('dashboard.classLabel'))}
                </span>
                <Tag tone="sage">{t('dashboard.upcoming')}</Tag>
              </div>
              <div className="flex-1 flex flex-col justify-end p-6">
                <h3 dir="auto" className="text-2xl font-bold leading-tight text-ink-900">{nextClass.class_name}</h3>
                <p dir="auto" className="text-ink-600 mt-1">{nextClass.studio_name}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-sm font-semibold text-ink-800">
                  <span className="flex items-center gap-1.5"><CalendarDays className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    {new Date(nextClass.datetime).toLocaleDateString(dateLocale, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                  <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    <span dir="ltr" className="tabular-nums">{new Date(nextClass.datetime).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}</span></span>
                  {nextClass.studio_location && (
                    <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /><bdi>{nextClass.studio_location}</bdi></span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className={`${quiet} flex-1 px-6`}>
              <EmptyState Art={CreditsArt}
                title={t('dashboard.noUpcomingClasses')}
                body={t('dashboard.bookToSee')}
                action={<Button to="/dashboard/classes" size="sm">{t('dashboard.browseClasses')}</Button>} />
            </div>
          )}
        </section>

        {/* Booking activity chart (derived) */}
        <section className="flex flex-col">
          <div className="flex items-baseline justify-between gap-3 mb-4">
            <h2 className={sectionTitle}>{t('dashboard.bookingActivity')}</h2>
            <span className="text-sm text-ink-600">{t('dashboard.last6')}</span>
          </div>
          <div className={`${quiet} flex-1 p-6`}>
            {totalBookings === 0 ? (
              <div className="h-[180px] grid place-items-center text-center text-ink-600 text-sm">
                {t('dashboard.chartEmpty')}
              </div>
            ) : (
              <div className="flex items-end justify-between gap-3 h-[180px]">
                {activity.map((m, i) => {
                  const h = Math.round((m.count / maxCount) * 140);
                  const isCurrent = i === activity.length - 1;
                  return (
                    <div key={m.key} className="flex-1 flex flex-col items-center gap-2">
                      <span className="text-xs font-semibold text-ink-600 tabular-nums">{m.count || ''}</span>
                      <div
                        className={`w-full max-w-[46px] rounded-t-lg border-2 border-ink-900 border-b-0 ${isCurrent ? 'bg-brand-500' : 'bg-brand-200'}`}
                        style={{ height: `${Math.max(h, 6)}px` }}
                      />
                      <span className={`text-xs ${isCurrent ? 'text-ink-900 font-bold' : 'text-ink-600'}`}>{m.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Classes to book next */}
      <section>
        <div className="flex items-baseline justify-between gap-3 mb-4">
          <h2 className={sectionTitle}>{t('dashboard.recommended')}</h2>
          <Link to="/dashboard/classes" className="text-sm font-bold text-ink-900 hover:underline">
            {t('dashboard.viewAll')} <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span>
          </Link>
        </div>
        {recommended.length === 0 ? (
          <div className={quiet}>
            <EmptyState Art={StudioArt}
              title={t('dashboard.noRecommend')}
              body={t('dashboard.noRecommendBody')}
              action={<Button to="/dashboard/studios" tone="dark" size="sm">{t('dashboard.browseStudios')}</Button>} />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommended.map(c => <ClassCard key={c.id} cls={c} onBook={book} bookedIds={bookedIds} />)}
          </div>
        )}
      </section>
    </div>
  );
}
