// src/components/ClassCard.jsx — one class to book. The band on top takes the colour of the
// class's kind of mover (src/utils/classKind.js).
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock, MapPin, Users, Check } from 'lucide-react';
import { studioPath } from '../utils/studioPage';
import { classKind } from '../utils/classKind';
import { Button, Tag } from './ui';

export default function ClassCard({ cls, onBook, bookedIds }) {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const alreadyBooked = bookedIds.has(cls.id);
  const isPast = new Date(cls.datetime) < new Date();
  const look = classKind(cls);
  const when = new Date(cls.datetime);

  return (
    <div className="pop-card flex flex-col overflow-hidden rounded-2xl bg-surface">
      <div className="flex items-center justify-between gap-3 px-5 py-3 min-h-[3.25rem]" style={{ background: look.bg, color: look.fg }}>
        <span dir="auto" className="text-sm font-bold">
          {look.id ? t(`studios.kinds.${look.id}`) : (cls.sport_type || t('dashboard.classLabel'))}
        </span>
        <Tag tone="cream"><span className="tabular-nums">{t('dashboard.crCost', { count: cls.credit_cost })}</span></Tag>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 dir="auto" className="text-lg font-bold leading-tight text-ink-900">{cls.name}</h3>
          <Link to={studioPath({ id: cls.studio_id }, i18n.language)} dir="auto" className="text-sm font-semibold text-brand-700 hover:underline">
            {cls.studio_name}
          </Link>
        </div>

        <div className="text-sm text-ink-600 space-y-1.5">
          <p className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {when.toLocaleDateString(dateLocale, { weekday: 'short', month: 'short', day: 'numeric' })}
          </p>
          <p className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span dir="ltr" className="tabular-nums">{when.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}</span>
          </p>
          {cls.studio_location && (
            <p className="flex items-center gap-2"><MapPin className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /><bdi>{cls.studio_location}</bdi></p>
          )}
          {look.id && cls.sport_type && (
            <p dir="auto" className="text-ink-700">{cls.sport_type}</p>
          )}
          {cls.capacity && (
            <p className="flex items-center gap-2"><Users className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />{t('dashboard.spots', { count: cls.capacity })}</p>
          )}
        </div>

        <div className="mt-auto pt-1">
          {alreadyBooked ? (
            <Tag tone="sage" icon={Check}>{t('dashboard.booked')}</Tag>
          ) : isPast ? (
            <Tag tone="cream">{t('dashboard.past')}</Tag>
          ) : (
            <Button size="sm" onClick={() => onBook(cls.id)}>{t('dashboard.bookClass')}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
