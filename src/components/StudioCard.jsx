// src/components/StudioCard.jsx — a studio in the directory. The band on top takes the colour of
// the studio's first kind of mover (src/utils/kinds.js) and shows its initial in poster type,
// since the list has no photos (docs/DESIGN.md §7). Text the studio wrote keeps its own direction
// (dir="auto"), so an English description reads right on the Hebrew site.
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, CheckCircle2, CalendarDays } from 'lucide-react';
import { studioPath, localized } from '../utils/studioPage';
import { kindsOf, NO_KIND } from '../utils/kinds';

export default function StudioCard({ studio }) {
  const { t, i18n } = useTranslation();
  const shown = localized(studio, i18n.language);
  const kinds = kindsOf(studio);
  const look = kinds[0] || NO_KIND;
  const services = (Array.isArray(studio.services) ? studio.services : []).slice(0, 4);
  const place = [shown.neighbourhood, shown.city].filter(Boolean).join(', ');
  return (
    <Link to={studioPath(studio, i18n.language)} className="pop-card group flex flex-col overflow-hidden rounded-2xl bg-surface">
      <div className="flex items-end justify-between gap-3 px-5 pt-4 pb-2 min-h-[5.5rem]" style={{ background: look.bg, color: look.fg }}>
        <span aria-hidden="true" className="page-initial">{(shown.name || '?').trim().charAt(0)}</span>
        {kinds.length > 0 && (
          <span className="pb-2 text-xs font-bold uppercase tracking-wide">{kinds.map(k => t(`studios.kinds.${k.id}`)).join(' · ')}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 dir="auto" className="text-lg font-bold leading-tight text-ink-900">{shown.name}</h3>
        {place && (
          <p className="flex items-center gap-1 text-sm text-ink-600">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <bdi>{place}</bdi>
          </p>
        )}
        {(studio.verified || studio.offers_appointments) && (
          <div className="flex flex-wrap gap-1.5">
            {studio.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> {t('studios.verified', { context: studio.gender_he === 'f' ? 'female' : undefined })}
              </span>
            )}
            {studio.offers_appointments && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                <CalendarDays className="h-3 w-3" aria-hidden="true" /> {t('studios.appointments')}
              </span>
            )}
          </div>
        )}
        {services.length > 0 && <p className="text-sm text-ink-700">{services.map(s => t(`services.${s}`)).join(' · ')}</p>}
        {shown.about && <p dir="auto" className="line-clamp-2 text-sm text-ink-600">{shown.about}</p>}
        <span className="mt-auto pt-2 text-sm font-bold text-ink-900 group-hover:underline">
          {t('studios.viewStudio')} <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span>
        </span>
      </div>
    </Link>
  );
}
