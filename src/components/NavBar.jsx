// src/components/NavBar.jsx
import React, { useEffect, useState, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell, Menu, X, Dumbbell, LayoutDashboard, CreditCard, Newspaper, PenLine,
  Users, MessageSquare, Settings, ClipboardList, LogOut, ChevronRight, Utensils,
  Sun, Moon, Globe, Footprints,
} from 'lucide-react';
import authFetch from '../utils/authFetch';

const api = import.meta.env.VITE_API_URL;

// Language toggle — switches EN ⇄ Hebrew (RTL applied globally via i18n listener).
function LangToggle() {
  const { t, i18n } = useTranslation();
  const current = (i18n.language || 'en').startsWith('he') ? 'he' : 'en';
  const next = current === 'he' ? 'en' : 'he';
  const nextLabel = next === 'he' ? 'עב' : 'EN';
  return (
    <button
      onClick={() => i18n.changeLanguage(next)}
      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-full text-ink-500 hover:bg-ink-50 hover:text-ink-800 transition text-sm font-semibold"
      aria-label={t('nav.a11y.changeLanguage')}
      title={`Switch to ${next === 'he' ? 'עברית' : 'English'}`}
    >
      <Globe className="w-4.5 h-4.5" strokeWidth={1.9} /> {nextLabel}
    </button>
  );
}

// Light/dark toggle — flips [data-theme] on <html> and remembers the choice.
function ThemeToggle() {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
  );
  function toggle() {
    const next = dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch { /* ignore */ }
    setDark(!dark);
  }
  return (
    <button
      onClick={toggle}
      className="p-2 rounded-full text-ink-500 hover:bg-ink-50 hover:text-ink-800 transition"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
    >
      {dark ? <Sun className="w-5 h-5" strokeWidth={1.9} /> : <Moon className="w-5 h-5" strokeWidth={1.9} />}
    </button>
  );
}

function NotificationBell() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  async function fetchNotifications() {
    try {
      const r = await authFetch(`${api}/notifications`);
      if (!r.ok) return;
      const d = await r.json();
      setNotifications(d.notifications || []);
      setUnread(d.unread || 0);
    } catch { /* ignore */ }
  }

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000); // poll every 30s
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  async function markAllRead() {
    await authFetch(`${api}/notifications/read-all`, { method: 'PATCH' });
    setUnread(0);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }

  const typeIcon = { booking: '📅', cancellation: '❌', message: '📣', enquiry: '💬', dm: '💬', follow: '👤', event: '🎉', post: '📝', comment: '💬', broadcast: '📣', run_together: '🏃', plan_invite: '🏃' };
  // Notifications that need an answer open the page where it's given.
  const typeLink = { run_together: '/running', plan_invite: '/running' };
  const timeAgo = (date) => {
    const mins = Math.floor((Date.now() - new Date(date)) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => { setOpen(o => !o); if (!open && unread > 0) markAllRead(); }}
        className="relative p-2 rounded-full text-ink-500 hover:bg-ink-50 hover:text-ink-800 transition"
        aria-label={t('nav.a11y.notifications')}
      >
        <Bell className="w-5 h-5" strokeWidth={1.9} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-brand-500 text-white text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-3 w-80 bg-surface rounded-3xl shadow-card-lg border border-ink-100 z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-ink-100">
            <span className="font-semibold text-ink-800 text-sm">{t('nav.notifications')}</span>
            {notifications.some(n => !n.read) && (
              <button onClick={markAllRead} className="text-xs text-brand-600 hover:underline">{t('nav.markAllRead')}</button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-ink-50">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-ink-300 text-sm">{t('nav.noNotifications')}</p>
            ) : notifications.map(n => (
              <div key={n.id} className={`px-4 py-3 ${n.read ? 'bg-surface' : 'bg-brand-50'}`}>
                <div className="flex items-start gap-2">
                  <span className="text-lg flex-shrink-0">{typeIcon[n.type] || '🔔'}</span>
                  <div className="flex-1 min-w-0">
                    {typeLink[n.type]
                      ? <Link to={typeLink[n.type]} onClick={() => setOpen(false)} className="block text-sm font-semibold text-ink-800 hover:underline">{n.title}</Link>
                      : <p className="text-sm font-semibold text-ink-800 truncate">{n.title}</p>}
                    <p className="text-xs text-ink-500 mt-0.5 line-clamp-2">{n.body}</p>
                    <p className="text-xs text-ink-300 mt-1">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.read && <span className="w-2 h-2 bg-brand-500 rounded-full flex-shrink-0 mt-1" />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { t } = useTranslation();
  // Read auth state synchronously so the navbar doesn't flash the
  // logged-out state (orange Get Started) on every route change/remount.
  const [authed, setAuthed] = useState(() => !!localStorage.getItem('userName'));
  const [name] = useState(() => localStorage.getItem('userName') || '');
  const [role, setRole] = useState(() => localStorage.getItem('userRole') || '');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    // Clear client state immediately — don't wait for the server
    localStorage.removeItem('userName');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userId');
    localStorage.removeItem('authToken');
    localStorage.removeItem('userKinds');
    setAuthed(false);
    setRole('');
    setDrawerOpen(false);
    navigate('/');
    // Fire-and-forget to clear the httpOnly cookie on the server
    fetch(`${api}/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
  };

  const dashboardPath = role === 'studio' ? '/studio' : '/dashboard';
  const settingsPath = role === 'studio' ? '/studio/settings' : '/settings';
  const closeDrawer = () => setDrawerOpen(false);

  // Lock body scroll + close on Esc while the drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [drawerOpen]);

  // Full menu shown inside the side drawer
  const drawerLinks = authed
    ? [
        { to: dashboardPath, label: t('nav.dashboard'), Icon: LayoutDashboard },
        ...(role === 'user' ? [
          { to: '/running/plan', label: t('nav.trainingPlan'), Icon: ClipboardList },
          { to: '/nutrition', label: t('nav.nutrition'), Icon: Utensils },
          { to: '/running', label: t('nav.running'), Icon: Footprints },
        ] : []),
        { to: '/messages', label: t('nav.messages'), Icon: MessageSquare },
        { to: '/groups', label: t('nav.communities'), Icon: Users },
        { to: '/pricing', label: t('nav.pricing'), Icon: CreditCard },
        { to: '/blog', label: t('nav.blog'), Icon: Newspaper },
        ...(role === 'studio' ? [{ to: '/studio/blog', label: t('nav.myBlog'), Icon: PenLine }] : []),
        { to: settingsPath, label: t('nav.settings'), Icon: Settings },
      ]
    : [
        { to: '/pricing', label: t('nav.pricing'), Icon: CreditCard },
        { to: '/blog', label: t('nav.blog'), Icon: Newspaper },
        { to: '/groups', label: t('nav.communities'), Icon: Users },
        { to: '/studios', label: t('nav.browseStudios'), Icon: Dumbbell },
      ];

  const drawerItem = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition ${
      isActive ? 'bg-ink-900 text-cream' : 'text-ink-700 hover:bg-ink-50'
    }`;

  const topLink = 'hidden md:inline-flex text-sm font-semibold text-ink-700 hover:text-ink-900 hover:underline underline-offset-4 px-3 py-2';

  return (
    <>
      {/* The header: script wordmark, a few plain links, and the account on the end. */}
      <header className="fixed inset-x-0 top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-ink-100">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-2 px-4 sm:px-6 h-16">
          <Link to="/" className="landing-script text-3xl leading-none text-brand-700 dark:text-brand-400" onClick={closeDrawer}>
            FitFlex
          </Link>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <Link to="/studios" className={topLink}>{t('nav.browseStudios')}</Link>
            <Link to="/pricing" className={topLink}>{t('nav.pricing')}</Link>
            <Link to="/groups" className={topLink.replace('md:inline-flex', 'lg:inline-flex')}>{t('nav.communities')}</Link>
            <LangToggle />
            <ThemeToggle />
            {/* max-sm:!hidden, not hidden: .btn-pop sets its own display, and on a phone the button would push the menu off screen */}
            {authed ? (
              <>
                <Link to={dashboardPath} className="max-sm:!hidden btn-pop btn-pop-sm bg-ink-900 text-cream">
                  {t('nav.dashboard')}
                </Link>
                <NotificationBell />
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="flex min-h-11 shrink-0 items-center gap-1.5 sm:gap-2 ps-1 pe-1 sm:pe-2 py-1 rounded-full hover:bg-ink-50 transition"
                  aria-label={t('nav.a11y.openMenu')}
                >
                  <span className="w-8 h-8 rounded-full grid place-items-center bg-brand-700 text-white text-sm font-bold shrink-0">
                    {(name || 'U').charAt(0).toUpperCase()}
                  </span>
                  <Menu className="w-5 h-5 sm:w-4 sm:h-4 text-ink-700" strokeWidth={2} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex rounded-full border-2 border-ink-900 px-4 py-1.5 text-sm font-semibold text-ink-900 hover:bg-ink-900 hover:text-cream transition-colors">{t('common.login')}</Link>
                <Link to="/signup" className="max-sm:!hidden btn-pop btn-pop-sm bg-brand-700 text-white">
                  {t('common.getStarted')}
                </Link>
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="p-2 rounded-full text-ink-700 hover:bg-ink-50 transition"
                  aria-label={t('nav.a11y.openMenu')}
                >
                  <Menu className="w-6 h-6" strokeWidth={2} />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Side drawer ── */}
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        className={`fixed inset-0 z-40 bg-ink-900/40 dark:bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          drawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      />
      {/* Panel */}
      <aside
        className={`fixed top-0 end-0 z-50 h-full w-[300px] max-w-[85vw] bg-surface shadow-card-lg flex flex-col transition-transform duration-300 ease-out ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full rtl:-translate-x-full'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.a11y.navMenu')}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink-50">
          <span className="landing-script text-3xl leading-none text-brand-700 dark:text-brand-400">FitFlex</span>
          <button onClick={closeDrawer} className="p-2 rounded-full text-ink-500 hover:bg-ink-50 transition" aria-label={t('nav.a11y.closeMenu')}>
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        {authed && (
          <div className="px-5 py-4 border-b border-ink-50">
            <p className="text-xs text-ink-400">{t('nav.signedInAs')}</p>
            <p className="font-semibold text-ink-900">{name}</p>
            <span className="inline-block mt-1 text-xs font-medium text-brand-800 bg-brand-50 px-2 py-0.5 rounded-full capitalize">{role}</span>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1">
          {drawerLinks.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} end onClick={closeDrawer} className={drawerItem}>
              <Icon className="w-5 h-5" strokeWidth={1.9} />
              <span className="flex-1">{label}</span>
              <ChevronRight className="w-4 h-4 opacity-50 rtl:rotate-180" />
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-ink-50">
          {authed ? (
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-red-600 hover:bg-red-50 transition"
            >
              <LogOut className="w-5 h-5" strokeWidth={1.9} /> {t('common.logout')}
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <Link to="/signup" onClick={closeDrawer} className="btn-pop w-full bg-brand-700 text-white text-sm">{t('common.getStarted')}</Link>
              <Link to="/login" onClick={closeDrawer} className="w-full py-3 border-2 border-ink-900 text-ink-900 text-sm font-semibold rounded-full text-center hover:bg-ink-50 transition">{t('common.login')}</Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
