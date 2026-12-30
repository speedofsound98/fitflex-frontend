// src/pages/Messages.jsx  — DM inbox + conversation view
// Two panes on wide screens (conversations + thread); on phones one pane at a time, with a way
// back to the list. Data flow is unchanged: inbox on load, thread when ?type&id is in the address.
import authFetch from '../utils/authFetch';
import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import Navbar from '../components/NavBar';
import { inputClass } from '../components/AuthShell';
import { PageHeader, EmptyState, Button, Tag, SiteFooter } from '../components/ui';
import { PackArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

const api = import.meta.env.VITE_API_URL;

function timeAgo(date, t, lang) {
  const mins = Math.floor((Date.now() - new Date(date)) / 60000);
  if (mins < 1) return t('messages.justNow');
  if (mins < 60) return t('messages.minutesAgo', { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t('messages.hoursAgo', { count: hrs });
  return new Date(date).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { month: 'short', day: 'numeric' });
}

// The partner's initial on a flat sticker, no gradient.
function Avatar({ name }) {
  return (
    <div aria-hidden="true" className="w-10 h-10 rounded-full bg-cream border-2 border-ink-900 flex items-center justify-center text-ink-900 text-sm font-bold flex-shrink-0">
      {name?.[0]?.toUpperCase() || '?'}
    </div>
  );
}

export default function Messages() {
  usePageTitle('Messages');
  const { t, i18n } = useTranslation();
  const lang = i18n?.language;
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const bottomRef = useRef(null);

  const myId = Number(localStorage.getItem('userId'));
  const myRole = localStorage.getItem('userRole') || 'user';
  const myType = myRole === 'studio' ? 'studio' : 'user';

  // Active conversation from URL params
  const activeType = searchParams.get('type');
  const activeId = searchParams.get('id');
  const activeName = searchParams.get('name');

  useEffect(() => {
    authFetch(`${api}/messages/inbox`)
      .then(r => r.json())
      .then(d => setConversations(d.conversations || []));
  }, []);

  useEffect(() => {
    if (!activeType || !activeId) return;
    setPartnerName(activeName || '');
    setMessages([]);
    authFetch(`${api}/messages/${activeType}/${activeId}`)
      .then(r => r.json())
      .then(d => setMessages(d.messages || []));
  }, [activeType, activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!text.trim() || !activeType || !activeId) return;
    const res = await authFetch(`${api}/messages/${activeType}/${activeId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setMessages(prev => [...prev, data.message]);
      setText('');
      // Update conversation list
      setConversations(prev => {
        const existing = prev.find(c => c.partner_type === activeType && c.partner_id === Number(activeId));
        const updated = { ...data.message, partner_type: activeType, partner_id: Number(activeId), partner_name: partnerName };
        if (existing) return prev.map(c => c.partner_type === activeType && c.partner_id === Number(activeId) ? updated : c);
        return [updated, ...prev];
      });
    }
  }

  function openConversation(type, id, name) {
    setSearchParams({ type, id: String(id), name });
  }

  const hasActive = !!(activeType && activeId);

  return (
    <>
    <div className="min-h-screen bg-paper">
      <Navbar />
      <main className="pt-28 pb-16 px-4 max-w-5xl mx-auto">
        <PageHeader title={t('messages.title')} sub={t('messages.sub')} />

        {!hasActive && conversations.length === 0 ? (
          <div className="bg-surface rounded-2xl border-2 border-ink-100 px-4">
            <EmptyState Art={PackArt} title={t('messages.emptyTitle')} body={t('messages.emptyBody')}
              action={<Button to="/studios" tone="dark">{t('messages.findStudio')}</Button>} />
          </div>
        ) : (
          <div className="flex flex-col md:flex-row gap-4 md:h-[600px]">
            {/* Conversations: always on wide screens; on phones only while no thread is open */}
            <nav aria-label={t('messages.conversations')}
              className={`${hasActive ? 'hidden md:flex' : 'flex'} md:w-80 bg-surface rounded-2xl border-2 border-ink-100 flex-col overflow-hidden flex-shrink-0`}>
              <h2 className="px-5 py-4 border-b-2 border-ink-100 font-bold text-ink-900">{t('messages.conversations')}</h2>
              <div className="flex-1 overflow-y-auto divide-y divide-ink-100">
                {conversations.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-ink-500 text-center">{t('messages.noOthers')}</p>
                ) : conversations.map(c => {
                  const active = activeType === c.partner_type && Number(activeId) === c.partner_id;
                  const unread = !c.read && c.recipient_type === myType && c.recipient_id === myId;
                  return (
                    <button
                      type="button"
                      key={`${c.partner_type}-${c.partner_id}`}
                      onClick={() => openConversation(c.partner_type, c.partner_id, c.partner_name)}
                      aria-current={active ? 'true' : undefined}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-start border-s-4 transition-colors ${active ? 'border-brand-700 bg-cream' : 'border-transparent hover:bg-paper'}`}
                    >
                      <Avatar name={c.partner_name} />
                      <div className="flex-1 min-w-0">
                        <p dir="auto" className={`text-sm text-ink-900 truncate text-start ${unread ? 'font-bold' : 'font-semibold'}`}>{c.partner_name}</p>
                        <p dir="auto" className="text-sm text-ink-500 truncate text-start">{c.content}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="text-xs text-ink-500 tabular-nums">{timeAgo(c.created_at, t, lang)}</span>
                        {unread && <Tag tone="orange">{t('messages.unread')}</Tag>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Thread */}
            {hasActive ? (
              <section aria-label={partnerName || t('messages.title')}
                className="flex-1 min-w-0 h-[70vh] min-h-[420px] md:h-auto md:min-h-0 bg-surface rounded-2xl border-2 border-ink-100 flex flex-col overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 border-b-2 border-ink-100">
                  <button type="button" onClick={() => setSearchParams({})}
                    className="md:hidden inline-flex items-center justify-center w-11 h-11 -ms-2 rounded-full text-ink-700 hover:bg-paper"
                    aria-label={t('messages.back')}>
                    <ArrowLeft className="w-5 h-5 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <Avatar name={partnerName} />
                  <h2 dir="auto" className="font-bold text-ink-900 truncate">{partnerName}</h2>
                </div>

                <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 bg-paper">
                  {messages.length === 0 && (
                    <p className="text-center text-sm text-ink-500 py-10">{t('messages.threadEmpty')}</p>
                  )}
                  {messages.map(m => {
                    const isMine = m.sender_type === myType && m.sender_id === myId;
                    return (
                      <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] sm:max-w-md px-4 py-2.5 rounded-2xl text-[0.9375rem] leading-relaxed ${isMine ? 'bg-brand-700 text-white rounded-ee-sm' : 'bg-surface text-ink-900 border-2 border-ink-100 rounded-es-sm'}`}>
                          <p dir="auto" className="whitespace-pre-wrap break-words">{m.content}</p>
                          <p className={`text-xs mt-1 tabular-nums ${isMine ? 'text-white' : 'text-ink-500'}`}>{timeAgo(m.created_at, t, lang)}</p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                <form onSubmit={sendMessage} className="px-3 sm:px-4 py-3 border-t-2 border-ink-100 flex items-center gap-2">
                  <input
                    dir="auto"
                    className={`${inputClass} flex-1 min-w-0`}
                    placeholder={t('messages.placeholder')}
                    aria-label={t('messages.inputLabel', { name: partnerName })}
                    value={text}
                    onChange={e => setText(e.target.value)}
                  />
                  <Button type="submit" arrow={false} disabled={!text.trim()}>
                    <Send className="w-4 h-4 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden="true" />
                    {t('messages.send')}
                  </Button>
                </form>
              </section>
            ) : (
              <div className="hidden md:flex flex-1 bg-surface rounded-2xl border-2 border-ink-100 items-center justify-center p-6">
                <div className="text-center max-w-xs">
                  <MessageCircle className="w-6 h-6 mx-auto mb-3 text-ink-500" strokeWidth={1.75} aria-hidden="true" />
                  <p className="font-bold text-ink-900">{t('messages.pickTitle')}</p>
                  <p className="text-sm text-ink-500 mt-1">{t('messages.pickBody')}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
    <SiteFooter />
    </>
  );
}
