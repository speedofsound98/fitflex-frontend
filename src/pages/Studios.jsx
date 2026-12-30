// src/pages/Studios.jsx — public studio directory. "What kind of mover are you?": chips for the
// kinds of mover (src/utils/kinds.js) filter by the services studios list, a search box looks in
// names, places, descriptions and services. The chosen kind lives in the address (?kind=yoga).
import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Navbar from '../components/NavBar';
import StudioCard from '../components/StudioCard';
import { PageHeader, EmptyState, Button, SiteFooter } from '../components/ui';
import { StudioArt } from './home/Illustrations';
import { KINDS, KIND, kindsOf, kindFromParams } from '../utils/kinds';
import { firstUserKind } from '../utils/userKinds';
import usePageTitle from '../hooks/usePageTitle';
import { listPage } from '../utils/listPages';

export default function Studios() {
  const { t } = useTranslation();
  usePageTitle(listPage('studios').name);
  const api = import.meta.env.VITE_API_URL;
  const [studios, setStudios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  // A member who picked kinds at sign-up lands on their first one, unless the address asks for
  // something; "All" (or any chip) drops it.
  const [memberKind, setMemberKind] = useState(() => (params.has('kind') || params.has('q') ? null : firstUserKind()));
  const kind = kindFromParams(params) || memberKind;
  // ?q= prefills the search, unless it names a kind (the home page's older links do).
  const [search, setSearch] = useState(() => (kindFromParams(new URLSearchParams({ q: params.get('q') || '' })) ? '' : (params.get('q') || '').slice(0, 60)));
  const [locationFilter, setLocationFilter] = useState('');

  useEffect(() => {
    fetch(`${api}/studios`)
      .then(r => r.json())
      .then(d => setStudios(d.studios || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [api]);

  const chooseKind = (id) => {
    setMemberKind(null);
    const next = new URLSearchParams(params);
    next.delete('q');
    if (id) next.set('kind', id); else next.delete('kind');
    setParams(next, { replace: true });
  };

  const locations = useMemo(() => {
    const locs = new Set();
    studios.forEach(s => {
      if (s.city) locs.add(s.city);
      if (s.neighbourhood) locs.add(s.neighbourhood);
    });
    return [...locs].sort();
  }, [studios]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studios.filter(s => {
      if (kind && !kindsOf(s).some(k => k.id === kind)) return false;
      if (locationFilter && s.city !== locationFilter && s.neighbourhood !== locationFilter) return false;
      if (!q) return true;
      const services = (s.services || []).flatMap(k => [k, t(`services.${k}`)]);
      return [s.name, s.name_he, s.about, s.about_he, s.tagline, s.city, s.city_he, s.neighbourhood, ...services]
        .some(v => v?.toLowerCase().includes(q));
    });
  }, [studios, search, locationFilter, kind, t]);

  const chip = (active, k) => (active
    ? { background: k?.bg ?? 'var(--color-ink-900)', color: k?.fg ?? 'var(--color-cream)', borderColor: 'var(--color-ink-900)' }
    : undefined);

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-5xl mx-auto">
        <PageHeader title={t('studios.findYourStudio')} sub={t('studios.subtitle')} />

        {/* the kinds of mover */}
        <section aria-labelledby="kinds-q" className="mb-6">
          <h2 id="kinds-q" className="landing-script text-2xl sm:text-3xl leading-none text-brand-700 dark:text-brand-400 mb-3">{t('landing.scroll.tagline')}</h2>
          <div className="flex flex-wrap gap-2">
            {[null, ...KINDS.map(k => k.id)].map(id => {
              const active = kind === id;
              return (
                <button key={id || 'all'} type="button" onClick={() => chooseKind(id)} aria-pressed={active}
                  className="inline-flex items-center gap-2 rounded-full border-2 border-ink-200 bg-surface px-4 py-2 text-sm font-semibold text-ink-800 transition-colors hover:border-ink-900"
                  style={chip(active, id && KIND[id])}>
                  {id && <span aria-hidden="true" className="h-3 w-3 rounded-full border border-ink-900/30" style={{ background: KIND[id].bg }} />}
                  {t(`studios.kinds.${id || 'all'}`)}
                </button>
              );
            })}
          </div>
        </section>

        {/* search + place */}
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <label className="relative flex-1">
            <span className="sr-only">{t('studios.searchPlaceholder')}</span>
            <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-400" strokeWidth={2} aria-hidden="true" />
            <input
              type="search"
              placeholder={t('studios.searchPlaceholder')}
              value={search}
              maxLength={60}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-surface rounded-full ps-11 pe-4 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
            />
          </label>
          {locations.length > 0 && (
            <select
              value={locationFilter}
              onChange={e => setLocationFilter(e.target.value)}
              aria-label={t('studios.allLocations')}
              className="bg-surface rounded-full px-5 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 text-ink-700 transition-colors"
            >
              <option value="">{t('studios.allLocations')}</option>
              {locations.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          )}
        </div>

        {loading ? (
          <p className="text-ink-500 text-center pt-12">{t('common.loading')}</p>
        ) : filtered.length === 0 ? (
          <EmptyState Art={StudioArt}
            title={search ? t('studios.noStudiosFor', { q: search }) : t('studios.emptyTitle')}
            body={t('studios.emptyBody')}
            action={(kind || search || locationFilter) && (
              <Button tone="dark" arrow={false} onClick={() => { setSearch(''); setLocationFilter(''); chooseKind(null); }}>{t('studios.seeAll')}</Button>
            )} />
        ) : (
          <>
            <h2 className="text-lg font-bold text-ink-900 mb-4" aria-live="polite">
              {t('studios.countStudios', { count: filtered.length })}
              {kind && ` · ${t(`studios.kinds.${kind}`)}`}
              {search && ` · "${search}"`}
              {locationFilter && ` · ${locationFilter}`}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map(s => <StudioCard key={s.id} studio={s} />)}
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
