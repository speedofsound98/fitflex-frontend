// src/pages/dashboard/BrowseClasses.jsx
import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { StudioArt } from '../home/Illustrations';
import ClassCard from '../../components/ClassCard';

export default function BrowseClasses() {
  const { t } = useTranslation();
  const { classes, studios, bookedIds, book } = useOutletContext();
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  const locations = useMemo(() => {
    const locs = [
      ...classes.map(c => c.studio_location),
      ...studios.map(s => s.city),
      ...studios.map(s => s.neighbourhood),
    ].filter(Boolean);
    return [...new Set(locs)].sort();
  }, [classes, studios]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return classes.filter(c => {
      const matchSearch = !q ||
        c.name.toLowerCase().includes(q) ||
        c.studio_name.toLowerCase().includes(q) ||
        (c.sport_type || '').toLowerCase().includes(q);
      const matchLocation = !locationFilter || c.studio_location === locationFilter;
      return matchSearch && matchLocation;
    });
  }, [classes, search, locationFilter]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <label className="relative flex-1">
          <span className="sr-only">{t('dashboard.searchClasses')}</span>
          <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-400" strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            className="w-full bg-surface rounded-full ps-11 pe-4 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
            placeholder={t('dashboard.searchClasses')}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label={t('studios.allLocations')}
          className="bg-surface rounded-full px-5 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 text-ink-700 transition-colors"
          value={locationFilter}
          onChange={e => setLocationFilter(e.target.value)}
        >
          <option value="">{t('studios.allLocations')}</option>
          {locations.map(loc => <option key={loc} value={loc}>{loc}</option>)}
        </select>
      </div>

      <h2 className="text-lg font-bold text-ink-900 mb-4" aria-live="polite">
        {t('dashboard.countClasses', { count: filtered.length })}
        {search && ` · "${search}"`}
        {locationFilter && ` · ${locationFilter}`}
      </h2>

      {filtered.length === 0 ? (
        <EmptyState Art={StudioArt}
          title={t('dashboard.noClassesMatch')}
          body={(search || locationFilter) ? t('dashboard.noMatchBody') : undefined}
          action={(search || locationFilter) && (
            <Button tone="dark" size="sm" arrow={false} onClick={() => { setSearch(''); setLocationFilter(''); }}>{t('dashboard.clearSearch')}</Button>
          )} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map(c => <ClassCard key={c.id} cls={c} onBook={book} bookedIds={bookedIds} />)}
        </div>
      )}
    </div>
  );
}
