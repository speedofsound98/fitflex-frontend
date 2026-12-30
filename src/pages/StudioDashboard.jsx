// src/pages/StudioDashboard.jsx
import authFetch from '../utils/authFetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays, CalendarCheck, BarChart3, Building2, Users, Megaphone,
  CheckCircle2, Plus, MapPin, Phone, Globe, AtSign, TrendingUp, Ticket,
  LayoutDashboard, Pencil, Trash2,
} from 'lucide-react';
import Navbar from '../components/NavBar';
import Toggle from '../components/Toggle';
import usePageTitle from '../hooks/usePageTitle';
import AppointmentMatrix from '../components/AppointmentMatrix';
import { inputClass } from '../components/AuthShell';
import { Button, Tag, PageHeader, EmptyState, SiteFooter } from '../components/ui';
import { Section, TabBar, Notice, Stat, outlineBtn, textBtn, dangerTextBtn, linkCls, labelCls, thCls, tdCls } from '../components/WorkTools';
import { StudioArt, ShiatsuArt, CreditsArt } from './home/Illustrations';

const SPORT_TYPES = [
  'Yoga', 'Pilates', 'HIIT', 'Cycling', 'Boxing',
  'Swimming', 'CrossFit', 'Dance', 'Martial Arts',
  'Shiatsu', 'Running', 'Other',
];

function nextHour() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d.toISOString().slice(0, 16);
}

const EMPTY_FORM = { name: '', datetime: nextHour(), sport_type: '', credit_cost: 1, capacity: '' };

const inputSmCls = `${inputClass} !py-2`;

export default function StudioDashboard() {
  const navigate = useNavigate();
  const role = localStorage.getItem('userRole');
  const studioId = localStorage.getItem('userId');
  const studioName = localStorage.getItem('userName');
  const api = import.meta.env.VITE_API_URL;

  // ── Classes state ──
  const [classes, setClasses] = useState([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);

  // ── Profile state ──
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({
    about: '', phone: '', website: '', instagram: '', city: '', neighbourhood: '',
  });
  const [profileEditing, setProfileEditing] = useState(false);

  // ── Feedback ──
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'classes' | 'appointments' | 'analytics' | 'profile'
  const [offersAppointments, setOffersAppointments] = useState(false);
  const [openingHour, setOpeningHour] = useState(9);
  const [closingHour, setClosingHour] = useState(18);
  const [sessionMinutes, setSessionMinutes] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  usePageTitle('Studio Dashboard');
  const [messagingClassId, setMessagingClassId] = useState(null);
  const [messageText, setMessageText] = useState('');
  const [rosterClassId, setRosterClassId] = useState(null);
  const [roster, setRoster] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  // Guard: must be a studio with a valid numeric ID
  const studioIdNum = Number(studioId);
  useEffect(() => {
    if (role !== 'studio' || !studioId || !Number.isFinite(studioIdNum) || studioIdNum <= 0) {
      // Clear any stale/corrupt session and force re-login
      localStorage.removeItem('userId');
      localStorage.removeItem('userName');
      localStorage.removeItem('userRole');
      navigate('/login');
    }
  }, [role, studioId, studioIdNum, navigate]);

  // ── Fetch classes ──
  const fetchClasses = useCallback(async () => {
    if (!studioId) return;
    setClassesLoading(true);
    try {
      const res = await authFetch(`${api}/studios/${studioId}/classes`, { });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setClasses(data.classes || []);
    } catch (e) { setErr(e.message); }
    finally { setClassesLoading(false); }
  }, [api, studioId]);

  // ── Fetch profile ──
  const fetchProfile = useCallback(async () => {
    if (!studioId) return;
    try {
      const res = await authFetch(`${api}/studios/${studioId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProfile(data.studio);
      setProfileForm({
        about: data.studio.about || '',
        phone: data.studio.phone || '',
        website: data.studio.website || '',
        instagram: data.studio.instagram || '',
        city: data.studio.city || '',
        neighbourhood: data.studio.neighbourhood || '',
      });
      if (data.studio) {
        setOffersAppointments(data.studio.offers_appointments || false);
        setOpeningHour(data.studio.opening_hour ?? 9);
        setClosingHour(data.studio.closing_hour ?? 18);
        setSessionMinutes(Array.isArray(data.studio.session_minutes) ? data.studio.session_minutes : []);
      }
    } catch (e) { /* profile might not exist yet */ }
  }, [api, studioId]);

  const fetchAnalytics = useCallback(async () => {
    if (!studioId) return;
    try {
      const res = await authFetch(`${api}/studios/${studioId}/analytics`, { });
      const data = await res.json();
      if (res.ok) setAnalytics(data);
    } catch { /* ignore */ }
  }, [api, studioId]);

  useEffect(() => { fetchClasses(); fetchProfile(); fetchAnalytics(); }, [fetchClasses, fetchProfile, fetchAnalytics]);

  function flash(msg, type = 'success') {
    if (type === 'success') { setSuccess(msg); setErr(''); }
    else { setErr(msg); setSuccess(''); }
    setTimeout(() => { setSuccess(''); setErr(''); }, 4000);
  }

  // ── Create class ──
  async function createClass(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.datetime) { flash('Please fill in class name and date/time', 'error'); return; }
    const parsedDate = new Date(form.datetime);
    if (isNaN(parsedDate.getTime())) { flash('Invalid date/time', 'error'); return; }
    try {
      const res = await authFetch(`${api}/studios/${studioId}/classes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          datetime: parsedDate.toISOString(),
          sport_type: form.sport_type || null,
          credit_cost: Number(form.credit_cost) || 1,
          capacity: form.capacity ? Number(form.capacity) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create class');
      setForm({ ...EMPTY_FORM, datetime: nextHour() });
      flash('Class created!');
      fetchClasses();
    } catch (e) { flash(e.message, 'error'); }
  }

  // ── Edit class ──
  function startEdit(cls) {
    setEditingId(cls.id);
    setEditForm({
      name: cls.name,
      datetime: new Date(cls.datetime).toISOString().slice(0, 16),
      sport_type: cls.sport_type || '',
      credit_cost: cls.credit_cost,
      capacity: cls.capacity || '',
    });
  }

  async function saveEdit(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/classes/${editingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name.trim(),
          datetime: new Date(editForm.datetime).toISOString(),
          sport_type: editForm.sport_type || null,
          credit_cost: Number(editForm.credit_cost) || 1,
          capacity: editForm.capacity ? Number(editForm.capacity) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update class');
      setEditingId(null);
      setEditForm(null);
      flash('Class updated!');
      fetchClasses();
    } catch (e) { flash(e.message, 'error'); }
  }

  // ── Delete class ──
  async function deleteClass(id) {
    if (!confirm('Delete this class?')) return;
    try {
      const res = await authFetch(`${api}/classes/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete class');
      setClasses(prev => prev.filter(c => c.id !== id));
      flash('Class deleted.');
    } catch (e) { flash(e.message, 'error'); }
  }

  // ── Send class message ──
  async function sendMessage(classId) {
    if (!messageText.trim()) { flash('Please enter a message', 'error'); return; }
    try {
      const res = await authFetch(`${api}/classes/${classId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      setMessagingClassId(null);
      setMessageText('');
      flash(`Message sent to ${data.sent} booked user${data.sent !== 1 ? 's' : ''}!`);
    } catch (e) { flash(e.message, 'error'); }
  }

  async function fetchRoster(classId) {
    if (rosterClassId === classId) { setRosterClassId(null); return; }
    setRosterClassId(classId);
    setRosterLoading(true);
    try {
      const res = await authFetch(`${api}/classes/${classId}/attendees`);
      const data = await res.json();
      setRoster(data.attendees || []);
    } catch { setRoster([]); }
    finally { setRosterLoading(false); }
  }

  // ── Save profile ──
  async function saveProfile(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/studios/${studioId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile');
      setProfile(data.studio);
      setProfileEditing(false);
      flash('Profile saved!');
    } catch (e) { flash(e.message, 'error'); }
  }

  const TABS = [
    { key: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { key: 'classes', label: 'Classes', Icon: CalendarDays },
    { key: 'appointments', label: 'Appointments', Icon: CalendarCheck },
    { key: 'analytics', label: 'Analytics', Icon: BarChart3 },
    { key: 'profile', label: 'Studio Profile', Icon: Building2 },
  ];
  const openTab = (key) => { setActiveTab(key); if (key === 'overview' || key === 'analytics') fetchAnalytics(); };
  const when = (d) => (
    <span className="tabular-nums">
      {new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
      {' · '}{new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
    </span>
  );

  return (
    <>
    <div className="min-h-screen bg-paper">
      <Navbar />
      {/* English-only page, like the studio settings: keep it left-to-right in Hebrew too. */}
      <div className="pt-28 pb-16 px-4 max-w-5xl mx-auto" dir="ltr" lang="en">

        <PageHeader kicker={studioName ? 'Your studio' : undefined} title={<bdi>{studioName || 'Your studio'}</bdi>}>
          {profile?.verified && (
            <p className="mt-4"><Tag tone="sage" icon={CheckCircle2}>Verified</Tag></p>
          )}
        </PageHeader>

        {/* Feedback */}
        {err && <Notice type="error">{err}</Notice>}
        {success && <Notice>{success}</Notice>}

        <TabBar label="Studio dashboard" tabs={TABS} active={activeTab} onChange={openTab} />

        {/* ══════════════ OVERVIEW TAB ══════════════ */}
        {activeTab === 'overview' && (() => {
          const perClass = (analytics?.classes || [])
            .slice()
            .sort((a, b) => (b.booking_count || 0) - (a.booking_count || 0))
            .slice(0, 6);
          const maxCount = Math.max(1, ...perClass.map(c => c.booking_count || 0));
          const upcomingCount = classes.filter(c => new Date(c.datetime) >= new Date()).length;
          const OV_STATS = [
            { label: 'Total bookings', value: analytics?.totalBookings ?? '—', Icon: TrendingUp },
            { label: 'Credits earned', value: analytics?.totalRevenue ?? '—', Icon: Ticket },
            { label: 'Classes created', value: analytics?.classes?.length ?? classes.length, Icon: CalendarDays },
            { label: 'Upcoming classes', value: upcomingCount, Icon: CalendarCheck },
          ];
          const QUICK = [
            { label: 'Create a class', desc: 'Add a new session', Icon: Plus, go: 'classes' },
            { label: 'Appointments', desc: 'Manage bookable slots', Icon: CalendarCheck, go: 'appointments' },
            { label: 'View analytics', desc: 'Bookings & revenue', Icon: BarChart3, go: 'analytics' },
            { label: 'Edit profile', desc: 'Your public page', Icon: Building2, go: 'profile' },
          ];
          return (
            <div className="flex flex-col gap-6">
              {/* Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {OV_STATS.map(s => <Stat key={s.label} {...s} />)}
              </div>

              <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
                {/* Bookings per class (derived) */}
                <Section title="Top classes by bookings">
                  {perClass.length === 0 ? (
                    <p className="py-10 text-center text-sm text-ink-500">
                      Create classes and take bookings to see your top performers here.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {perClass.map(c => (
                        <li key={c.id} className="flex items-center gap-3">
                          <span className="w-28 sm:w-40 text-sm font-semibold text-ink-800 truncate shrink-0" dir="auto">{c.name}</span>
                          <div className="flex-1 bg-ink-100 rounded-full h-2.5 overflow-hidden" aria-hidden="true">
                            <div className="h-2.5 rounded-full bg-brand-500 transition-all duration-500"
                              style={{ width: `${Math.max(Math.round((c.booking_count / maxCount) * 100), 4)}%` }} />
                          </div>
                          <span className="text-sm font-bold text-ink-900 w-8 text-end shrink-0 tabular-nums">{c.booking_count}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>

                {/* Quick actions */}
                <section aria-labelledby="quick-actions">
                  <h2 id="quick-actions" className="text-lg font-bold text-ink-900 mb-4">Quick actions</h2>
                  <div className="grid grid-cols-2 gap-4">
                    {QUICK.map(({ label, desc, Icon, go }) => (
                      <button key={go} type="button" onClick={() => openTab(go)}
                        className="pop-card text-start bg-surface rounded-2xl p-4 transition-colors hover:bg-cream">
                        <p className="font-bold text-ink-900 text-sm flex items-center gap-1.5">
                          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {label}
                        </p>
                        <p className="text-xs text-ink-600 mt-1">{desc}</p>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          );
        })()}

        {/* ══════════════ CLASSES TAB ══════════════ */}
        {activeTab === 'classes' && (
          <div className="flex flex-col gap-6">
            {/* Create class form */}
            <Section title="Create a new class">
              <form onSubmit={createClass} className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Class name *</span>
                  <input className={inputClass}
                    placeholder="e.g. Morning Flow"
                    value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Date &amp; Time *</span>
                  <input type="datetime-local" className={inputClass}
                    value={form.datetime} onChange={e => setForm({...form, datetime: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Sport type</span>
                  <select className={inputClass}
                    value={form.sport_type} onChange={e => setForm({...form, sport_type: e.target.value})}>
                    <option value="">Select sport type</option>
                    {SPORT_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Credit cost <span className="font-normal text-ink-500 text-xs">(0 = free)</span></span>
                  <input type="number" min="0" className={`${inputClass} tabular-nums`}
                    value={form.credit_cost} onChange={e => setForm({...form, credit_cost: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className={labelCls}>Capacity <span className="font-normal text-ink-500 text-xs">(optional)</span></span>
                  <input type="number" min="1" placeholder="e.g. 20" className={`${inputClass} tabular-nums`}
                    value={form.capacity} onChange={e => setForm({...form, capacity: e.target.value})} />
                </label>

                <div className="md:col-span-2">
                  <Button type="submit">
                    <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" /> Create Class
                  </Button>
                </div>
              </form>
            </Section>

            {/* Class list */}
            <Section title="Your classes">
              {classesLoading ? (
                <p className="text-ink-500">Loading…</p>
              ) : classes.length === 0 ? (
                <EmptyState Art={StudioArt} title="No classes yet"
                  body="Create your first one above. It shows on your studio page for members to book." />
              ) : (
                <ul className="divide-y-2 divide-ink-100">
                  {classes.map(cls => (
                    <li key={cls.id} className="py-4 first:pt-0 last:pb-0">
                      {editingId === cls.id ? (
                        /* ── Inline edit form ── */
                        <form onSubmit={saveEdit} className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl bg-paper p-4">
                          <label className="flex flex-col gap-1">
                            <span className={labelCls}>Class name</span>
                            <input className={inputSmCls}
                              value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className={labelCls}>Date &amp; Time</span>
                            <input type="datetime-local" className={inputSmCls}
                              value={editForm.datetime} onChange={e => setEditForm({...editForm, datetime: e.target.value})} />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className={labelCls}>Sport type</span>
                            <select className={inputSmCls}
                              value={editForm.sport_type} onChange={e => setEditForm({...editForm, sport_type: e.target.value})}>
                              <option value="">Select</option>
                              {SPORT_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className={labelCls}>Credit cost (0 = free)</span>
                            <input type="number" min="0" className={`${inputSmCls} tabular-nums`}
                              value={editForm.credit_cost} onChange={e => setEditForm({...editForm, credit_cost: e.target.value})} />
                          </label>
                          <label className="flex flex-col gap-1 md:col-span-2">
                            <span className={labelCls}>Capacity</span>
                            <input type="number" min="1" className={`${inputSmCls} tabular-nums`}
                              value={editForm.capacity} onChange={e => setEditForm({...editForm, capacity: e.target.value})} />
                          </label>
                          <div className="md:col-span-2 flex flex-wrap gap-2">
                            <Button type="submit" size="sm">Save</Button>
                            <button type="button" onClick={() => setEditingId(null)} className={outlineBtn}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                        /* ── Class row ── */
                        <>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-ink-900 flex flex-wrap items-center gap-2">
                                <span dir="auto">{cls.name}</span>
                                {cls.sport_type && <Tag>{cls.sport_type}</Tag>}
                              </p>
                              <p className="text-sm text-ink-600 mt-0.5">
                                {when(cls.datetime)}
                                {' · '}<span className="tabular-nums">{cls.credit_cost} credit{cls.credit_cost !== 1 ? 's' : ''}</span>
                                {cls.capacity ? <span className="tabular-nums">{` · ${cls.capacity} spots`}</span> : ''}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-x-3 shrink-0">
                              <button type="button" onClick={() => startEdit(cls)} className={textBtn}>Edit</button>
                              <button type="button" onClick={() => fetchRoster(cls.id)} className={textBtn} aria-expanded={rosterClassId === cls.id}>
                                {rosterClassId === cls.id ? 'Hide roster' : 'Roster'}
                              </button>
                              <button type="button" onClick={() => { setMessagingClassId(cls.id); setMessageText(''); }} className={textBtn}>Message</button>
                              <button type="button" onClick={() => deleteClass(cls.id)} className={dangerTextBtn}>
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" /> Delete
                              </button>
                            </div>
                          </div>
                          {/* Roster panel */}
                          {rosterClassId === cls.id && (
                            <div className="mt-3 rounded-xl bg-paper p-4">
                              <p className="text-sm font-bold text-ink-900 mb-3 flex items-center gap-1.5">
                                <Users className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> Attendees {!rosterLoading && <span className="tabular-nums">({roster.length})</span>}
                              </p>
                              {rosterLoading ? (
                                <p className="text-sm text-ink-500">Loading…</p>
                              ) : roster.length === 0 ? (
                                <p className="text-sm text-ink-600">No bookings yet.</p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead className="border-b-2 border-ink-100">
                                      <tr>
                                        <th scope="col" className={thCls}>Name</th>
                                        <th scope="col" className={thCls}>Email</th>
                                        <th scope="col" className={thCls}>Phone</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-ink-100">
                                      {roster.map(u => (
                                        <tr key={u.booking_id}>
                                          <td className={`${tdCls} font-semibold text-ink-900`}><bdi>{u.name}</bdi></td>
                                          <td className={tdCls}><span dir="ltr">{u.email}</span></td>
                                          <td className={tdCls}>{u.phone ? <span dir="ltr">{u.phone}</span> : '—'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Message panel */}
                          {messagingClassId === cls.id && (
                            <div className="mt-3 rounded-xl bg-paper p-4">
                              <label htmlFor={`msg-${cls.id}`} className="text-sm font-bold text-ink-900 mb-2 flex items-center gap-1.5">
                                <Megaphone className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> Message all booked users
                              </label>
                              <textarea
                                id={`msg-${cls.id}`}
                                rows={3}
                                className={`${inputClass} mb-3`}
                                placeholder="e.g. Please bring a yoga mat and wear comfortable clothing. See you there!"
                                value={messageText}
                                onChange={e => setMessageText(e.target.value)}
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" onClick={() => sendMessage(cls.id)}>Send</Button>
                                <button type="button" onClick={() => setMessagingClassId(null)} className={outlineBtn}>Cancel</button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        )}

        {/* ══════════════ APPOINTMENTS TAB ══════════════ */}
        {activeTab === 'appointments' && (
          <div className="space-y-6">
            {/* Enable toggle */}
            <div className="rounded-2xl border-2 border-ink-100 bg-surface p-5 sm:p-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-ink-900 flex flex-wrap items-center gap-2">
                  Appointment Slots
                  <Tag tone={offersAppointments ? 'sage' : 'cream'}>{offersAppointments ? 'On' : 'Off'}</Tag>
                </h2>
                <p className="text-sm text-ink-600 mt-0.5">
                  {offersAppointments
                    ? 'Enabled: users can book slots from your studio page'
                    : 'Disabled: enable to offer bookable time slots'}
                </p>
              </div>
              <Toggle
                label="Appointment slots"
                checked={offersAppointments}
                onChange={async () => {
                  const next = !offersAppointments;
                  setOffersAppointments(next);
                  await authFetch(`${api}/studios/${studioId}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ offers_appointments: next }),
                  });
                  flash(next ? 'Appointment slots enabled!' : 'Appointment slots disabled.');
                }}
              />
            </div>

            {offersAppointments ? (
              <AppointmentMatrix studioId={studioId} mode="manage" openingHour={openingHour} closingHour={closingHour} sessionMinutes={sessionMinutes} />
            ) : (
              <div className="rounded-2xl border-2 border-ink-100 bg-surface px-6">
                <EmptyState Art={ShiatsuArt} title="Enable appointment slots above to get started"
                  body="You can set capacity, duration and credit cost per slot." />
              </div>
            )}
          </div>
        )}

        {/* ══════════════ ANALYTICS TAB ══════════════ */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Stat label="Total Bookings" value={analytics?.totalBookings ?? '—'} Icon={TrendingUp} />
              <Stat label="Credits Earned" value={analytics?.totalRevenue ?? '—'} Icon={Ticket} />
              <div className="col-span-2 md:col-span-1">
                <Stat label="Classes Created" value={analytics?.classes?.length ?? '—'} Icon={CalendarDays} />
              </div>
            </div>

            {/* Per-class breakdown */}
            <Section title="Bookings per class">
              {!analytics?.classes?.length ? (
                <EmptyState Art={CreditsArt} title="No classes yet"
                  body="Bookings for each class show here once you have classes."
                  action={<Button tone="dark" size="sm" onClick={() => openTab('classes')}>Create a class</Button>} />
              ) : (
                <div className="overflow-x-auto -mx-5 sm:-mx-6">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead className="border-b-2 border-ink-100">
                      <tr>
                        <th scope="col" className={`${thCls} ps-5 sm:ps-6`}>Class</th>
                        <th scope="col" className={thCls}>When</th>
                        <th scope="col" className={`${thCls} text-end`}>Booked</th>
                        <th scope="col" className={`${thCls} pe-5 sm:pe-6`}>Capacity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100">
                      {analytics.classes.map(cls => {
                        const fillPct = cls.capacity ? Math.round((cls.booking_count / cls.capacity) * 100) : null;
                        return (
                          <tr key={cls.id}>
                            <td className={`${tdCls} ps-5 sm:ps-6 font-semibold text-ink-900`}><bdi>{cls.name}</bdi></td>
                            <td className={`${tdCls} whitespace-nowrap`}>{when(cls.datetime)}</td>
                            <td className={`${tdCls} text-end font-bold text-ink-900`}>{cls.booking_count} booked</td>
                            <td className={`${tdCls} pe-5 sm:pe-6`}>
                              {cls.capacity ? (
                                <div className="flex items-center gap-2 min-w-[8rem]">
                                  <span className="whitespace-nowrap text-ink-600">of {cls.capacity} spots</span>
                                  {fillPct !== null && (
                                    <div className="flex-1 bg-ink-100 rounded-full h-1.5" aria-hidden="true">
                                      <div
                                        className={`h-1.5 rounded-full ${fillPct >= 80 ? 'bg-emerald-600' : fillPct >= 40 ? 'bg-brand-500' : 'bg-ink-300'}`}
                                        style={{ width: `${Math.min(fillPct, 100)}%` }}
                                      />
                                    </div>
                                  )}
                                </div>
                              ) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </div>
        )}

        {/* ══════════════ PROFILE TAB ══════════════ */}
        {activeTab === 'profile' && (
          <Section title="Studio Profile" hint="This information is shown publicly on your studio page."
            tag={<Tag tone="sky">Public</Tag>}
            action={!profileEditing && (
              <button type="button" onClick={() => setProfileEditing(true)} className={outlineBtn}>
                <Pencil className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" /> Edit
              </button>
            )}>

            {profileEditing ? (
              <form onSubmit={saveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className={labelCls}>About your studio</span>
                  <textarea rows={3} className={inputClass}
                    placeholder="Tell people what makes your studio special..."
                    value={profileForm.about} onChange={e => setProfileForm({...profileForm, about: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>City</span>
                  <input className={inputClass}
                    placeholder="e.g. Tel Aviv" value={profileForm.city} onChange={e => setProfileForm({...profileForm, city: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Neighbourhood</span>
                  <input className={inputClass}
                    placeholder="e.g. Florentin" value={profileForm.neighbourhood} onChange={e => setProfileForm({...profileForm, neighbourhood: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Phone</span>
                  <input className={inputClass} dir="ltr"
                    placeholder="+1 234 567 8900" value={profileForm.phone} onChange={e => setProfileForm({...profileForm, phone: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className={labelCls}>Website</span>
                  <input className={inputClass} dir="ltr"
                    placeholder="https://yourstudio.com" value={profileForm.website} onChange={e => setProfileForm({...profileForm, website: e.target.value})} />
                </label>

                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className={labelCls}>Instagram</span>
                  <input className={inputClass} dir="ltr"
                    placeholder="@yourstudio" value={profileForm.instagram} onChange={e => setProfileForm({...profileForm, instagram: e.target.value})} />
                </label>

                <div className="md:col-span-2 flex flex-wrap gap-3">
                  <Button type="submit">Save Profile</Button>
                  <button type="button" onClick={() => setProfileEditing(false)} className={outlineBtn}>Cancel</button>
                </div>
              </form>
            ) : (
              /* ── Profile view ── */
              !profile?.about && !profile?.city && !profile?.neighbourhood && !profile?.phone && !profile?.website && !profile?.instagram ? (
                <p className="text-sm text-ink-600">No profile info added yet. Click Edit to add details.</p>
              ) : (
              <dl className="space-y-4 text-sm text-ink-700">
                {profile?.about && (
                  <div>
                    <dt className="font-semibold text-ink-900 mb-1">About</dt>
                    <dd className="max-w-prose" dir="auto">{profile.about}</dd>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(profile?.city || profile?.neighbourhood) && (
                    <div>
                      <dt className="font-semibold text-ink-900 mb-1">Location</dt>
                      <dd className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-ink-500" strokeWidth={1.75} aria-hidden="true" /> <bdi>{[profile.neighbourhood, profile.city].filter(Boolean).join(', ')}</bdi></dd>
                    </div>
                  )}
                  {profile?.phone && (
                    <div>
                      <dt className="font-semibold text-ink-900 mb-1">Phone</dt>
                      <dd className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-ink-500" strokeWidth={1.75} aria-hidden="true" /> <span dir="ltr" className="tabular-nums">{profile.phone}</span></dd>
                    </div>
                  )}
                  {profile?.website && (
                    <div>
                      <dt className="font-semibold text-ink-900 mb-1">Website</dt>
                      <dd>
                        <a href={profile.website} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1.5 ${linkCls}`} dir="ltr">
                          <Globe className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {profile.website}
                        </a>
                      </dd>
                    </div>
                  )}
                  {profile?.instagram && (
                    <div>
                      <dt className="font-semibold text-ink-900 mb-1">Instagram</dt>
                      <dd>
                        <a href={`https://instagram.com/${profile.instagram.replace('@','')}`} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1.5 ${linkCls}`} dir="ltr">
                          <AtSign className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {profile.instagram}
                        </a>
                      </dd>
                    </div>
                  )}
                </div>
              </dl>
              )
            )}
          </Section>
        )}

      </div>
    </div>
    <SiteFooter />
    </>
  );
}
