// src/pages/GroupProfile.jsx — group detail page. The group's name is the page's poster title,
// on the home page's "Pack Animal" band (src/components/CommunityBits.jsx).
import authFetch from '../utils/authFetch';
import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MessageCircle, CalendarDays, Users, MapPin, Lock, Plus, ArrowLeft, Check, HelpCircle,
} from 'lucide-react';
import Navbar from '../components/NavBar';
import Toggle from '../components/Toggle';
import { inputClass } from '../components/AuthShell';
import { EmptyState, Button, Tag, SiteFooter } from '../components/ui';
import { PackBand, Notice, Initial } from '../components/CommunityBits';
import { packButton, bandPill, quiet, dateLocale } from '../utils/community';
import { PackArt, RunArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';
import GroupFeed from '../components/GroupFeed';

const api = import.meta.env.VITE_API_URL;

const SPORT_TYPES = [
  'Yoga', 'Pilates', 'HIIT', 'Cycling', 'Boxing',
  'Swimming', 'CrossFit', 'Dance', 'Martial Arts',
  'Shiatsu', 'Running', 'Football', 'Basketball',
  'Tennis', 'Other',
];

const EMOJIS = ['🏃', '⚽', '🏀', '🎾', '🏊', '🚴', '🥊', '🧘', '🤸', '💪', '🏋️', '🥋', '💃', '🏌️', '🎽'];

export default function GroupProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventForm, setEventForm] = useState({ title: '', description: '', datetime: '', location: '' });

  function nextHour() {
    const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  }

  usePageTitle(group ? group.name : t('groups.profile.pageTitle'));

  const userId = Number(localStorage.getItem('userId'));
  const userRole = localStorage.getItem('userRole');
  const isUser = userRole === 'user';

  useEffect(() => {
    fetch(`${api}/groups/${id}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) { setLoading(false); return; }
        setGroup(d.group);
        setMembers(d.members || []);
        fetch(`${api}/groups/${id}/events`)
          .then(r => r.json())
          .then(e => setEvents(e.events || []))
          .catch(() => {});
        setEditForm({
          name: d.group.name,
          sport_type: d.group.sport_type || '',
          city: d.group.city || '',
          description: d.group.description || '',
          cover_emoji: d.group.cover_emoji || '🏃',
          is_private: d.group.is_private || false,
          is_feed_public: d.group.is_feed_public || false,
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const myMembership = members.find(m => m.id === userId);
  const isMember = !!myMembership;
  const isAdmin = myMembership?.role === 'admin';
  const [activeTab, setActiveTab] = useState('feed');

  const TABS = [
    { key: 'feed', label: t('groups.profile.feed'), icon: MessageCircle },
    { key: 'events', label: t('groups.profile.events'), icon: CalendarDays },
    { key: 'members', label: t('groups.profile.members'), icon: Users },
  ];

  function flash(m, type = 'success') {
    setMsg(m); setMsgType(type);
    setTimeout(() => setMsg(''), 4000);
  }

  async function join() {
    try {
      const res = await authFetch(`${api}/groups/${id}/join`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMembers(prev => [...prev, { id: userId, name: localStorage.getItem('userName'), role: 'member', joined_at: new Date() }]);
      setGroup(g => ({ ...g, member_count: g.member_count + 1 }));
      flash(t('groups.profile.joinedMsg'));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function leave() {
    if (!confirm(t('groups.profile.confirmLeave'))) return;
    try {
      await authFetch(`${api}/groups/${id}/leave`, { method: 'DELETE' });
      setMembers(prev => prev.filter(m => m.id !== userId));
      setGroup(g => ({ ...g, member_count: g.member_count - 1 }));
      flash(t('groups.profile.leftMsg'));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function createEvent(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/groups/${id}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...eventForm, datetime: new Date(eventForm.datetime).toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEvents(prev => [...prev, { ...data.event, going_count: 0, maybe_count: 0 }].sort((a, b) => new Date(a.datetime) - new Date(b.datetime)));
      setShowEventForm(false);
      setEventForm({ title: '', description: '', datetime: '', location: '' });
      flash(t('groups.profile.eventCreated'));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function deleteGroup() {
    if (!confirm(t('groups.profile.confirmDelete'))) return;
    try {
      await authFetch(`${api}/groups/${id}`, { method: 'DELETE' });
      navigate('/groups');
    } catch (e) { flash(e.message, 'error'); }
  }

  async function saveEdit(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/groups/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGroup(data.group);
      setEditing(false);
      flash(t('groups.profile.updated'));
    } catch (e) { flash(e.message, 'error'); }
  }

  const back = (label) => (
    <Link to="/groups" className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-900 hover:underline">
      <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {label}
    </Link>
  );

  if (loading) return (
    <div className="min-h-screen bg-cream"><Navbar />
      <p className="pt-32 text-center text-ink-500">{t('common.loading')}</p>
    </div>
  );

  if (!group) return (
    <div className="min-h-screen bg-cream flex flex-col"><Navbar />
      <main className="flex-1 pt-28 pb-16 px-4">
        <EmptyState Art={PackArt} title={t('groups.profile.notFound')} body={t('groups.profile.notFoundBody')} action={back(t('groups.profile.back'))} />
      </main>
      <SiteFooter />
    </div>
  );

  const fmtDay = (d) => new Date(d).toLocaleDateString(dateLocale(i18n.language), { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtTime = (d) => new Date(d).toLocaleTimeString(dateLocale(i18n.language), { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-4xl mx-auto">

        {msg && <Notice type={msgType}>{msg}</Notice>}

        {/* Group header: the pack band */}
        <PackBand
          title={group.name}
          before={group.cover_emoji && <span aria-hidden="true" className="block text-4xl leading-none mb-3">{group.cover_emoji}</span>}
          actions={<>
            {isAdmin && (
              <>
                <button type="button" onClick={() => setEditing(o => !o)} aria-expanded={editing} className={bandPill}>
                  {t('groups.profile.edit')}
                </button>
                <button type="button" onClick={deleteGroup}
                  className="inline-flex items-center rounded-full border-2 px-4 py-2 text-sm font-bold transition-opacity hover:opacity-90"
                  style={{ background: '#ffffff', color: '#be123c', borderColor: '#ffffff' }}>
                  {t('groups.profile.delete')}
                </button>
              </>
            )}
            {isUser && !isMember && !group.is_private && (
              <Button arrow={false} onClick={join} style={packButton}>{t('groups.profile.join')}</Button>
            )}
            {isUser && isMember && !isAdmin && (
              <button type="button" onClick={leave} className={bandPill}>{t('groups.leave')}</button>
            )}
          </>}>
          <div className="flex flex-wrap items-center gap-1.5 mt-4">
            {group.sport_type && <Tag tone="cream">{t(`groups.sports.${group.sport_type}`, group.sport_type)}</Tag>}
            {group.city && <Tag tone="cream" icon={MapPin}><bdi>{group.city}</bdi></Tag>}
            <Tag tone="sage" icon={Users}>{t('groups.members', { count: group.member_count ?? 0 })}</Tag>
            {group.is_private && <Tag tone="ink" icon={Lock}>{t('groups.private')}</Tag>}
            {isMember && <Tag tone="cream" icon={Check}>{t('groups.joinedTag')}</Tag>}
          </div>
          {group.description && <p dir="auto" className="mt-4 max-w-xl text-base">{group.description}</p>}
        </PackBand>

        {/* Edit form */}
        {editing && (
          <div className={`${quiet} p-6 mb-8`}>
            <h2 className="font-bold text-lg text-ink-900 mb-4">{t('groups.form.editTitle')}</h2>
            <form onSubmit={saveEdit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.name')}</span>
                <input className={inputClass}
                  value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.sport')}</span>
                <select className={`${inputClass} !bg-surface`}
                  value={editForm.sport_type} onChange={e => setEditForm(f => ({ ...f, sport_type: e.target.value }))}>
                  <option value="">{t('groups.form.select')}</option>
                  {SPORT_TYPES.map(s => <option key={s} value={s}>{t(`groups.sports.${s}`, s)}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.city')}</span>
                <input className={inputClass}
                  value={editForm.city} onChange={e => setEditForm(f => ({ ...f, city: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-sm font-medium text-ink-700">{t('groups.form.description')}</span>
                <textarea rows={2} className={inputClass}
                  value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} />
              </label>
              <fieldset className="flex flex-col gap-1.5">
                <legend className="text-sm font-medium text-ink-700 mb-1.5">{t('groups.form.emoji')}</legend>
                <div className="flex flex-wrap gap-2">
                  {EMOJIS.map(emoji => (
                    <button key={emoji} type="button" aria-label={emoji} aria-pressed={editForm.cover_emoji === emoji}
                      onClick={() => setEditForm(f => ({ ...f, cover_emoji: emoji }))}
                      className={`text-xl p-1.5 rounded-xl border-2 transition-colors ${editForm.cover_emoji === emoji ? 'border-ink-900 bg-cream' : 'border-transparent hover:border-ink-200'}`}>
                      {emoji}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-1 gap-3 content-start md:col-span-1">
                <div className="flex items-center justify-between p-3 rounded-2xl border-2 border-ink-100">
                  <span className="text-sm font-medium text-ink-700">{editForm.is_private ? t('groups.form.privateGroup') : t('groups.form.publicGroup')}</span>
                  <Toggle label={t('groups.form.privateLabel')} checked={editForm.is_private} onChange={() => setEditForm(f => ({ ...f, is_private: !f.is_private }))} />
                </div>
                <div className="flex items-center justify-between p-3 rounded-2xl border-2 border-ink-100">
                  <span className="text-sm font-medium text-ink-700">{editForm.is_feed_public ? t('groups.form.publicFeed') : t('groups.form.membersFeed')}</span>
                  <Toggle label={t('groups.form.feedLabel')} checked={editForm.is_feed_public} onChange={() => setEditForm(f => ({ ...f, is_feed_public: !f.is_feed_public }))} />
                </div>
              </div>
              <div className="md:col-span-2 flex items-center gap-4">
                <Button type="submit" arrow={false}>{t('common.save')}</Button>
                <button type="button" onClick={() => setEditing(false)} className="text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline">{t('common.cancel')}</button>
              </div>
            </form>
          </div>
        )}

        {/* Tabs */}
        <div role="group" aria-label={t('groups.profile.sections')} className="flex flex-wrap gap-2 mb-6">
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button key={key} type="button" onClick={() => setActiveTab(key)} aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors
                  ${active ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-200 bg-surface text-ink-800 hover:border-ink-900'}`}>
                <Icon className="w-4 h-4" aria-hidden="true" /> {label}
              </button>
            );
          })}
        </div>

        {/* Feed tab */}
        {activeTab === 'feed' && (
          <GroupFeed groupId={id} isMember={isMember} isAdmin={isAdmin} />
        )}

        {/* Events tab */}
        {activeTab === 'events' && (
        <section className={`${quiet} overflow-hidden mb-6`} aria-labelledby="group-events">
          <div className="px-6 py-4 border-b-2 border-ink-100 flex items-center justify-between gap-3">
            <h2 id="group-events" className="font-bold text-lg text-ink-900">{t('groups.profile.events')}</h2>
            {isAdmin && (
              <button type="button" aria-expanded={showEventForm}
                onClick={() => { setShowEventForm(o => !o); setEventForm(f => ({ ...f, datetime: nextHour() })); }}
                className="inline-flex items-center gap-1 rounded-full border-2 border-ink-900 px-3 py-1.5 text-sm font-bold text-ink-900 hover:bg-cream transition-colors">
                <Plus className="w-4 h-4" aria-hidden="true" /> {t('groups.profile.newEvent')}
              </button>
            )}
          </div>

          {/* Create event form */}
          {showEventForm && (
            <div className="px-6 py-5 border-b-2 border-ink-100 bg-cream">
              <form onSubmit={createEvent} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className="text-sm font-medium text-ink-700">{t('groups.profile.eventTitle')} *</span>
                  <input className={`${inputClass} !bg-surface`}
                    placeholder={t('groups.profile.eventTitlePlaceholder')} value={eventForm.title}
                    onChange={e => setEventForm(f => ({ ...f, title: e.target.value }))} required />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-ink-700">{t('groups.profile.datetime')} *</span>
                  <input type="datetime-local" className={`${inputClass} !bg-surface`}
                    value={eventForm.datetime} onChange={e => setEventForm(f => ({ ...f, datetime: e.target.value }))} required />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-ink-700">{t('groups.profile.location')}</span>
                  <input className={`${inputClass} !bg-surface`}
                    placeholder={t('groups.profile.locationPlaceholder')} value={eventForm.location}
                    onChange={e => setEventForm(f => ({ ...f, location: e.target.value }))} />
                </label>
                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className="text-sm font-medium text-ink-700">{t('groups.profile.eventDescription')}</span>
                  <textarea rows={2} className={`${inputClass} !bg-surface`}
                    placeholder={t('groups.profile.eventDescriptionPlaceholder')}
                    value={eventForm.description} onChange={e => setEventForm(f => ({ ...f, description: e.target.value }))} />
                </label>
                <div className="md:col-span-2 flex items-center gap-4">
                  <Button type="submit" size="sm" arrow={false}>{t('groups.profile.createEvent')}</Button>
                  <button type="button" onClick={() => setShowEventForm(false)} className="text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline">{t('common.cancel')}</button>
                </div>
              </form>
            </div>
          )}

          {events.length === 0 ? (
            <EmptyState Art={RunArt} title={t('groups.profile.eventsEmpty')}
              body={isAdmin ? t('groups.profile.eventsEmptyAdmin') : t('groups.profile.eventsEmptyMember')} />
          ) : (
            <ul className="divide-y-2 divide-ink-100">
              {events.map(ev => {
                const isPast = new Date(ev.datetime) < new Date();
                return (
                  <li key={ev.id}>
                    <Link to={`/events/${ev.id}`} className="group flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-cream transition-colors">
                      <div className="min-w-0">
                        <p dir="auto" className={`font-bold group-hover:underline ${isPast ? 'text-ink-500' : 'text-ink-900'}`}>{ev.title}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Tag tone={isPast ? 'cream' : 'sky'} icon={CalendarDays}>{fmtDay(ev.datetime)} · <span className="tabular-nums">{fmtTime(ev.datetime)}</span></Tag>
                          {ev.location && <span className="flex items-center gap-1 text-sm text-ink-600"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><bdi>{ev.location}</bdi></span>}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tag tone="sage" icon={Check}>{t('groups.profile.going', { count: ev.going_count ?? 0 })}</Tag>
                        <Tag tone="orange" icon={HelpCircle}>{t('groups.profile.maybe', { count: ev.maybe_count ?? 0 })}</Tag>
                        {isPast && <Tag tone="ink">{t('groups.profile.past')}</Tag>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        )}

        {/* Members tab */}
        {activeTab === 'members' && (
        <section className={`${quiet} overflow-hidden`} aria-labelledby="group-members">
          <div className="px-6 py-4 border-b-2 border-ink-100">
            <h2 id="group-members" className="font-bold text-lg text-ink-900">{t('groups.profile.membersCount', { count: members.length })}</h2>
          </div>
          <ul className="divide-y-2 divide-ink-100">
            {members.map(m => (
              <li key={m.id} className="flex items-center justify-between gap-3 px-6 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Initial name={m.name} />
                  <span dir="auto" className="text-sm font-semibold text-ink-900 truncate">{m.name}</span>
                </div>
                {m.role === 'admin' && <Tag tone="blush">{t('groups.admin')}</Tag>}
              </li>
            ))}
          </ul>
        </section>
        )}

        <div className="mt-8">{back(t('groups.profile.backAll'))}</div>

      </main>
      <SiteFooter />
    </div>
  );
}
