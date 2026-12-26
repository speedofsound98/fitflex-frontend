// "From the blog" on a studio page: that studio's published posts in the page's language.
// Shows nothing while loading, on error, or when there are none.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
    <section className="mt-10 bg-surface rounded-2xl border-2 border-ink-100 p-6" aria-labelledby="studio-blog-heading">
      {/* Inside the calm page theme the heading keeps the theme's serif. */}
      <h2 id="studio-blog-heading"
        className="text-lg font-bold text-ink-900 mb-3 in-[.theme-calm]:font-display in-[.theme-calm]:font-normal in-[.theme-calm]:text-2xl">
        {t('blog.fromTheBlog')}
      </h2>
      <ul className="divide-y divide-ink-100">
        {posts.map(p => (
          <li key={p.id ?? p.slug}>
            <Link to={postPath(p)} className="group block py-3">
              <span dir="auto" className="block font-bold text-ink-900 group-hover:text-brand-700 group-hover:underline">{p.title}</span>
              {p.excerpt && <span dir="auto" className="block text-sm text-ink-600 line-clamp-2">{p.excerpt}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <Link to={studioBlogPath(studioSlug, lang)} className="inline-flex items-center gap-1 mt-3 text-sm font-bold text-brand-700 hover:underline">
        {t('blog.allPostsBy')} <span aria-hidden="true" className="inline-block rtl:rotate-180">→</span>
      </Link>
    </section>
  );
}
