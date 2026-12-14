// "From the blog" on a studio page: that studio's published posts in the page's language.
// Shows nothing while loading, on error, or when there are none.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import { postPath, studioBlogPath } from '../utils/blogPage';

export default function StudioBlogPosts({ studioSlug, lang }) {
  const { t } = useTranslation();
  const [posts, setPosts] = useState([]);
  const api = import.meta.env.VITE_API_URL;

  useEffect(() => {
    if (!studioSlug) return undefined;
    let cancelled = false;
    const q = new URLSearchParams({ studio: studioSlug, lang });
    fetch(`${api}/blog?${q}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled) setPosts(Array.isArray(d?.posts) ? d.posts : []); })
      .catch(() => { if (!cancelled) setPosts([]); });
    return () => { cancelled = true; };
  }, [api, studioSlug, lang]);

  if (!posts.length) return null;
  return (
    <section className="mt-10 bg-surface rounded-3xl shadow-card p-6" aria-labelledby="studio-blog-heading">
      <h2 id="studio-blog-heading" className="font-display font-bold text-lg text-ink-900 mb-4">{t('blog.fromTheBlog')}</h2>
      <ul className="space-y-3">
        {posts.map(p => (
          <li key={p.id ?? p.slug}>
            <Link to={postPath(p)} className="group flex items-start gap-3">
              <span className="inline-grid place-items-center w-9 h-9 rounded-xl bg-brand-50 text-brand-500 shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink-900 group-hover:text-brand-600 transition">{p.title}</span>
                {p.excerpt && <span className="block text-sm text-ink-500 line-clamp-2">{p.excerpt}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link to={studioBlogPath(studioSlug, lang)} className="inline-block mt-4 text-sm font-semibold text-brand-600 hover:underline">
        {t('blog.allPostsBy')}
      </Link>
    </section>
  );
}
