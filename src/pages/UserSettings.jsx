import authFetch from '../utils/authFetch';
// src/pages/UserSettings.jsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { User, Ticket, Bell, Lock, Utensils, AlertCircle, CheckCircle2 } from 'lucide-react';
import NutritionProfileForm from '../components/NutritionProfileForm';
import KindsSettings from '../components/KindsSettings';
import Navbar from '../components/NavBar';
import Toggle from '../components/Toggle';
import { inputClass } from '../components/AuthShell';
import { Button, EmptyState, PageHeader, SiteFooter } from '../components/ui';
import { CreditsArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

// Labels are locale keys under dashboard.settings.
const ALL_FIELDS = [
  { key: 'name', label: 'displayName' },
  { key: 'bio', label: 'bio' },
  { key: 'credits', label: 'creditBalance' },
  { key: 'bookings', label: 'fieldBookings' },
];

const TABS = [
  { key: 'profile', label: 'tabProfile', icon: User },
  { key: 'credits', label: 'tabCredits', icon: Ticket },
  { key: 'notifications', label: 'tabNotifications', icon: Bell },
  { key: 'nutrition', label: 'tabNutrition', icon: Utensils },
  { key: 'password', label: 'tabPassword', icon: Lock },
];

const NOTIF_ITEMS = [
  { key: 'bookings', label: 'notifBookings', desc: 'notifBookingsDesc' },
  { key: 'reminders', label: 'notifReminders', desc: 'notifRemindersDesc' },
  { key: 'messages', label: 'notifMessages', desc: 'notifMessagesDesc' },
];

export default function UserSettings() {
  const { t: tr, i18n } = useTranslation();
  const t = (k, o) => tr(`dashboard.settings.${k}`, o);
  const dateLocale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  const navigate = useNavigate();
  const userId = localStorage.getItem('userId');
  const userRole = localStorage.getItem('userRole');
  const api = import.meta.env.VITE_API_URL;

  usePageTitle('Account Settings');
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ name: '', bio: '', public_fields: 'name', phone: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [notifPrefs, setNotifPrefs] = useState({ bookings: true, reminders: true, messages: true });
  const [savingNotif, setSavingNotif] = useState(false);
  const [purchases, setPurchases] = useState([]);
  const [activeTab, setActiveTab] = useState('profile');
  const [success, setSuccess] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (userRole !== 'user' || !userId) navigate('/login');
  }, [userRole, userId, navigate]);

  useEffect(() => {
    if (!userId) return;
    authFetch(`${api}/users/${userId}/settings`, { })
      .then(r => r.json())
      .then(d => {
        if (d.user) {
          setUser(d.user);
          setForm({
            name: d.user.name || '',
            bio: d.user.bio || '',
            public_fields: d.user.public_fields || 'name',
            phone: d.user.phone || '',
          });
          const p = d.user.email_prefs || {};
          setNotifPrefs({
            bookings: p.bookings !== false,
            reminders: p.reminders !== false,
            messages: p.messages !== false,
          });
        }
      })
      .catch(() => {});

    authFetch(`${api}/users/${userId}/purchases`, { })
      .then(r => r.json())
      .then(d => setPurchases(d.purchases || []))
      .catch(() => {});
  }, [api, userId]);

  function flash(msg, type = 'success') {
    if (type === 'success') { setSuccess(msg); setErr(''); }
    else { setErr(msg); setSuccess(''); }
    setTimeout(() => { setSuccess(''); setErr(''); }, 4000);
  }

  // Toggle a field in the public_fields comma-separated string
  function togglePublic(key) {
    const current = form.public_fields.split(',').filter(Boolean);
    const updated = current.includes(key)
      ? current.filter(f => f !== key)
      : [...current, key];
    setForm(f => ({ ...f, public_fields: updated.join(',') }));
  }

  async function saveProfile(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/users/${userId}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, bio: form.bio, public_fields: form.public_fields, phone: form.phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('saveFailed'));
      setUser(data.user);
      localStorage.setItem('userName', data.user.name);
      flash(t('profileSaved'));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function changePassword(e) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirm) { flash(t('pwMismatch'), 'error'); return; }
    if (pwForm.newPassword.length < 8) { flash(t('pwShort'), 'error'); return; }
    try {
      const res = await authFetch(`${api}/users/${userId}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('pwFailed'));
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
      flash(t('pwUpdated'));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function saveNotifications(next) {
    // Optimistic update; revert on failure
    const prev = notifPrefs;
    setNotifPrefs(next);
    setSavingNotif(true);
    try {
      const res = await authFetch(`${api}/users/${userId}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email_prefs: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('saveFailed'));
      flash(t('notifSaved'));
    } catch (e) {
      setNotifPrefs(prev);
      flash(e.message, 'error');
    } finally {
      setSavingNotif(false);
    }
  }

  function toggleNotif(key) {
    saveNotifications({ ...notifPrefs, [key]: !notifPrefs[key] });
  }

  const publicFields = form.public_fields.split(',').filter(Boolean);

  // Arrow keys move between tabs (the tabs pattern); Tab goes on into the panel.
  function onTabKey(e) {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const rtl = document.documentElement.dir === 'rtl';
    const i = TABS.findIndex(x => x.key === activeTab);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1
      : (i + (rtl ? -dir : dir) + TABS.length) % TABS.length;
    setActiveTab(TABS[next].key);
    document.getElementById(`settings-tab-${TABS[next].key}`)?.focus();
  }

  const box = 'bg-surface rounded-2xl border-2 border-ink-100 p-6';
  const sectionTitle = 'text-lg font-bold text-ink-900';
  const labelText = 'text-sm font-semibold text-ink-800';
  const credits = (
    <span className="tabular-nums" dir="ltr">{user?.credits ?? '—'}</span>
  );

  return (
    <>
    <div className="min-h-screen bg-paper">
      <Navbar />
      <div className="pt-28 pb-16 px-4 max-w-2xl mx-auto">
        <PageHeader title={t('title')} sub={t('subtitle')} />

        {err && (
          <div role="alert" className="mb-4 flex items-center gap-2 p-3 rounded-2xl border-2 text-sm font-semibold"
            style={{ background: '#f6dcd9', color: '#15202b', borderColor: '#15202b' }}>
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {err}
          </div>
        )}
        {success && (
          <div role="status" className="mb-4 flex items-center gap-2 p-3 rounded-2xl border-2 text-sm font-semibold"
            style={{ background: '#d9e8df', color: '#15202b', borderColor: '#15202b' }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {success}
          </div>
        )}

        {/* Tabs */}
        <div role="tablist" aria-label={t('tabsLabel')} className="flex flex-wrap gap-2 mb-8" onKeyDown={onTabKey}>
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                id={`settings-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`settings-panel-${key}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(key)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-full border-2 transition-colors
                  ${active ? 'bg-ink-900 text-cream border-ink-900' : 'bg-surface text-ink-800 border-ink-200 hover:border-ink-900'}`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t(label)}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`settings-panel-${activeTab}`} aria-labelledby={`settings-tab-${activeTab}`}>

        {/* ── Profile tab ── */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <form onSubmit={saveProfile} className={`${box} space-y-6`}>

              <div>
                <h2 className={`${sectionTitle} mb-3`}>{t('accountInfo')}</h2>
                <div className="space-y-0.5 mb-4">
                  <p className="text-sm text-ink-600">{t('email')}</p>
                  <p className="text-sm font-semibold text-ink-900" dir="ltr"><bdi>{user?.email}</bdi></p>
                  <p className="text-xs text-ink-600">{t('emailFixed')}</p>
                </div>
                <label className="flex flex-col gap-1.5">
                  <span className={labelText}>{t('displayName')}</span>
                  <input className={inputClass} dir="auto"
                    value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className={labelText}>{t('bio')} <span className="text-ink-600 text-xs font-normal">{t('optional')}</span></span>
                <textarea rows={3} className={inputClass} dir="auto"
                  placeholder={t('bioPlaceholder')}
                  value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelText}>{t('phone')} <span className="text-ink-600 text-xs font-normal">{t('phoneHint')}</span></span>
                <input
                  type="tel"
                  dir="ltr"
                  className={inputClass}
                  placeholder="+1 234 567 8900"
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                />
              </label>

              {/* Credit balance (read only) */}
              <div className="rounded-2xl bg-cream border-2 border-ink-100 p-4">
                <p className="text-sm text-ink-600">{t('creditBalance')}</p>
                <p className="mt-0.5 text-3xl font-bold text-ink-900">{credits} <span className="text-sm font-semibold text-ink-600">{t('creditsUnit')}</span></p>
              </div>

              {/* Visibility toggles */}
              <div>
                <h2 className={sectionTitle}>{t('visibility')}</h2>
                <p className="text-sm text-ink-600 mt-1 mb-3">{t('visibilityHint')}</p>
                <ul className="divide-y divide-ink-100 rounded-2xl border-2 border-ink-100">
                  {ALL_FIELDS.map(f => {
                    const on = publicFields.includes(f.key);
                    return (
                      <li key={f.key} className="flex items-center justify-between gap-4 px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-ink-900">{t(f.label)}</p>
                          <p className="text-xs text-ink-600">{on ? t('public') : t('private')}</p>
                        </div>
                        <Toggle checked={on} onChange={() => togglePublic(f.key)} label={t(f.label)} />
                      </li>
                    );
                  })}
                </ul>
              </div>

              <Button type="submit" arrow={false} className="w-full">{t('saveProfile')}</Button>
            </form>
            {/* Further profile sections go here, each in its own quiet box. */}
          </div>
        )}

        {activeTab === 'profile' && <KindsSettings />}
        {/* ── Credits tab ── */}
        {activeTab === 'credits' && (
          <div className="space-y-6">
            {/* Balance + buy link */}
            <div className={`${box} flex flex-wrap items-center justify-between gap-4`}>
              <div>
                <p className="text-sm text-ink-600 mb-1">{t('currentBalance')}</p>
                <p className="text-5xl font-bold text-ink-900">{credits} <span className="text-lg font-semibold text-ink-600">{t('creditsUnit')}</span></p>
              </div>
              <Button to="/pricing">{t('buyCredits')}</Button>
            </div>

            {/* Purchase history */}
            <div className="bg-surface rounded-2xl border-2 border-ink-100 overflow-hidden">
              <div className="px-6 py-4 border-b-2 border-ink-100">
                <h2 className={sectionTitle}>{t('purchaseHistory')}</h2>
              </div>
              {purchases.length === 0 ? (
                <div className="px-6">
                  <EmptyState Art={CreditsArt} title={t('noPurchases')} body={t('noPurchasesBody')} />
                </div>
              ) : (
                <ul className="divide-y divide-ink-100">
                  {purchases.map(p => (
                    <li key={p.id} className="flex items-center justify-between gap-4 px-6 py-4">
                      <div>
                        <p className="font-semibold text-ink-900">{t('purchaseCredits', { count: p.credits })}</p>
                        <p className="text-sm text-ink-600">
                          {t('purchasedOn', { date: new Date(p.created_at).toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' }) })}
                          {' · '}{t('expiresOn', { date: new Date(p.expires_at).toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' }) })}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-ink-800 tabular-nums" dir="ltr">${(p.amount_cents / 100).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* ── Notifications tab ── */}
        {activeTab === 'notifications' && (
          <div className={box}>
            <h2 className={`${sectionTitle} mb-1`}>{t('emailNotifications')}</h2>
            <p className="text-sm text-ink-600 mb-4">{t('emailHint')}</p>
            <ul className="divide-y divide-ink-100">
              {NOTIF_ITEMS.map(item => (
                <li key={item.key} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="font-semibold text-ink-900">{t(item.label)}</p>
                    <p className="text-sm text-ink-600">{t(item.desc)}</p>
                  </div>
                  <Toggle checked={notifPrefs[item.key]} onChange={() => toggleNotif(item.key)} disabled={savingNotif} label={t(item.label)} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ── Nutrition tab ── */}
        {activeTab === 'nutrition' && (
          <div className={box}>
            <h2 className={`${sectionTitle} mb-1`}>{t('nutritionTitle')}</h2>
            <p className="text-sm text-ink-600 mb-5">
              {t('nutritionHintBefore')}
              <Link to="/nutrition" className="text-brand-700 font-semibold hover:underline">{t('nutritionLink')}</Link>
              {t('nutritionHintAfter')}
            </p>
            <NutritionProfileForm />
          </div>
        )}

        {/* ── Password tab ── */}
        {activeTab === 'password' && (
          <div className={box}>
            <h2 className={`${sectionTitle} mb-5`}>{t('changePassword')}</h2>
            <form onSubmit={changePassword} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className={labelText}>{t('currentPassword')}</span>
                <input type="password" className={inputClass} autoComplete="current-password"
                  value={pwForm.currentPassword} onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={labelText}>{t('newPassword')}</span>
                <input type="password" className={inputClass} autoComplete="new-password"
                  value={pwForm.newPassword} onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={labelText}>{t('confirmPassword')}</span>
                <input type="password" className={inputClass} autoComplete="new-password"
                  value={pwForm.confirm} onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))} />
              </label>
              <Button type="submit" arrow={false} className="w-full">{t('updatePassword')}</Button>
            </form>
          </div>
        )}

        </div>
      </div>
    </div>
    <SiteFooter />
    </>
  );
}
