// src/pages/BlogPost.jsx
import React, { useState, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, CalendarDays, Languages } from 'lucide-react';
import Navbar from '../components/NavBar';
import { Button, PageHeader, EmptyState, SiteFooter, Tag } from '../components/ui';
import { kindsOf, NO_KIND } from '../utils/kinds';
import { PostTags, JournalArt } from './blog/BlogParts';
import { postKind, titleShadow } from './blog/blogKinds';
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
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-3xl mx-auto space-y-4" aria-busy="true">
        <div className="h-12 bg-surface rounded-2xl border-2 border-ink-100 animate-pulse w-2/3" />
        <div className="h-64 bg-surface rounded-2xl border-2 border-ink-100 animate-pulse" />
        <div className="h-4 bg-surface rounded-full border-2 border-ink-100 animate-pulse" />
        <div className="h-4 bg-surface rounded-full border-2 border-ink-100 animate-pulse w-4/5" />
      </main>
      <SiteFooter />
    </div>
  );

  if (notFound || !post) return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Helmet><title>{`${t('blog.postNotFound')} | FitFlex`}</title><meta name="robots" content="noindex" /></Helmet>
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-3xl mx-auto">
        <EmptyState Art={JournalArt} title={t('blog.postNotFound')} body={t('blog.postNotFoundBody')}
          action={<Button to={blogListPath(urlLang)} tone="dark" arrow={false}>{t('blog.backToBlog')}</Button>} />
      </main>
      <SiteFooter />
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
  const shadow = titleShadow(postKind(post));
  const studioLook = studio ? (kindsOf(studio)[0] || NO_KIND) : null;
  const enUrl = tr ? `${SITE_URL}${lang === 'en' ? postPath(post) : postPath(tr)}` : null;
  const heUrl = tr ? `${SITE_URL}${lang === 'he' ? postPath(post) : postPath(tr)}` : null;

  return (
    <div className="min-h-screen bg-cream flex flex-col">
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
      <main className="flex-1 w-full pt-28 pb-16 px-4 max-w-3xl mx-auto">

        {/* Back */}
        <Link to={blogListPath(lang)} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline mb-6">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {t('blog.backToBlog')}
        </Link>
        <article lang={lang} dir={dir}>

        {/* Date and tags, the poster title, who wrote it */}
        <div className="blog-post-title" style={shadow ? { '--title-shadow': shadow } : undefined}>
          {(dateStr || (post.tags || []).length > 0) && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              {dateStr && <Tag tone="cream" icon={CalendarDays}><time dateTime={post.published_at}>{dateStr}</time></Tag>}
              <PostTags tags={post.tags} className="contents" />
            </div>
          )}
          <PageHeader title={post.title}>
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-ink-600">
              <bdi className="font-bold text-ink-900">{studioName || post.author_name}</bdi>
              {tr && (
                <>
                  <span aria-hidden="true">·</span>
                  <Link to={postPath(tr)} onClick={() => i18n.changeLanguage(trLang)} hrefLang={trLang} lang={trLang}
                    className="inline-flex items-center gap-1 font-bold text-brand-700 dark:text-brand-400 hover:underline">
                    <Languages className="w-4 h-4" aria-hidden="true" /> {trLang === 'he' ? t('blog.readInHebrew') : t('blog.readInEnglish')}
                  </Link>
                </>
              )}
            </p>
          </PageHeader>
        </div>

        {/* Cover */}
        {post.cover_image && (
          <div className="w-full h-72 sm:h-96 rounded-2xl overflow-hidden mb-10 border-2 border-ink-900">
            <img src={post.cover_image} alt={post.title} className="w-full h-full object-cover" />
          </div>
        )}

        {/* Content: Inter/Heebo at reading width; the prose colours follow the theme tokens. */}
        <div
          className="prose prose-lg max-w-prose
            [--tw-prose-body:var(--color-ink-700)] [--tw-prose-headings:var(--color-ink-900)]
            [--tw-prose-lead:var(--color-ink-700)] [--tw-prose-bold:var(--color-ink-900)]
            [--tw-prose-links:var(--color-brand-700)] dark:[--tw-prose-links:var(--color-brand-400)]
            [--tw-prose-counters:var(--color-ink-500)] [--tw-prose-bullets:var(--color-ink-500)]
            [--tw-prose-hr:var(--color-ink-200)] [--tw-prose-quotes:var(--color-ink-900)]
            [--tw-prose-quote-borders:var(--color-ink-900)] [--tw-prose-captions:var(--color-ink-600)]
            [--tw-prose-code:var(--color-ink-900)] [--tw-prose-th-borders:var(--color-ink-300)]
            [--tw-prose-td-borders:var(--color-ink-100)]
            prose-headings:font-sans prose-headings:font-bold
            prose-p:leading-relaxed
            prose-a:font-semibold prose-a:underline-offset-2 prose-a:hover:decoration-2
            prose-blockquote:font-medium prose-blockquote:not-italic
            prose-img:rounded-xl prose-img:border-2 prose-img:border-ink-900"
          // Safe: blog HTML is sanitized server-side on write (sanitize-html in the backend).
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: post.content }}
        />

        {studio && (
          <aside className="mt-12 bg-surface rounded-2xl border-2 border-ink-100 p-6 flex items-center gap-4">
            <span aria-hidden="true" className="page-initial grid place-items-center w-16 h-16 shrink-0 rounded-xl border-2 border-ink-900 text-3xl!"
              style={{ background: studioLook.bg, color: studioLook.fg }}>
              {(studioName || '?').charAt(0)}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink-600">{t('blog.aboutStudio')}</p>
              <Link to={studioPath(studio, lang)} dir="auto" className="text-lg font-bold text-ink-900 hover:underline">
                {studioName}
              </Link>
              <p className="text-sm text-ink-600">{t('blog.viewStudioPage')}</p>
            </div>
          </aside>
        )}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
