// BlogParts.jsx — pieces shared by the blog list (Blog.jsx) and a post (BlogPost.jsx): a post's
// tags as stickers, the post card and the empty-blog scene.
// A post's kind colours its card band and tags (src/utils/kinds.js); posts with no kind tag get
// the neutral look. Text authors wrote keeps its own direction (dir="auto").
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NO_KIND } from '../../utils/kinds';
import { postPath } from '../../utils/blogPage';
import { Tag } from '../../components/ui';
import { postKind, tagTone } from './blogKinds';

export function PostTags({ tags, className = '' }) {
  if (!tags?.length) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {tags.map(tag => <Tag key={tag} tone={tagTone(tag)}><bdi>{tag}</bdi></Tag>)}
    </div>
  );
}

// A post in a list: its cover, or a band in its kind's colour with the title's initial.
export function PostCard({ post, author, when, featured = false }) {
  const { t } = useTranslation();
  const kind = postKind(post);
  const look = kind || NO_KIND;
  const Heading = featured ? 'h2' : 'h3';
  return (
    <Link to={postPath(post)} className="pop-card group flex h-full flex-col overflow-hidden rounded-2xl bg-surface">
      {post.cover_image ? (
        <div className={`w-full shrink-0 overflow-hidden border-b-2 border-ink-900 ${featured ? 'h-64' : 'h-44'}`}>
          <img src={post.cover_image} alt={post.title} className="h-full w-full object-cover" />
        </div>
      ) : (
        <div data-testid="post-band" className={`flex items-end justify-between gap-3 border-b-2 border-ink-900 px-5 pt-4 pb-2 ${featured ? 'min-h-[7rem]' : 'min-h-[5.5rem]'}`}
          style={{ background: look.bg, color: look.fg }}>
          <span aria-hidden="true" className="page-initial">{(post.title || '?').trim().charAt(0)}</span>
          {kind && <span className="pb-2 text-xs font-bold uppercase tracking-wide">{t(`studios.kinds.${kind.id}`)}</span>}
        </div>
      )}
      <div className={`flex flex-1 flex-col gap-2 ${featured ? 'p-6 sm:p-7' : 'p-5'}`}>
        <PostTags tags={post.tags} />
        <Heading dir="auto" className={`font-bold leading-tight text-ink-900 group-hover:underline ${featured ? 'text-2xl' : 'text-lg'}`}>
          {post.title}
        </Heading>
        {post.excerpt && (
          <p dir="auto" className={`flex-1 text-sm text-ink-600 ${featured ? 'line-clamp-3' : 'line-clamp-2'}`}>{post.excerpt}</p>
        )}
        <p className="mt-auto flex flex-wrap items-center gap-x-2 pt-1 text-sm text-ink-600">
          <bdi className="font-bold text-ink-800">{author}</bdi>
          {when && <><span aria-hidden="true">·</span><span>{when}</span></>}
        </p>
      </div>
    </Link>
  );
}

// The empty blog: an open notebook, a pencil and a cup of tea on a desk. In the style of the
// home page's kit (src/pages/home/Illustrations.jsx): round strokes, flat colour. Decorative.
export function JournalArt({ className }) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" className={className}
      aria-hidden="true" focusable="false" fill="none" overflow="visible" strokeLinecap="round" strokeLinejoin="round">
      <rect x="-800" y="-400" width="2000" height="700" fill="#f3e6d3" />
      {/* a window with a morning sun */}
      <rect x="250" y="40" width="110" height="110" rx="6" fill="#fbe0c8" stroke="#1d2733" strokeWidth="5" />
      <circle cx="305" cy="110" r="22" fill="#f2a65a" />
      <path d="M305 40 V150 M250 95 H360" stroke="#1d2733" strokeWidth="5" />
      {/* the desk */}
      <rect x="-800" y="214" width="2000" height="600" fill="#b5653f" />
      <path d="M-800 214 H1200" stroke="#1d2733" strokeWidth="5" />
      {/* the open notebook */}
      <path d="M70 226 L80 160 Q 130 150 196 168 L196 236 Q 134 220 70 226 Z" fill="#ffffff" stroke="#1d2733" strokeWidth="5" />
      <path d="M322 226 L312 160 Q 262 150 196 168 L196 236 Q 258 220 322 226 Z" fill="#ffffff" stroke="#1d2733" strokeWidth="5" />
      <path d="M94 180 Q 140 172 180 184 M92 196 Q 138 188 180 200 M90 212 Q 120 206 150 212" stroke="#9aa6b2" strokeWidth="3" />
      <path d="M212 184 Q 252 172 296 180 M212 200 Q 250 190 292 196" stroke="#9aa6b2" strokeWidth="3" />
      {/* the pencil, mid-sentence */}
      <g>
        <path d="M232 214 L286 150" stroke="#f6c86b" strokeWidth="12" />
        <path d="M286 150 L294 141" stroke="#e8702a" strokeWidth="12" />
        <path d="M232 214 L226 222" stroke="#1d2733" strokeWidth="6" />
      </g>
      {/* a cup of tea */}
      <path d="M40 176 H82 L78 214 H44 Z" fill="#5e9c89" stroke="#1d2733" strokeWidth="5" />
      <path d="M82 184 Q 96 186 92 198 Q 88 206 80 204" stroke="#1d2733" strokeWidth="5" />
      <path d="M54 164 Q 48 152 56 142 M66 164 Q 60 150 68 138" stroke="#ffffff" strokeWidth="4" />
    </svg>
  );
}
