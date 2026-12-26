// src/pages/AdminDashboard.jsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, CheckCircle2, Users, Building2, CalendarDays, Ticket, ArrowLeft } from 'lucide-react';
import { studioPath } from '../utils/studioPage';
import { inputClass } from '../components/AuthShell';
import { Button, Tag, PageHeader, EmptyState } from '../components/ui';
import { TabBar, Notice, Stat, outlineBtn, dangerTextBtn, textBtn, linkCls, thCls, tdCls, tableWrap } from '../components/WorkTools';
import { PackArt, StudioArt, CreditsArt } from './home/Illustrations';

const api = import.meta.env.VITE_API_URL;

// A search box like the studios list's.
function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative w-full sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" strokeWidth={2} aria-hidden="true" />
      <input type="search" className={`${inputClass} ps-11`} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

// An empty table: one row holding a small scene and a line.
function EmptyRow({ Art, title }) {
  return (
    <tr><td colSpan={6} className="px-4"><EmptyState Art={Art} title={title} /></td></tr>
  );
}

function TableHead({ cols }) {
  return (
    <thead className="border-b-2 border-ink-100">
      <tr>{cols.map((c, i) => <th key={i} scope="col" className={thCls}>{c || <span className="sr-only">Actions</span>}</th>)}</tr>
    </thead>
  );
}

export default function AdminDashboard() {
  const [secret, setSecret] = useState('');
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('overview');

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [studios, setStudios] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [studioSearch, setStudioSearch] = useState('');
  const [msg, setMsg] = useState('');

  const headers = { 'x-admin-secret': secret, 'Content-Type': 'application/json' };

  async function login(e) {
    e.preventDefault();
    setAuthError('');
    try {
      const r = await fetch(`${api}/admin/stats`, { headers: { 'x-admin-secret': secret } });
      if (r.status === 403) { setAuthError('Invalid admin secret'); return; }
      const d = await r.json();
      setStats(d);
      setAuthed(true);
      loadAll();
    } catch {
      setAuthError('Could not connect to backend');
    }
  }

  async function loadAll() {
    const [u, s, b] = await Promise.all([
      fetch(`${api}/admin/users`, { headers }).then(r => r.json()),
      fetch(`${api}/admin/studios`, { headers }).then(r => r.json()),
      fetch(`${api}/admin/bookings`, { headers }).then(r => r.json()),
    ]);
    setUsers(u.users || []);
    setStudios(s.studios || []);
    setBookings(b.bookings || []);
  }

  async function deleteUser(id) {
    if (!confirm('Delete this user? This cannot be undone.')) return;
    await fetch(`${api}/admin/users/${id}`, { method: 'DELETE', headers });
    setUsers(prev => prev.filter(u => u.id !== id));
    setMsg('User deleted');
  }

  async function deleteStudio(id) {
    if (!confirm('Delete this studio? This cannot be undone.')) return;
    await fetch(`${api}/admin/studios/${id}`, { method: 'DELETE', headers });
    setStudios(prev => prev.filter(s => s.id !== id));
    setMsg('Studio deleted');
  }

  async function toggleVerify(studio) {
    const r = await fetch(`${api}/admin/studios/${studio.id}/verify`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ verified: !studio.verified }),
    });
    const d = await r.json();
    if (d.studio) {
      setStudios(prev => prev.map(s => s.id === studio.id ? { ...s, verified: d.studio.verified } : s));
      setMsg(`Studio ${d.studio.verified ? 'verified' : 'unverified'}`);
    }
  }

  useEffect(() => {
    if (msg) { const t = setTimeout(() => setMsg(''), 3000); return () => clearTimeout(t); }
  }, [msg]);

  if (!authed) {
    return (
      <div className="min-h-screen bg-paper px-4 pt-16 pb-16" dir="ltr" lang="en">
        <div className="w-full max-w-sm mx-auto">
          <PageHeader title="Admin" />
          <form onSubmit={login} className="rounded-2xl border-2 border-ink-100 bg-surface p-6 sm:p-8 flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold text-ink-900">Admin Login</h2>
              <p className="text-sm text-ink-600 mt-1">FitFlex Admin Dashboard</p>
            </div>
            {authError && <Notice type="error" role="alert">{authError}</Notice>}
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink-700">Admin secret</span>
              <input
                type="password"
                placeholder="Admin secret"
                value={secret}
                onChange={e => setSecret(e.target.value)}
                className={inputClass}
                required
              />
            </label>
            <Button type="submit" className="w-full">Enter Dashboard</Button>
            <Link to="/" className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" /> Back to site
            </Link>
          </form>
        </div>
      </div>
    );
  }

  const filteredUsers = users.filter(u =>
    !userSearch || u.name.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredStudios = studios.filter(s =>
    !studioSearch || s.name.toLowerCase().includes(studioSearch.toLowerCase()) || (s.city || '').toLowerCase().includes(studioSearch.toLowerCase())
  );

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'users', label: 'Users', Icon: Users },
    { key: 'studios', label: 'Studios', Icon: Building2 },
    { key: 'bookings', label: 'Bookings', Icon: CalendarDays },
  ];

  const count = (n) => <span className="ms-1.5 font-normal text-ink-500 tabular-nums">({n})</span>;

  return (
    <div className="min-h-screen bg-paper" dir="ltr" lang="en">
      {/* Top bar */}
      <div className="bg-surface border-b-2 border-ink-100 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="landing-script text-3xl leading-none text-brand-700 dark:text-brand-400">FitFlex</span>
        <nav aria-label="Admin" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <Link to="/blog" className={linkCls}>Blog</Link>
          <Link to="/admin/blog" className={linkCls}>Manage Blog</Link>
          <Link to="/" className={linkCls}>Back to site</Link>
          <button
            type="button"
            onClick={() => {
              setAuthed(false);
              setSecret('');
              localStorage.removeItem('userId');
              localStorage.removeItem('userName');
              localStorage.removeItem('userRole');
              localStorage.removeItem('authToken');
            }}
            className={outlineBtn}
          >
            Logout
          </button>
        </nav>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-10 pb-16">
        <PageHeader title="Admin" />

        {msg && <Notice role="status">{msg}</Notice>}

        <TabBar label="Admin sections" tabs={tabs} active={tab} onChange={setTab} />

        {/* Overview */}
        {tab === 'overview' && stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Total Users" value={stats.users ?? '—'} Icon={Users} />
            <Stat label="Total Studios" value={stats.studios ?? '—'} Icon={Building2} />
            <Stat label="Total Classes" value={stats.classes ?? '—'} Icon={CalendarDays} />
            <Stat label="Total Bookings" value={stats.bookings ?? '—'} Icon={Ticket} />
          </div>
        )}

        {/* Users */}
        {tab === 'users' && (
          <section aria-labelledby="admin-users">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 id="admin-users" className="text-xl font-bold text-ink-900">Users{count(filteredUsers.length)}</h2>
              <SearchBox placeholder="Search by name or email…" value={userSearch} onChange={setUserSearch} />
            </div>
            <div className={tableWrap}>
              <table className="w-full text-sm min-w-[600px]">
                <TableHead cols={['ID', 'Name', 'Email', 'Credits', 'Bookings', '']} />
                <tbody className="divide-y divide-ink-100">
                  {filteredUsers.map(u => (
                    <tr key={u.id} className="hover:bg-paper">
                      <td className={`${tdCls} text-ink-500`}>{u.id}</td>
                      <td className={`${tdCls} font-semibold text-ink-900`}><bdi>{u.name}</bdi></td>
                      <td className={tdCls}><span dir="ltr">{u.email}</span></td>
                      <td className={tdCls}>{u.credits}</td>
                      <td className={tdCls}>{u.booking_count}</td>
                      <td className={`${tdCls} text-end`}>
                        <button type="button" onClick={() => deleteUser(u.id)} className={dangerTextBtn}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && <EmptyRow Art={PackArt} title="No users found" />}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Studios */}
        {tab === 'studios' && (
          <section aria-labelledby="admin-studios">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 id="admin-studios" className="text-xl font-bold text-ink-900">Studios{count(filteredStudios.length)}</h2>
              <SearchBox placeholder="Search by name or city…" value={studioSearch} onChange={setStudioSearch} />
            </div>
            <div className={tableWrap}>
              <table className="w-full text-sm min-w-[640px]">
                <TableHead cols={['ID', 'Name', 'Email', 'City', 'Verified', '']} />
                <tbody className="divide-y divide-ink-100">
                  {filteredStudios.map(s => (
                    <tr key={s.id} className="hover:bg-paper">
                      <td className={`${tdCls} text-ink-500`}>{s.id}</td>
                      <td className={tdCls}>
                        <Link to={studioPath(s)} className={linkCls}><bdi>{s.name}</bdi></Link>
                      </td>
                      <td className={tdCls}><span dir="ltr">{s.email}</span></td>
                      <td className={tdCls}><bdi>{s.city || '—'}</bdi></td>
                      <td className={tdCls}>
                        {s.verified ? <Tag tone="sage" icon={CheckCircle2}>Verified</Tag> : <Tag>Unverified</Tag>}
                      </td>
                      <td className={tdCls}>
                        <div className="flex gap-3 justify-end">
                          <button type="button" onClick={() => toggleVerify(s)} className={textBtn}>
                            {s.verified ? 'Unverify' : 'Verify'}
                          </button>
                          <button type="button" onClick={() => deleteStudio(s.id)} className={dangerTextBtn}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredStudios.length === 0 && <EmptyRow Art={StudioArt} title="No studios found" />}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Bookings */}
        {tab === 'bookings' && (
          <section aria-labelledby="admin-bookings">
            <h2 id="admin-bookings" className="text-xl font-bold text-ink-900 mb-4">All Bookings{count(bookings.length)}</h2>
            <div className={tableWrap}>
              <table className="w-full text-sm min-w-[640px]">
                <TableHead cols={['ID', 'User', 'Class', 'Studio', 'Date', 'Status']} />
                <tbody className="divide-y divide-ink-100">
                  {bookings.map(b => {
                    const past = new Date(b.datetime) < new Date();
                    return (
                      <tr key={b.id} className="hover:bg-paper">
                        <td className={`${tdCls} text-ink-500`}>{b.id}</td>
                        <td className={`${tdCls} text-ink-900`}><bdi>{b.user_name}</bdi></td>
                        <td className={`${tdCls} text-ink-900`}><bdi>{b.class_name}</bdi></td>
                        <td className={tdCls}><bdi>{b.studio_name}</bdi></td>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {new Date(b.datetime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          {' '}
                          {new Date(b.datetime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className={tdCls}>
                          <Tag tone={past ? 'cream' : 'sky'}>{past ? 'Completed' : 'Upcoming'}</Tag>
                        </td>
                      </tr>
                    );
                  })}
                  {bookings.length === 0 && <EmptyRow Art={CreditsArt} title="No bookings found" />}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
