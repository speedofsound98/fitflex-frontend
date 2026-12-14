// src/pages/Blog.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { FileText, ArrowLeft } from 'lucide-react';
import Navbar from '../components/NavBar';
import { chipStyle } from '../utils/sport';
import { SITE_URL, BRAND, studioPath, validKey } from '../utils/studioPage';
import { postPath, blogListPath, studioBlogPath, studioBlogTitle, studioDisplayName } from '../utils/blogPage';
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

  return (
    <div className="min-h-screen bg-cream">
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
      <div className="pt-24 pb-16 px-4 max-w-5xl mx-auto">

        {key ? (
          <div className="mb-10">
            {studio && (
              <Link to={studioPath(studio, lang)} className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-brand-600 transition mb-3">
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('blog.toStudioPage', { name: studioDisplayName(studio, lang) })}
              </Link>
            )}
            <h1 className="font-display font-bold text-4xl sm:text-5xl text-ink-900 leading-[1.05]">
              {studioMissing ? t('blog.studioNotFound') : studioTitle || '\u00a0'}
            </h1>
          </div>
        ) : (
          <div className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-500 mb-2">{t('blog.theJournal')}</p>
            <h1 className="font-display font-bold text-4xl sm:text-5xl text-ink-900 leading-[1.05]">{t('blog.title')}</h1>
            <p className="text-ink-500 mt-3 text-lg max-w-xl">{t('blog.subtitle')}</p>
          </div>
        )}

        {/* Tag filter */}
        {allTags.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-8">
            <button onClick={() => setActiveTag('')}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold transition
                ${!activeTag ? 'bg-ink-900 dark:bg-ink-100 text-white' : 'bg-surface text-ink-600 shadow-card hover:text-ink-900'}`}>
              {t('blog.all')}
            </button>
            {allTags.map(tag => (
              <button key={tag} onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition
                  ${activeTag === tag ? 'bg-ink-900 dark:bg-ink-100 text-white' : 'bg-surface text-ink-600 shadow-card hover:text-ink-900'}`}>
                {tag}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-surface rounded-3xl h-40 animate-pulse shadow-card" />
            ))}
          </div>
        )}

        {!loading && !studioMissing && filtered.length === 0 && (
          <div className="text-center py-20">
            <span className="inline-grid place-items-center w-14 h-14 rounded-2xl bg-brand-50 text-brand-500 mx-auto mb-4">
              <FileText className="w-6 h-6" />
            </span>
            <p className="font-display font-bold text-ink-800">{t('blog.noPosts')}</p>
            <p className="text-sm text-ink-400 mt-1">{t('blog.checkBack')}</p>
          </div>
        )}

        {!loading && featured && (
          <>
            {/* Featured post */}
            <Link to={postPath(featured)} className="block group mb-8">
              <div className="bg-surface rounded-3xl shadow-card overflow-hidden hover:-translate-y-1 hover:shadow-card-lg transition duration-300">
                {featured.cover_image && (
                  <div className="w-full h-64 overflow-hidden">
                    <img src={featured.cover_image} alt={featured.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  </div>
                )}
                <div className="p-7">
                  <div className="flex flex-wrap gap-2 mb-3">
                    {(featured.tags || []).map(tag => (
                      <span key={tag} className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${chipStyle(tag)}`}>{tag}</span>
                    ))}
                  </div>
                  <h2 className="font-display font-bold text-2xl text-ink-900 group-hover:text-brand-600 transition mb-2 leading-tight">
                    {featured.title}
                  </h2>
                  {featured.excerpt && <p className="text-ink-500 text-sm line-clamp-3 mb-4">{featured.excerpt}</p>}
                  <div className="flex items-center gap-2 text-xs text-ink-400">
                    <span className="font-semibold text-ink-600">{authorLabel(featured, lang)}</span>
                    <span>·</span>
                    <span>{relativeTime(featured.published_at, t)}</span>
                  </div>
                </div>
              </div>
            </Link>

            {/* Rest of posts */}
            {rest.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-5">
                {rest.map(post => (
                  <Link key={post.id} to={postPath(post)} className="block group">
                    <div className="bg-surface rounded-3xl shadow-card overflow-hidden hover:-translate-y-1 hover:shadow-card-lg transition duration-300 h-full flex flex-col">
                      {post.cover_image && (
                        <div className="w-full h-44 overflow-hidden flex-shrink-0">
                          <img src={post.cover_image} alt={post.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        </div>
                      )}
                      <div className="p-5 flex flex-col flex-1">
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {(post.tags || []).map(tag => (
                            <span key={tag} className={`text-xs font-semibold px-2 py-0.5 rounded-full ${chipStyle(tag)}`}>{tag}</span>
                          ))}
                        </div>
                        <h3 className="font-display font-bold text-ink-900 group-hover:text-brand-600 transition text-lg mb-1 leading-tight">
                          {post.title}
                        </h3>
                        {post.excerpt && <p className="text-ink-500 text-sm line-clamp-2 flex-1">{post.excerpt}</p>}
                        <div className="flex items-center gap-2 text-xs text-ink-400 mt-3">
                          <span className="font-semibold text-ink-600">{authorLabel(post, lang)}</span>
                          <span>·</span>
                          <span>{relativeTime(post.published_at, t)}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
