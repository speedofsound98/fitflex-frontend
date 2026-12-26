// src/pages/Groups.jsx — browse & create groups. The list's accent is the home page's
// "Pack Animal" scene (src/utils/community.js): green bands on the cards, the yellow Join button.
import authFetch from '../utils/authFetch';
import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, MapPin, Users, Plus, CheckCircle2, Lock } from 'lucide-react';
import Navbar from '../components/NavBar';
import Toggle from '../components/Toggle';
import { inputClass } from '../components/AuthShell';
import { PageHeader, EmptyState, Button, Tag, SiteFooter } from '../components/ui';
import { Notice } from '../components/CommunityBits';
import { PACK, packButton, quiet } from '../utils/community';
import { PackArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

const api = import.meta.env.VITE_API_URL;

const SPORT_TYPES = [
  'Yoga', 'Pilates', 'HIIT', 'Cycling', 'Boxing',
  'Swimming', 'CrossFit', 'Dance', 'Martial Arts',
  'Shiatsu', 'Running', 'Football', 'Basketball',
  'Tennis', 'Other',
];

const EMOJIS = ['🏃', '⚽', '🏀', '🎾', '🏊', '🚴', '🥊', '🧘', '🤸', '💪', '🏋️', '🥋', '💃', '🏌️', '🎽'];

function GroupCard({ group, myGroupIds, onJoin, onLeave, isLoggedIn }) {
  const { t } = useTranslation();
  const isMember = myGroupIds.has(group.id);
  return (
    <article className="pop-card flex flex-col overflow-hidden rounded-2xl bg-surface">
      <Link to={`/groups/${group.id}`} className="group flex flex-1 flex-col">
        <div className="flex items-end justify-between gap-3 px-5 pt-4 pb-2 min-h-[5.5rem]" style={{ background: PACK.bg, color: PACK.fg }}>
          <span aria-hidden="true" className="page-initial">{(group.name || '?').trim().charAt(0)}</span>
          <span className="flex items-center gap-2 pb-2">
            {group.sport_type && <span className="text-xs font-bold uppercase tracking-wide">{t(`groups.sports.${group.sport_type}`, group.sport_type)}</span>}
            {group.cover_emoji && <span aria-hidden="true" className="text-2xl leading-none">{group.cover_emoji}</span>}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-2 px-5 pt-4">
          <h3 dir="auto" className="text-lg font-bold leading-tight text-ink-900 group-hover:underline">{group.name}</h3>
          {group.city && (
            <p className="flex items-center gap-1 text-sm text-ink-600">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <bdi>{group.city}</bdi>
            </p>
          )}
          {group.description && <p dir="auto" className="line-clamp-2 text-sm text-ink-600">{group.description}</p>}
        </div>
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3 pb-5">
        <div className="flex flex-wrap gap-1.5">
          <Tag tone="sage" icon={Users}>{t('groups.members', { count: group.member_count ?? 0 })}</Tag>
          {isMember && <Tag tone="cream" icon={CheckCircle2}>{t('groups.joinedTag')}</Tag>}
          {group.is_private && <Tag tone="ink" icon={Lock}>{t('groups.private')}</Tag>}
        </div>
        {isLoggedIn && (
          isMember ? (
            <button type="button" onClick={e => { e.preventDefault(); onLeave(group.id); }}
              aria-label={t('groups.list.leaveName', { name: group.name })}
              className="text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline">
              {t('groups.leave')}
            </button>
          ) : (
            !group.is_private && (
              <Button size="sm" arrow={false} style={packButton}
                aria-label={t('groups.list.joinName', { name: group.name })}
                onClick={e => { e.preventDefault(); onJoin(group.id, group.name); }}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {t('groups.join')}
              </Button>
            )
          )
        )}
      </div>
    </article>
  );
}

export default function Groups() {
  const { t } = useTranslation();
  usePageTitle(t('groups.pageTitle'));
  const [groups, setGroups] = useState([]);
  const [myGroups, setMyGroups] = useState([]);
  const [search, setSearch] = useState('');
  const [sportFilter, setSportFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', sport_type: '', city: '', description: '', cover_emoji: '🏃', is_private: false, is_feed_public: false });
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const uid = localStorage.getItem('userId');
    const role = localStorage.getItem('userRole');
    setUserId(uid);
    // Show join/leave for any logged-in non-studio account
    setIsLoggedIn(!!uid && role !== 'studio');
  }, []);

  useEffect(() => {
    fetch(`${api}/groups`)
      .then(r => r.json())
      .then(d => setGroups(d.groups || []));
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !userId) return;
    authFetch(`${api}/users/${userId}/groups`)
      .then(r => r.json())
      .then(d => setMyGroups(d.groups || []));
  }, [isLoggedIn, userId]);

  const myGroupIds = useMemo(() => new Set(myGroups.map(g => g.id)), [myGroups]);

  const filtered = useMemo(() => {
    return groups.filter(g => {
      const q = search.toLowerCase();
      const matchSearch = !q || g.name.toLowerCase().includes(q) || (g.description || '').toLowerCase().includes(q) || (g.city || '').toLowerCase().includes(q);
      const matchSport = !sportFilter || g.sport_type === sportFilter;
      const matchCity = !cityFilter || (g.city || '').toLowerCase().includes(cityFilter.toLowerCase());
      return matchSearch && matchSport && matchCity;
    });
  }, [groups, search, sportFilter, cityFilter]);

  async function joinGroup(groupId, groupName) {
    if (!isLoggedIn) return;
    try {
      const res = await authFetch(`${api}/groups/${groupId}/join`, { method: 'POST' });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      setGroups(prev => prev.map(g => g.id === groupId ? { ...g, member_count: g.member_count + 1 } : g));
      setMyGroups(prev => {
        const g = groups.find(g => g.id === groupId);
        return [...prev, { ...(g || {}), id: groupId, name: groupName, role: 'member' }];
      });
      setMsgType('success');
      setMsg(t('groups.list.joined', { name: groupName }));
    } catch (e) { setMsgType('error'); setMsg(e.message); }
  }

  async function leaveGroup(groupId) {
    try {
      await authFetch(`${api}/groups/${groupId}/leave`, { method: 'DELETE' });
      setGroups(prev => prev.map(g => g.id === groupId ? { ...g, member_count: Math.max(0, g.member_count - 1) } : g));
      setMyGroups(prev => prev.filter(g => g.id !== groupId));
      setMsgType('success');
      setMsg(t('groups.list.left'));
    } catch (e) { setMsgType('error'); setMsg(e.message); }
  }

  async function createGroup(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('groups.list.createFailed'));
      setGroups(prev => [{ ...data.group, member_count: 1 }, ...prev]);
      setMyGroups(prev => [{ ...data.group, member_count: 1, role: 'admin' }, ...prev]);
      setShowCreate(false);
      setForm({ name: '', sport_type: '', city: '', description: '', cover_emoji: '🏃', is_private: false, is_feed_public: false });
      setMsgType('success');
      setMsg(t('groups.list.created', { name: data.group.name }));
    } catch (e) {
      setMsgType('error');
      setMsg(e.message);
    }
  }

  const filtering = !!(search || sportFilter || cityFilter);

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-6xl mx-auto">

        <div className="flex items-end justify-between flex-wrap gap-4" style={{ '--title-shadow': '#a9cbbd' }}>
          <PageHeader title={t('groups.title')} sub={t('groups.sub')} />
          {isLoggedIn && (
            <Button arrow={false} className="mb-8" aria-expanded={showCreate} onClick={() => setShowCreate(o => !o)}>
              <Plus className="w-4 h-4" aria-hidden="true" /> {t('groups.list.create')}
            </Button>
          )}
        </div>

        {msg && <Notice type={msgType}>{msg}</Notice>}

        {/* Create group form */}
        {showCreate && (
          <div className={`${quiet} p-6 mb-10`}>
            <h2 className="font-bold text-lg text-ink-900 mb-4">{t('groups.form.newTitle')}</h2>
            <form onSubmit={createGroup} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.name')} *</span>
                <input className={inputClass}
                  placeholder={t('groups.form.namePlaceholder')} value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.sport')}</span>
                <select className={`${inputClass} !bg-surface`}
                  value={form.sport_type} onChange={e => setForm(f => ({ ...f, sport_type: e.target.value }))}>
                  <option value="">{t('groups.form.select')}</option>
                  {SPORT_TYPES.map(s => <option key={s} value={s}>{t(`groups.sports.${s}`, s)}</option>)}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.city')}</span>
                <input className={inputClass}
                  placeholder={t('groups.form.cityPlaceholder')} value={form.city}
                  onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
              </label>

              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.description')}</span>
                <textarea rows={2} className={inputClass}
                  placeholder={t('groups.form.descriptionPlaceholder')} value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </label>

              <fieldset className="flex flex-col gap-1.5">
                <legend className="text-sm font-medium text-ink-700 mb-1.5">{t('groups.form.emoji')}</legend>
                <div className="flex flex-wrap gap-2">
                  {EMOJIS.map(emoji => (
                    <button key={emoji} type="button" aria-label={emoji} aria-pressed={form.cover_emoji === emoji}
                      onClick={() => setForm(f => ({ ...f, cover_emoji: emoji }))}
                      className={`text-xl p-1.5 rounded-xl border-2 transition-colors ${form.cover_emoji === emoji ? 'border-ink-900 bg-cream' : 'border-transparent hover:border-ink-200'}`}>
                      {emoji}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 gap-3 content-start">
                <div className="flex items-center justify-between p-3 rounded-2xl border-2 border-ink-100">
                  <span className="text-sm font-medium text-ink-700">{form.is_private ? t('groups.form.privateGroup') : t('groups.form.publicGroup')}</span>
                  <Toggle label={t('groups.form.privateLabel')} checked={form.is_private} onChange={() => setForm(f => ({ ...f, is_private: !f.is_private }))} />
                </div>
                <div className="flex items-center justify-between p-3 rounded-2xl border-2 border-ink-100">
                  <span className="text-sm font-medium text-ink-700">{form.is_feed_public ? t('groups.form.publicFeed') : t('groups.form.membersFeed')}</span>
                  <Toggle label={t('groups.form.feedLabel')} checked={form.is_feed_public} onChange={() => setForm(f => ({ ...f, is_feed_public: !f.is_feed_public }))} />
                </div>
              </div>

              <div className="md:col-span-2 flex items-center gap-4">
                <Button type="submit" arrow={false}>{t('groups.form.submit')}</Button>
                <button type="button" onClick={() => setShowCreate(false)} className="text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline">{t('common.cancel')}</button>
              </div>
            </form>
          </div>
        )}

        {/* My groups */}
        {isLoggedIn && myGroups.length > 0 && (
          <section className="mb-12" aria-labelledby="my-groups">
            <h2 id="my-groups" className="text-lg font-bold text-ink-900 mb-4">{t('groups.list.myGroups')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {myGroups.map(g => <GroupCard key={g.id} group={g} myGroupIds={myGroupIds} onJoin={joinGroup} onLeave={leaveGroup} isLoggedIn={isLoggedIn} />)}
            </div>
          </section>
        )}

        {/* Search & filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <label className="relative flex-1">
            <span className="sr-only">{t('groups.list.search')}</span>
            <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-400" strokeWidth={2} aria-hidden="true" />
            <input type="search" className="w-full bg-surface rounded-full ps-11 pe-4 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
              placeholder={t('groups.list.search')} value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          <select aria-label={t('groups.list.allSports')}
            className="bg-surface rounded-full px-5 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 text-ink-700 transition-colors"
            value={sportFilter} onChange={e => setSportFilter(e.target.value)}>
            <option value="">{t('groups.list.allSports')}</option>
            {SPORT_TYPES.map(s => <option key={s} value={s}>{t(`groups.sports.${s}`, s)}</option>)}
          </select>
          <label>
            <span className="sr-only">{t('groups.list.city')}</span>
            <input className="w-full bg-surface rounded-full px-5 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
              placeholder={t('groups.list.city')} value={cityFilter} onChange={e => setCityFilter(e.target.value)} />
          </label>
        </div>

        {/* All groups */}
        <section aria-labelledby="all-groups">
          <h2 id="all-groups" className="text-lg font-bold text-ink-900 mb-4" aria-live="polite">
            {filtering ? t('groups.list.results', { count: filtered.length }) : t('groups.list.allGroups')}
          </h2>
          {filtered.length === 0 ? (
            <EmptyState Art={PackArt}
              title={t('groups.list.emptyTitle')}
              body={filtering ? t('groups.list.emptyBody') : (isLoggedIn ? t('groups.list.emptyFirst') : null)}
              action={filtering ? (
                <Button tone="dark" arrow={false} onClick={() => { setSearch(''); setSportFilter(''); setCityFilter(''); }}>{t('groups.list.clearFilters')}</Button>
              ) : isLoggedIn ? (
                <Button arrow={false} onClick={() => setShowCreate(true)}>{t('groups.list.create')}</Button>
              ) : null} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map(g => <GroupCard key={g.id} group={g} myGroupIds={myGroupIds} onJoin={joinGroup} onLeave={leaveGroup} isLoggedIn={isLoggedIn} />)}
            </div>
          )}
        </section>

      </main>
      <SiteFooter />
    </div>
  );
}
