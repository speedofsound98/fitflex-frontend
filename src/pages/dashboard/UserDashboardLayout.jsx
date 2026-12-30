// src/pages/dashboard/UserDashboardLayout.jsx
import authFetch from '../../utils/authFetch';
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Dumbbell, Building2, Ticket, Footprints, CheckCircle2, AlertCircle } from 'lucide-react';
import Navbar from '../../components/NavBar';
import { PageHeader, SiteFooter } from '../../components/ui';
import usePageTitle from '../../hooks/usePageTitle';

export default function UserDashboardLayout() {
  const { t } = useTranslation();
  const TABS = [
    { to: '/dashboard', label: t('dashboard.tabOverview'), Icon: LayoutDashboard, end: true },
    { to: '/dashboard/classes', label: t('dashboard.tabClasses'), Icon: Dumbbell },
    { to: '/dashboard/studios', label: t('dashboard.tabStudios'), Icon: Building2 },
    { to: '/dashboard/bookings', label: t('dashboard.tabBookings'), Icon: Ticket },
    { to: '/running', label: t('nav.running'), Icon: Footprints },
  ];
  const navigate = useNavigate();
  const userName = localStorage.getItem('userName') || 'User';
  const userId = localStorage.getItem('userId');
  const userRole = localStorage.getItem('userRole');
  const api = import.meta.env.VITE_API_URL;

  usePageTitle('Dashboard');
  const [classes, setClasses] = useState([]);
  const [studios, setStudios] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');

  useEffect(() => {
    if (userRole !== 'user' || !userId) navigate('/login');
  }, [userRole, userId, navigate]);

  const refreshBookings = useCallback(() => {
    authFetch(`${api}/users/${userId}/bookings`, {})
      .then(r => r.json())
      .then(d => setBookings(d.bookings || []))
      .catch(() => {});
  }, [api, userId]);

  useEffect(() => {
    authFetch(`${api}/classes`, {})
      .then(r => r.json())
      .then(d => setClasses(d.classes || []))
      .catch(() => {});

    fetch(`${api}/studios`)
      .then(r => r.json())
      .then(d => setStudios(d.studios || []))
      .catch(() => {});

    refreshBookings();
  }, [api, userId, refreshBookings]);

  const bookedIds = useMemo(() => new Set(bookings.map(b => b.class_id)), [bookings]);

  // Each class carries its studio's services, so cards can take the studio's kind colour.
  const classesWithServices = useMemo(() => {
    const services = new Map(studios.map(s => [s.id, s.services]));
    return classes.map(c => ({ ...c, studio_services: services.get(c.studio_id) }));
  }, [classes, studios]);

  function flash(message, type = 'success') {
    setMsgType(type);
    setMsg(message);
    setTimeout(() => setMsg(''), 4000);
  }

  const book = useCallback(async (classId) => {
    try {
      const res = await authFetch(`${api}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: Number(userId), class_id: Number(classId) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('dashboard.bookingFailed'));
      flash(t('dashboard.classBooked'));
      refreshBookings();
    } catch (e) { flash(e.message, 'error'); }
  }, [api, userId, refreshBookings]);

  const cancelBooking = useCallback(async (bookingId) => {
    if (!confirm(t('dashboard.cancelBookingConfirm'))) return;
    try {
      const res = await authFetch(`${api}/bookings/${bookingId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('dashboard.cancellationFailed'));
      flash(t('dashboard.bookingCancelled'));
      refreshBookings();
    } catch (e) { flash(e.message, 'error'); }
  }, [api, refreshBookings]);

  const ctx = { classes: classesWithServices, studios, bookings, bookedIds, book, cancelBooking, refreshBookings, userName };

  const tabCls = ({ isActive }) =>
    `inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-full border-2 transition-colors whitespace-nowrap ${
      isActive ? 'bg-ink-900 text-cream border-ink-900' : 'bg-surface text-ink-800 border-ink-200 hover:border-ink-900'
    }`;

  return (
    <>
    <div className="min-h-screen bg-paper">
      <Navbar />
      <div className="pt-28 pb-16 px-4 max-w-6xl mx-auto">
        <PageHeader title={t('dashboard.welcomeBack', { name: userName })} sub={t('dashboard.findBook')} />

        {/* Sub-nav: links, so the active one gets aria-current="page" from NavLink */}
        <nav aria-label={t('dashboard.tabsLabel')} className="mb-8 -mx-4 px-4 overflow-x-auto">
          <ul className="flex gap-2 w-max">
            {TABS.map(({ to, label, Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={tabCls}>
                  <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {msg && (
          <div role={msgType === 'success' ? 'status' : 'alert'}
            className="mb-6 flex items-center gap-2 p-3.5 rounded-2xl border-2 text-sm font-semibold"
            style={{ background: msgType === 'success' ? '#d9e8df' : '#f6dcd9', color: '#15202b', borderColor: '#15202b' }}>
            {msgType === 'success'
              ? <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              : <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
            {msg}
          </div>
        )}

        <Outlet context={ctx} />
      </div>
    </div>
    <SiteFooter />
    </>
  );
}
