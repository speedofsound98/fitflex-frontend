// src/pages/StudioBlog.jsx — a studio writes and publishes its own blog posts.
// A verified studio's posts go live when it publishes; an unverified studio's wait for
// the admin. Posts the admin wrote about the studio are listed read-only, so the studio
// can add their translation.
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ExternalLink, Pencil, Trash2, ArrowLeft } from 'lucide-react';
import authFetch from '../utils/authFetch';
import Navbar from '../components/NavBar';
import usePageTitle from '../hooks/usePageTitle';
import { PostForm } from './AdminBlog';
import { postPath, studioBlogPath } from '../utils/blogPage';
import { Button, Tag, PageHeader, EmptyState, SiteFooter } from '../components/ui';
import { Section, Notice, outlineBtnSm, dangerBtnSm, linkCls } from '../components/WorkTools';
import { YogaArt } from './home/Illustrations';

const api = import.meta.env.VITE_API_URL;

// Each status is a word on a sticker, never colour alone.
const STATUS = {
  published: { label: 'Live', tone: 'sage' },
  draft: { label: 'Draft', tone: 'cream' },
  pending: { label: 'Waiting for approval', tone: 'orange' },
  rejected: { label: 'Not approved', tone: 'blush' },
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
    <>
    <div className="min-h-screen bg-paper" dir="ltr" lang="en">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <Link to="/studio/settings" className="inline-flex items-center gap-1.5 mb-3 text-sm font-semibold text-ink-600 hover:text-ink-900 transition-colors">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" /> Studio settings
        </Link>
        <PageHeader title="Blog">
          <p className="mt-3 text-ink-600 max-w-xl">
            {verified
              ? 'Your studio is verified: posts go live as soon as you publish them.'
              : 'Your posts go live once FitFlex approves them. Verified studios publish straight away.'}
            {' '}Write in English or Hebrew; a Hebrew version can be linked to its English post.
          </p>
          {studioSlug && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
              <Link to={studioBlogPath(studioSlug, 'en')} target="_blank" className={`inline-flex items-center gap-1 ${linkCls}`}>
                Blog page <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link to={studioBlogPath(studioSlug, 'he')} target="_blank" className={`inline-flex items-center gap-1 ${linkCls}`}>
                Hebrew blog page <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </p>
          )}
        </PageHeader>

        {error && <Notice type="error" role="alert">{error}</Notice>}
        {notice && view === 'list' && <Notice role="status">{notice}</Notice>}

        {view !== 'list' && (
          <Section title={view === 'edit' ? 'Edit post' : 'New post'}>
            <PostForm mode="studio" verified={verified} initial={view === 'edit' ? editing : undefined} posts={posts || []}
              onSave={body => save(body, view === 'edit' ? editing.id : null)}
              onCancel={() => { setView('list'); setEditing(null); }} />
          </Section>
        )}

        {view === 'list' && (
          <Section title="Your posts"
            action={<Button size="sm" onClick={() => { setNotice(''); setView('create'); }}>
              <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" /> New post
            </Button>}>
            {posts === null ? (
              <div className="space-y-3" aria-hidden="true">{[1, 2].map(i => <div key={i} className="h-16 bg-paper rounded-xl animate-pulse" />)}</div>
            ) : posts.length === 0 ? (
              <EmptyState Art={YogaArt} title="No posts yet"
                body="Posts appear on your studio page and your blog page, in their language." />
            ) : (
              <ul className="divide-y-2 divide-ink-100">
                {posts.map(post => {
                  const st = STATUS[post.status] || STATUS.draft;
                  return (
                    <li key={post.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1.5">
                          <Tag tone={st.tone}>{st.label}</Tag>
                          <Tag tone="ink">{(post.lang || 'en').toUpperCase()}</Tag>
                          {post.translation && <Tag>↔ {post.translation.lang?.toUpperCase()}</Tag>}
                          {!post.mine && <Tag tone="sky">By FitFlex</Tag>}
                        </div>
                        <p className="font-bold text-ink-900 break-words" dir={post.lang === 'he' ? 'rtl' : 'ltr'}>{post.title}</p>
                        <p className="text-xs text-ink-500 mt-0.5 break-all" dir="ltr">{postPath(post)}</p>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {post.status === 'published' && (
                          <Link to={postPath(post)} target="_blank" className={outlineBtnSm}>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> View
                          </Link>
                        )}
                        {post.mine && (
                          <>
                            <button type="button" onClick={() => { setNotice(''); setEditing(post); setView('edit'); }} className={outlineBtnSm}>
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Edit
                            </button>
                            <button type="button" onClick={() => remove(post)} className={dangerBtnSm}>
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        )}
      </div>
    </div>
    <SiteFooter />
    </>
  );
}
