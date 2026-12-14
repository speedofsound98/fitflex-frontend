// src/pages/BlogPost.jsx
import React, { useState, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, FileText, Languages, MapPin } from 'lucide-react';
import Navbar from '../components/NavBar';
import usePageTitle from '../hooks/usePageTitle';
import { chipStyle } from '../utils/sport';
import { SITE_URL, normLang, studioPath } from '../utils/studioPage';
import { postPath, blogListPath, studioDisplayName, postDescription } from '../utils/blogPage';
import { useBlogPostLanguage } from '../hooks/useBlogLanguage';

const api = import.meta.env.VITE_API_URL;

export default function BlogPost() {
  const { t, i18n } = useTranslation();
  const { slug } = useParams();
  const { pathname } = useLocation();
  const urlLang = pathname.startsWith('/he/') ? 'he' : 'en';
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  usePageTitle(post ? `${post.title} — FitFlex Blog` : 'Blog — FitFlex');

  // Same post already shown (we only fixed its address): don't load it again.
  const loadedSlug = post?.slug;
  useEffect(() => {
    if (loadedSlug && loadedSlug === slug) return undefined;
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    fetch(`${api}/blog/${encodeURIComponent(slug)}`)
      .then(r => { if (r.status === 404) { if (!cancelled) setNotFound(true); return null; } return r.json(); })
      .then(d => { if (d && !cancelled) setPost(d.post); })
      .catch(() => { if (!cancelled) setNotFound(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug, loadedSlug]);

  useBlogPostLanguage(post, slug, urlLang);

  if (loading) return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <div className="pt-24 px-4 max-w-3xl mx-auto space-y-4">
        <div className="h-8 bg-surface rounded-full animate-pulse w-2/3 shadow-card" />
        <div className="h-64 bg-surface rounded-3xl animate-pulse shadow-card" />
        <div className="h-4 bg-surface rounded-full animate-pulse shadow-card" />
        <div className="h-4 bg-surface rounded-full animate-pulse w-4/5 shadow-card" />
      </div>
    </div>
  );

  if (notFound || !post) return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <div className="pt-24 px-4 max-w-3xl mx-auto text-center py-20">
        <span className="inline-grid place-items-center w-14 h-14 rounded-2xl bg-brand-50 text-brand-500 mx-auto mb-4">
          <FileText className="w-6 h-6" />
        </span>
        <h2 className="font-display font-bold text-2xl text-ink-900 mb-2">{t('blog.postNotFound')}</h2>
        <Link to={blogListPath(urlLang)} className="inline-flex items-center gap-1.5 text-brand-600 font-semibold hover:underline text-sm">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('blog.backToBlog')}
        </Link>
      </div>
    </div>
  );

  const lang = normLang(post.lang);
  const dir = lang === 'he' ? 'rtl' : 'ltr';
  const dateStr = post.published_at
    ? new Date(post.published_at).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';
  const url = `${SITE_URL}${postPath(post)}`;
  const description = postDescription(post) || post.title;
  const tr = post.translation && normLang(post.translation.lang) !== lang ? post.translation : null;
  const trLang = tr ? normLang(tr.lang) : null;
  const studio = post.studio?.slug ? post.studio : null;
  const studioName = studio ? studioDisplayName(studio, lang) : '';
  const enUrl = tr ? `${SITE_URL}${lang === 'en' ? postPath(post) : postPath(tr)}` : null;
  const heUrl = tr ? `${SITE_URL}${lang === 'he' ? postPath(post) : postPath(tr)}` : null;

  return (
    <div className="min-h-screen bg-cream">
      <Helmet>
        <html lang={lang} dir={dir} />
        <title>{`${post.title} | FitFlex`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        {tr && <link rel="alternate" hrefLang="en" href={enUrl} />}
        {tr && <link rel="alternate" hrefLang="he" href={heUrl} />}
        {tr && <link rel="alternate" hrefLang="x-default" href={enUrl} />}

        {/* Open Graph (Facebook, WhatsApp, LinkedIn) */}
        <meta property="og:type" content="article" />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
        <meta property="og:locale" content={lang === 'he' ? 'he_IL' : 'en_US'} />
        {post.cover_image && <meta property="og:image" content={post.cover_image} />}
        <meta property="article:published_time" content={post.published_at} />
        <meta property="article:author" content={post.author_name} />
        {(post.tags || []).map(t => <meta key={t} property="article:tag" content={t} />)}

        {/* Twitter card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={post.title} />
        <meta name="twitter:description" content={description} />
        {post.cover_image && <meta name="twitter:image" content={post.cover_image} />}
      </Helmet>

      <Navbar />
      <div className="pt-24 pb-16 px-4 max-w-3xl mx-auto">

        {/* Back */}
        <Link to={blogListPath(lang)} className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600 transition mb-8">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('blog.backToBlog')}
        </Link>
        <article lang={lang} dir={dir}>

        {/* Cover */}
        {post.cover_image && (
          <div className="w-full h-72 rounded-3xl overflow-hidden mb-8 shadow-card">
            <img src={post.cover_image} alt={post.title} className="w-full h-full object-cover" />
          </div>
        )}

        {/* Tags */}
        {(post.tags || []).length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {post.tags.map(tag => (
              <span key={tag} className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${chipStyle(tag)}`}>{tag}</span>
            ))}
          </div>
        )}

        {/* Title */}
        <h1 className="font-display font-bold text-4xl text-ink-900 leading-tight mb-4">{post.title}</h1>

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-400 mb-10 pb-8 border-b border-ink-100">
          <span className="font-semibold text-ink-600">{studioName || post.author_name}</span>
          {dateStr && <><span>·</span><span>{dateStr}</span></>}
          {tr && (
            <>
              <span>·</span>
              <Link to={postPath(tr)} onClick={() => i18n.changeLanguage(trLang)} hrefLang={trLang} lang={trLang}
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline">
                <Languages className="w-4 h-4" /> {trLang === 'he' ? t('blog.readInHebrew') : t('blog.readInEnglish')}
              </Link>
            </>
          )}
        </div>

        {/* Content */}
        <div
          className="prose prose-lg max-w-none
            prose-headings:font-display prose-headings:font-bold prose-headings:text-ink-900
            prose-p:text-ink-700 prose-p:leading-relaxed
            prose-a:text-brand-600 prose-a:no-underline hover:prose-a:underline
            prose-img:rounded-3xl prose-img:shadow-card
            prose-strong:text-ink-900
            prose-ul:text-ink-700 prose-ol:text-ink-700
            prose-blockquote:border-brand-400 prose-blockquote:text-ink-500"
          // Safe: blog HTML is sanitized server-side on write (sanitize-html in the backend).
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: post.content }}
        />

        {studio && (
          <aside className="mt-12 bg-surface rounded-3xl shadow-card p-6 flex items-center gap-4">
            <span className="inline-grid place-items-center w-12 h-12 rounded-2xl bg-brand-50 text-brand-500 shrink-0">
              <MapPin className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-400">{t('blog.aboutStudio')}</p>
              <Link to={studioPath(studio, lang)} className="font-display font-bold text-lg text-ink-900 hover:text-brand-600 transition">
                {studioName}
              </Link>
              <p className="text-sm text-ink-500">{t('blog.viewStudioPage')}</p>
            </div>
          </aside>
        )}
        </article>
      </div>
    </div>
  );
}
