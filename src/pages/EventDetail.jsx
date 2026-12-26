// src/pages/EventDetail.jsx — one group event and who's coming. The event's title is the page's
// poster title on the "Pack Animal" band; dates and replies are Tags.
import authFetch from '../utils/authFetch';
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, HelpCircle, X, CalendarDays, Clock, MapPin, ArrowLeft } from 'lucide-react';
import Navbar from '../components/NavBar';
import { inputClass } from '../components/AuthShell';
import { EmptyState, Button, Tag, SiteFooter } from '../components/ui';
import { PackBand, Notice, Initial } from '../components/CommunityBits';
import { quiet, dateLocale } from '../utils/community';
import { PackArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

const api = import.meta.env.VITE_API_URL;

// A reply's look: its icon and the Tag tone. The word comes from groups.event.<status>.
const STATUS = {
  going:     { Icon: Check,      tone: 'sage' },
  maybe:     { Icon: HelpCircle, tone: 'orange' },
  not_going: { Icon: X,          tone: 'cream' },
};

function StatusTag({ status }) {
  const { t } = useTranslation();
  const s = STATUS[status];
  if (!s) return null;
  return <Tag tone={s.tone} icon={s.Icon}>{t(`groups.event.${status}`)}</Tag>;
}

export default function EventDetail() {
  const { eventId } = useParams();
  const { t, i18n } = useTranslation();
  const [event, setEvent] = useState(null);
  const [rsvps, setRsvps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [myStatus, setMyStatus] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');

  usePageTitle(event ? event.title : t('groups.event.pageTitle'));

  const userId = Number(localStorage.getItem('userId'));
  const userRole = localStorage.getItem('userRole');
  const isUser = userRole === 'user';

  useEffect(() => {
    fetch(`${api}/events/${eventId}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) { setLoading(false); return; }
        setEvent(d.event);
        setRsvps(d.rsvps || []);
        const mine = d.rsvps.find(r => r.user_id === userId);
        setMyStatus(mine?.status || null);
        setEditForm({
          title: d.event.title,
          description: d.event.description || '',
          datetime: new Date(d.event.datetime).toISOString().slice(0, 16),
          location: d.event.location || '',
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  function flash(m, type = 'success') {
    setMsg(m); setMsgType(type);
    setTimeout(() => setMsg(''), 4000);
  }

  async function rsvp(status) {
    try {
      const res = await authFetch(`${api}/events/${eventId}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(t('groups.event.rsvpFailed'));
      setMyStatus(status);
      // Update rsvps list
      const userName = localStorage.getItem('userName');
      setRsvps(prev => {
        const filtered = prev.filter(r => r.user_id !== userId);
        return [...filtered, { user_id: userId, name: userName, status }];
      });
      flash(t('groups.event.marked', { status: t(`groups.event.${status}`) }));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function removeRsvp() {
    try {
      await authFetch(`${api}/events/${eventId}/rsvp`, { method: 'DELETE' });
      setMyStatus(null);
      setRsvps(prev => prev.filter(r => r.user_id !== userId));
      flash(t('groups.event.removed'));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function saveEdit(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/events/${eventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...editForm, datetime: new Date(editForm.datetime).toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEvent(prev => ({ ...prev, ...data.event }));
      setEditing(false);
      flash(t('groups.event.updated'));
    } catch (e) { flash(e.message, 'error'); }
  }

  const back = (to, label) => (
    <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-900 hover:underline">
      <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {label}
    </Link>
  );

  if (loading) return (
    <div className="min-h-screen bg-cream"><Navbar />
      <p className="pt-32 text-center text-ink-500">{t('common.loading')}</p>
    </div>
  );

  if (!event) return (
    <div className="min-h-screen bg-cream flex flex-col"><Navbar />
      <main className="flex-1 pt-28 pb-16 px-4">
        <EmptyState Art={PackArt} title={t('groups.event.notFound')} body={t('groups.event.notFoundBody')} action={back('/groups', t('groups.profile.back'))} />
      </main>
      <SiteFooter />
    </div>
  );

  const locale = dateLocale(i18n.language);
  const friendlyDate = new Date(event.datetime).toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const friendlyTime = new Date(event.datetime).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const isPast = new Date(event.datetime) < new Date();
  const goingCount = rsvps.filter(r => r.status === 'going').length;
  const maybeCount = rsvps.filter(r => r.status === 'maybe').length;

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-3xl mx-auto">

        {msg && <Notice type={msgType}>{msg}</Notice>}

        {/* Breadcrumb */}
        <div className="mb-6">
          {back(`/groups/${event.group_id}`, <>{event.cover_emoji && <span aria-hidden="true">{event.cover_emoji}</span>} <bdi>{event.group_name}</bdi></>)}
        </div>

        {/* Event header: the pack band */}
        <PackBand title={event.title}>
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {isPast && <Tag tone="ink">{t('groups.profile.past')}</Tag>}
            <Tag tone="cream" icon={CalendarDays}>{friendlyDate}</Tag>
            <Tag tone="cream" icon={Clock}><span className="tabular-nums">{friendlyTime}</span></Tag>
            {event.location && <Tag tone="cream" icon={MapPin}><bdi>{event.location}</bdi></Tag>}
          </div>
          {event.creator_name && <p className="mt-3 text-sm">{t('groups.event.createdBy', { name: event.creator_name })}</p>}
        </PackBand>

        <div className={`${quiet} p-6 mb-6`}>
          {event.description && <p dir="auto" className="mb-5 text-ink-700 whitespace-pre-wrap">{event.description}</p>}

          {/* RSVP counts */}
          <div className="flex flex-wrap gap-1.5">
            <Tag tone="sage" icon={Check}>{t('groups.profile.going', { count: goingCount })}</Tag>
            <Tag tone="orange" icon={HelpCircle}>{t('groups.profile.maybe', { count: maybeCount })}</Tag>
          </div>

          {/* RSVP buttons */}
          {isUser && !isPast && (
            <div className="mt-5 pt-5 border-t-2 border-ink-100">
              {myStatus ? (
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-semibold text-ink-700">{t('groups.event.yourReply')}</span>
                  <StatusTag status={myStatus} />
                  <span className="text-sm text-ink-600">{t('groups.event.change')}</span>
                  {['going', 'maybe', 'not_going'].filter(s => s !== myStatus).map(s => (
                    <button key={s} type="button" onClick={() => rsvp(s)}
                      className="text-sm font-bold text-ink-900 underline hover:no-underline">
                      {t(`groups.event.${s}`)}
                    </button>
                  ))}
                  <button type="button" onClick={removeRsvp} className="text-sm font-bold text-rose-700 dark:text-rose-400 underline hover:no-underline">{t('groups.event.remove')}</button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-ink-700 me-1">{t('groups.event.reply')}</span>
                  {['going', 'maybe', 'not_going'].map(s => {
                    const { Icon } = STATUS[s];
                    return (
                      <button key={s} type="button" onClick={() => rsvp(s)}
                        className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink-900 bg-surface px-4 py-2 text-sm font-bold text-ink-900 hover:bg-cream transition-colors">
                        <Icon className="w-4 h-4" aria-hidden="true" /> {t(`groups.event.${s}`)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Edit form */}
        {editing && (
          <div className={`${quiet} p-6 mb-6`}>
            <h2 className="font-bold text-lg text-ink-900 mb-4">{t('groups.event.editTitle')}</h2>
            <form onSubmit={saveEdit} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.event.title')}</span>
                <input className={inputClass}
                  value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} required />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.profile.datetime')}</span>
                <input type="datetime-local" className={inputClass}
                  value={editForm.datetime} onChange={e => setEditForm(f => ({ ...f, datetime: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.profile.location')}</span>
                <input className={inputClass}
                  placeholder={t('groups.event.locationPlaceholder')}
                  value={editForm.location} onChange={e => setEditForm(f => ({ ...f, location: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">{t('groups.profile.eventDescription')}</span>
                <textarea rows={3} className={inputClass}
                  value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} />
              </label>
              <div className="flex items-center gap-4">
                <Button type="submit" arrow={false}>{t('common.save')}</Button>
                <button type="button" onClick={() => setEditing(false)} className="text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline">{t('common.cancel')}</button>
              </div>
            </form>
          </div>
        )}

        {/* Attendees */}
        {rsvps.length > 0 && (
          <section className={`${quiet} overflow-hidden mb-6`} aria-labelledby="event-attendees">
            <div className="px-6 py-4 border-b-2 border-ink-100">
              <h2 id="event-attendees" className="font-bold text-lg text-ink-900">{t('groups.event.attendees')}</h2>
            </div>
            <ul className="divide-y-2 divide-ink-100">
              {rsvps.map(r => (
                <li key={r.user_id} className="flex items-center justify-between gap-3 px-6 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Initial name={r.name} />
                    <span dir="auto" className="text-sm font-semibold text-ink-900 truncate">{r.name}</span>
                  </div>
                  <StatusTag status={r.status} />
                </li>
              ))}
            </ul>
          </section>
        )}

      </main>
      <SiteFooter />
    </div>
  );
}
