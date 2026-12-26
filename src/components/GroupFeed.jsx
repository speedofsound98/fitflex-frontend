// src/components/GroupFeed.jsx — posts + comments for a group. Posts and comments sit in quiet
// containers; what members wrote keeps its own direction (dir="auto").
import authFetch from '../utils/authFetch';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Megaphone, MessageCircle, Send, X } from 'lucide-react';
import { EmptyState, Button } from './ui';
import { Initial } from './CommunityBits';
import { quiet, fieldClass, areaClass } from '../utils/community';
import { PackArt } from '../pages/home/Illustrations';

const api = import.meta.env.VITE_API_URL;

function timeAgo(date, t) {
  const mins = Math.floor((Date.now() - new Date(date)) / 60000);
  if (mins < 1) return t('groups.feed.justNow');
  if (mins < 60) return t('groups.feed.minutesAgo', { n: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t('groups.feed.hoursAgo', { n: hrs });
  return t('groups.feed.daysAgo', { count: Math.floor(hrs / 24) });
}

function CommentThread({ postId, isMember, currentUserId, isAdmin }) {
  const { t } = useTranslation();
  const [comments, setComments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    authFetch(`${api}/posts/${postId}/comments`)
      .then(r => r.json())
      .then(d => { setComments(d.comments || []); setLoaded(true); });
  }, [postId]);

  async function addComment(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const res = await authFetch(`${api}/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.trim() }),
    });
    const data = await res.json();
    if (res.ok) { setComments(prev => [...prev, data.comment]); setText(''); }
  }

  async function deleteComment(id) {
    await authFetch(`${api}/comments/${id}`, { method: 'DELETE' });
    setComments(prev => prev.filter(c => c.id !== id));
  }

  if (!loaded) return <p className="text-sm text-ink-500 px-4 pb-4">{t('common.loading')}</p>;

  return (
    <div className="px-4 pb-4 space-y-3">
      {comments.map(c => (
        <div key={c.id} className="flex gap-2">
          <Initial name={c.user_name} size="sm" />
          <div className="flex-1 min-w-0 bg-cream rounded-2xl px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span dir="auto" className="text-sm font-bold text-ink-900">{c.user_name}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-500">{timeAgo(c.created_at, t)}</span>
                {(c.user_id === currentUserId || isAdmin) && (
                  <button type="button" onClick={() => deleteComment(c.id)} aria-label={t('groups.feed.deleteComment')}
                    className="text-ink-500 hover:text-rose-700 dark:hover:text-rose-400 transition-colors"><X className="w-3.5 h-3.5" aria-hidden="true" /></button>
                )}
              </div>
            </div>
            <p dir="auto" className="text-sm text-ink-700 mt-0.5 whitespace-pre-wrap">{c.content}</p>
          </div>
        </div>
      ))}
      {isMember && (
        <form onSubmit={addComment} className="flex gap-2">
          <input
            className={`flex-1 ${fieldClass}`}
            aria-label={t('groups.feed.commentPlaceholder')}
            placeholder={t('groups.feed.commentPlaceholder')}
            dir="auto"
            value={text}
            onChange={e => setText(e.target.value)}
          />
          <Button type="submit" size="sm" tone="dark" arrow={false} disabled={!text.trim()}>
            <Send className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" /> {t('groups.feed.send')}
          </Button>
        </form>
      )}
    </div>
  );
}

export default function GroupFeed({ groupId, isMember, isAdmin }) {
  const { t } = useTranslation();
  const [posts, setPosts] = useState([]);
  const [feedLocked, setFeedLocked] = useState(false);
  const [text, setText] = useState('');
  const [broadcastText, setBroadcastText] = useState('');
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [openComments, setOpenComments] = useState({});
  const [msg, setMsg] = useState('');
  const [msgOk, setMsgOk] = useState(true);

  const currentUserId = Number(localStorage.getItem('userId'));

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    fetch(`${api}/groups/${groupId}/posts`, { headers, credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.feedPrivate) { setFeedLocked(true); return; }
        setPosts(d.posts || []);
      });
  }, [groupId]);

  async function broadcast(e) {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    const res = await authFetch(`${api}/groups/${groupId}/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: broadcastText.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsgOk(true);
      setMsg(t('groups.feed.broadcastSent', { count: data.sent }));
      setBroadcastText('');
      setShowBroadcast(false);
      setTimeout(() => setMsg(''), 4000);
    }
  }

  async function createPost(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const res = await authFetch(`${api}/groups/${groupId}/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setPosts(prev => [data.post, ...prev]);
      setText('');
    } else {
      setMsgOk(false);
      setMsg(data.error || t('groups.feed.postFailed'));
      setTimeout(() => setMsg(''), 3000);
    }
  }

  async function deletePost(id) {
    if (!confirm(t('groups.feed.confirmDelete'))) return;
    await authFetch(`${api}/posts/${id}`, { method: 'DELETE' });
    setPosts(prev => prev.filter(p => p.id !== id));
  }

  function toggleComments(postId) {
    setOpenComments(prev => ({ ...prev, [postId]: !prev[postId] }));
  }

  if (feedLocked) {
    return (
      <div className={`${quiet} px-6 py-4`}>
        <EmptyState Art={PackArt} title={t('groups.feed.lockedTitle')} body={t('groups.feed.lockedBody')} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Broadcast (admin only) */}
      {isAdmin && (
        <div className={`${quiet} p-4`}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-ink-900 flex items-center gap-1.5">
              <Megaphone className="w-4 h-4" aria-hidden="true" /> {t('groups.feed.broadcastTitle')}
            </p>
            <button type="button" onClick={() => setShowBroadcast(o => !o)} aria-expanded={showBroadcast}
              className="text-sm font-bold text-ink-900 underline hover:no-underline">
              {showBroadcast ? t('common.cancel') : t('groups.feed.compose')}
            </button>
          </div>
          {showBroadcast && (
            <form onSubmit={broadcast} className="mt-3 flex flex-col gap-2">
              <textarea rows={2} className={areaClass} dir="auto"
                aria-label={t('groups.feed.broadcastTitle')}
                placeholder={t('groups.feed.broadcastPlaceholder')}
                value={broadcastText} onChange={e => setBroadcastText(e.target.value)} />
              <Button type="submit" size="sm" tone="dark" arrow={false} className="self-end" disabled={!broadcastText.trim()}>
                {t('groups.feed.sendAll')}
              </Button>
            </form>
          )}
        </div>
      )}

      {msg && (
        <p role={msgOk ? 'status' : 'alert'} className={`text-sm font-semibold ${msgOk ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>{msg}</p>
      )}

      {isMember && (
        <div className={`${quiet} p-4`}>
          <form onSubmit={createPost} className="flex flex-col gap-3">
            <textarea
              rows={2}
              className={areaClass}
              dir="auto"
              aria-label={t('groups.feed.postPlaceholder')}
              placeholder={t('groups.feed.postPlaceholder')}
              value={text}
              onChange={e => setText(e.target.value)}
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" arrow={false} disabled={!text.trim()}>{t('groups.feed.post')}</Button>
            </div>
          </form>
        </div>
      )}

      {/* Posts */}
      {posts.length === 0 ? (
        <div className={`${quiet} px-6 py-4`}>
          <EmptyState Art={PackArt} title={t('groups.feed.emptyTitle')}
            body={isMember ? t('groups.feed.emptyBody') : t('groups.feed.emptyBodyGuest')} />
        </div>
      ) : posts.map(post => (
        <article key={post.id} className={`${quiet} overflow-hidden`}>
          {/* Post header */}
          <div className="flex items-start gap-3 px-4 pt-4 pb-3">
            <Initial name={post.user_name} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span dir="auto" className="font-bold text-sm text-ink-900">{post.user_name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-500">{timeAgo(post.created_at, t)}</span>
                  {(post.user_id === currentUserId || isAdmin) && (
                    <button type="button" onClick={() => deletePost(post.id)} aria-label={t('groups.feed.deletePost')}
                      className="text-ink-500 hover:text-rose-700 dark:hover:text-rose-400 transition-colors"><X className="w-4 h-4" aria-hidden="true" /></button>
                  )}
                </div>
              </div>
              <p dir="auto" className="text-ink-700 mt-1 whitespace-pre-wrap">{post.content}</p>
            </div>
          </div>

          {/* Comment toggle */}
          <div className="px-4 pb-3 border-t-2 border-ink-100 pt-2">
            <button
              type="button"
              onClick={() => toggleComments(post.id)}
              aria-expanded={!!openComments[post.id]}
              className="inline-flex items-center gap-1.5 text-sm text-ink-700 hover:text-ink-900 hover:underline font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              {openComments[post.id] ? t('groups.feed.hide') : (post.comment_count > 0 ? t('groups.feed.comments', { count: Number(post.comment_count) }) : t('groups.feed.comment'))}
            </button>
          </div>

          {/* Comments */}
          {openComments[post.id] && (
            <CommentThread
              postId={post.id}
              isMember={isMember}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
            />
          )}
        </article>
      ))}
    </div>
  );
}
