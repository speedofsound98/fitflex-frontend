// src/pages/Blog.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../components/NavBar';
import { Button, PageHeader, EmptyState, SiteFooter } from '../components/ui';
import { kindsOf } from '../utils/kinds';
import { PostCard, JournalArt } from './blog/BlogParts';
import { titleShadow } from './blog/blogKinds';
import { SITE_URL, BRAND, studioPath, validKey } from '../utils/studioPage';
import { blogListPath, studioBlogPath, studioBlogTitle, studioDisplayName } from '../utils/blogPage';
import { useBlogListLanguage } from '../hooks/useBlogLanguage';

const api = import.meta.env.VITE_API_URL;

function relativeTime(date, t) {
  if (!date) return '';
  const d = new Date(date);
  const days = Math.floor((new Date() - d) / 86400000);
  if (days === 0) return t('blog.today');
  if (days === 1) return t('blog.yesterday');
  if (days < 30) return t('blog.daysAgo', { count: days });
  if (days < 365) return t('blog.monthsAgo', { count: Math.floor(days / 30) });
  return t('blog.yearsAgo', { count: Math.floor(days / 365) });
}

// A studio's post is signed with the studio's name in the page's language.
const authorLabel = (post, lang) =>
  (post.author_type === 'studio' && post.studio ? studioDisplayName(post.studio, lang) : '') || post.author_name;

// /blog and /he/blog: every post in that language. /studios/:key/blog and
// /he/studios/:key/blog: one studio's posts ("Laurence Berman's blog").
export default function Blog() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { key } = useParams();
  const lang = pathname.startsWith('/he/') ? 'he' : 'en';
  const [studio, setStudio] = useState(null);       // the studio, for a studio's blog
  const [studioMissing, setStudioMissing] = useState(false);
  const listPath = useCallback(lg => (key ? studioBlogPath(studio?.slug || key, lg) : blogListPath(lg)), [key, studio]);
  useBlogListLanguage(lang, listPath);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState('');

  // A studio's blog: find the studio (old addresses forward to the current one).
  useEffect(() => {
    setStudio(null); setStudioMissing(false);
    if (!key) return;
    if (!validKey(key)) { setStudioMissing(true); return; }
    let cancelled = false;
    fetch(`${api}/studio-pages/${encodeURIComponent(key)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (cancelled) return;
        if (!d?.studio) { setStudioMissing(true); return; }
        setStudio(d.studio);
        if (d.studio.slug && d.studio.slug !== key) navigate(studioBlogPath(d.studio.slug, lang), { replace: true });
      })
      .catch(() => { if (!cancelled) setStudioMissing(true); });
    return () => { cancelled = true; };
  }, [key, lang, navigate]);

  useEffect(() => {
    if (key && !studio) { if (studioMissing) setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setActiveTag('');
    const filter = studio ? `&studio=${encodeURIComponent(studio.slug)}` : '';
    fetch(`${api}/blog?lang=${lang}${filter}`)
      .then(r => r.json())
      .then(d => { if (!cancelled) setPosts(d.posts || []); })
      .catch(() => { if (!cancelled) setPosts([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [lang, key, studio, studioMissing]);

  const studioTitle = studio ? studioBlogTitle(studio, lang) : '';
  const pageTitle = studio ? `${studioTitle} | ${BRAND}` : lang === 'he' ? `${t('blog.title')} | ${BRAND}` : 'FitFlex Blog';
  const canonicalFor = lg => `${SITE_URL}${listPath(lg)}`;
  const description = studio
    ? (lang === 'he' ? `מאמרים מאת ${studioDisplayName(studio, 'he')} ב-FitFlex.` : `Articles by ${studioDisplayName(studio, 'en')} on FitFlex.`)
    : 'Training tips, running routes, and fitness inspiration from the FitFlex community.';

  const allTags = [...new Set(posts.flatMap(p => p.tags || []))].sort();
  const filtered = activeTag ? posts.filter(p => (p.tags || []).includes(activeTag)) : posts;
  const [featured, ...rest] = filtered;
  // A studio's blog: the title's shadow takes the colour of the studio's first kind of mover.
  const studioShadow = studio ? titleShadow(kindsOf(studio)[0]) : undefined;

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Helmet>
        <html lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'} />
        <title>{pageTitle}</title>
        {studioMissing && <meta name="robots" content="noindex" />}
        <link rel="canonical" href={canonicalFor(lang)} />
        <link rel="alternate" hrefLang="en" href={canonicalFor('en')} />
        <link rel="alternate" hrefLang="he" href={canonicalFor('he')} />
        <link rel="alternate" hrefLang="x-default" href={canonicalFor('en')} />
        <meta name="description" content={description} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
      </Helmet>
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-5xl mx-auto">

        {key ? (
          <div style={studioShadow ? { '--title-shadow': studioShadow } : undefined}>
            {studio && (
              <Link to={studioPath(studio, lang)}
                className="inline-flex items-center gap-1.5 mb-5 rounded-full border-2 border-ink-900 bg-surface px-4 py-2 text-sm font-bold text-ink-900 transition-colors hover:bg-ink-900 hover:text-cream">
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> <span>{t('blog.toStudioPage', { name: studioDisplayName(studio, lang) })}</span>
              </Link>
            )}
            <PageHeader title={studioMissing ? t('blog.studioNotFound') : studioTitle || '\u00a0'}>
              {studioMissing && (
                <div className="mt-6"><Button to={blogListPath(lang)} tone="dark" arrow={false}>{t('blog.backToBlog')}</Button></div>
              )}
            </PageHeader>
          </div>
        ) : (
          <PageHeader title={t('blog.title')} sub={t('blog.subtitle')} />
        )}

        {/* Tag filter */}
        {allTags.length > 0 && (
          <div role="group" aria-label={t('blog.filterByTag')} className="flex gap-2 flex-wrap mb-8">
            {['', ...allTags].map(tag => {
              const active = activeTag === tag;
              return (
                <button key={tag || 'all'} type="button" aria-pressed={active}
                  onClick={() => setActiveTag(tag && !active ? tag : '')}
                  className={`inline-flex items-center rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors
                    ${active ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-200 bg-surface text-ink-800 hover:border-ink-900'}`}>
                  {tag ? <bdi>{tag}</bdi> : t('blog.all')}
                </button>
              );
            })}
          </div>
        )}

        {loading && (
          <div className="space-y-4" aria-busy="true">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-surface rounded-2xl border-2 border-ink-100 h-40 animate-pulse" />
            ))}
          </div>
        )}

        {!loading && !studioMissing && filtered.length === 0 && (
          <EmptyState Art={JournalArt} title={t('blog.noPosts')} body={t('blog.checkBack')}
            action={studio
              ? <Button to={blogListPath(lang)} tone="dark">{t('blog.readAllPosts')}</Button>
              : <Button to="/studios" tone="dark">{t('blog.findStudio')}</Button>} />
        )}

        {!loading && featured && (
          <>
            {/* Featured post */}
            <div className="mb-8">
              <PostCard post={featured} featured author={authorLabel(featured, lang)} when={relativeTime(featured.published_at, t)} />
            </div>

            {/* Rest of posts */}
            {rest.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-6">
                {rest.map(post => (
                  <PostCard key={post.id} post={post} author={authorLabel(post, lang)} when={relativeTime(post.published_at, t)} />
                ))}
              </div>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
