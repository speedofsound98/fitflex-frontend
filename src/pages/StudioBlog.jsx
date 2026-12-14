// src/pages/StudioBlog.jsx — a studio writes and publishes its own blog posts.
// A verified studio's posts go live when it publishes; an unverified studio's wait for
// the admin. Posts the admin wrote about the studio are listed read-only, so the studio
// can add their translation.
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ExternalLink, Pencil, Trash2, FileText, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import authFetch from '../utils/authFetch';
import Navbar from '../components/NavBar';
import usePageTitle from '../hooks/usePageTitle';
import { PostForm } from './AdminBlog';
import { postPath, studioBlogPath } from '../utils/blogPage';

const api = import.meta.env.VITE_API_URL;

const STATUS = {
  published: { label: 'Live', cls: 'bg-emerald-100 text-emerald-700' },
  draft: { label: 'Draft', cls: 'bg-ink-100 text-ink-600' },
  pending: { label: 'Waiting for approval', cls: 'bg-amber-100 text-amber-700' },
  rejected: { label: 'Not approved', cls: 'bg-rose-100 text-rose-700' },
};

export default function StudioBlog() {
  usePageTitle('My blog');
  const [posts, setPosts] = useState(null);
  const [verified, setVerified] = useState(false);
  const [view, setView] = useState('list'); // 'list' | 'create' | 'edit'
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [studioSlug, setStudioSlug] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await authFetch(`${api}/studio/blog`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not load your posts');
      setPosts(d.posts || []);
      setVerified(!!d.verified);
    } catch (e) {
      setError(e.message);
      setPosts([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const id = localStorage.getItem('userId');
    if (!id) return;
    fetch(`${api}/studios/${id}`).then(r => r.json()).then(d => setStudioSlug(d.studio?.slug || '')).catch(() => {});
  }, []);

  async function save(body, id) {
    const r = await authFetch(`${api}/studio/blog${id ? `/${id}` : ''}`, {
      method: id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Could not save the post');
    const st = d.post?.status;
    setNotice(st === 'published' ? 'Published: your post is live.'
      : st === 'pending' ? 'Sent: the post goes live once FitFlex approves it.'
        : 'Saved as a draft.');
    setView('list'); setEditing(null);
    load();
  }

  async function remove(post) {
    if (!window.confirm(`Delete "${post.title}"?`)) return;
    const r = await authFetch(`${api}/studio/blog/${post.id}`, { method: 'DELETE' });
    if (!r.ok) { setError('Could not delete the post'); return; }
    setNotice('Post deleted.');
    load();
  }

  return (
    <div className="min-h-screen bg-paper" dir="ltr" lang="en">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
          <div>
            <Link to="/studio/settings" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-brand-600 transition">
              <ArrowLeft className="w-4 h-4" /> Studio settings
            </Link>
            <h1 className="font-display font-bold text-3xl text-ink-900 mt-1">My blog</h1>
            <p className="text-sm text-ink-500 mt-1 max-w-xl">
              {verified
                ? 'Your studio is verified: posts go live as soon as you publish them.'
                : 'Your posts go live once FitFlex approves them. Verified studios publish straight away.'}
              {' '}Write in English or Hebrew; a Hebrew version can be linked to its English post.
            </p>
            {studioSlug && (
              <p className="flex gap-4 mt-2 text-sm">
                <Link to={studioBlogPath(studioSlug, 'en')} target="_blank" className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline">
                  Blog page <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <Link to={studioBlogPath(studioSlug, 'he')} target="_blank" className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline">
                  Hebrew blog page <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </p>
            )}
          </div>
          {view === 'list' && (
            <button onClick={() => { setNotice(''); setView('create'); }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-brand-500 text-white rounded-full text-sm font-semibold hover:bg-brand-600 transition shadow-pill">
              <Plus className="w-4 h-4" /> New post
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="flex items-center gap-2 bg-rose-50 text-rose-700 rounded-2xl p-3 text-sm mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {notice && view === 'list' && (
          <div role="status" className="flex items-center gap-2 bg-emerald-50 text-emerald-700 rounded-2xl p-3 text-sm mb-4">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
          </div>
        )}

        {view !== 'list' && (
          <div className="bg-surface rounded-3xl shadow-card p-5 sm:p-7">
            <h2 className="font-display font-bold text-lg text-ink-900 mb-6">{view === 'edit' ? 'Edit post' : 'New post'}</h2>
            <PostForm mode="studio" verified={verified} initial={view === 'edit' ? editing : undefined} posts={posts || []}
              onSave={body => save(body, view === 'edit' ? editing.id : null)}
              onCancel={() => { setView('list'); setEditing(null); }} />
          </div>
        )}

        {view === 'list' && (posts === null ? (
          <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-20 bg-surface rounded-3xl animate-pulse shadow-card" />)}</div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16 bg-surface rounded-3xl shadow-card">
            <span className="inline-grid place-items-center w-14 h-14 rounded-2xl bg-brand-50 text-brand-500 mx-auto mb-4">
              <FileText className="w-6 h-6" />
            </span>
            <p className="font-display font-bold text-ink-800">No posts yet</p>
            <p className="text-sm text-ink-400 mt-1">Posts appear on your studio page and your blog page, in their language.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {posts.map(post => {
              const st = STATUS[post.status] || STATUS.draft;
              return (
                <li key={post.id} className="bg-surface rounded-3xl shadow-card p-5 flex flex-col sm:flex-row sm:items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${st.cls}`}>{st.label}</span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-ink-900 text-white">{(post.lang || 'en').toUpperCase()}</span>
                      {post.translation && (
                        <span className="text-xs text-ink-500 px-2 py-0.5 rounded-full bg-paper">↔ {post.translation.lang?.toUpperCase()}</span>
                      )}
                      {!post.mine && <span className="text-xs text-ink-500 px-2 py-0.5 rounded-full bg-paper">By FitFlex</span>}
                    </div>
                    <p className="font-display font-bold text-ink-900 break-words" dir={post.lang === 'he' ? 'rtl' : 'ltr'}>{post.title}</p>
                    <p className="text-xs text-ink-400 mt-0.5 break-all">{postPath(post)}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {post.status === 'published' && (
                      <Link to={postPath(post)} target="_blank"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-ink-50 text-ink-600 hover:bg-ink-100 transition">
                        <ExternalLink className="w-3.5 h-3.5" /> View
                      </Link>
                    )}
                    {post.mine && (
                      <>
                        <button onClick={() => { setNotice(''); setEditing(post); setView('edit'); }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-brand-100 text-brand-700 hover:bg-brand-200 transition">
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button onClick={() => remove(post)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 hover:bg-rose-200 transition">
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}
