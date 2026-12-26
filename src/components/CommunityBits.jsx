// src/components/CommunityBits.jsx — small pieces the communities pages share (groups list, group
// page, event page, group feed). The accent is the home page's "Pack Animal" scene (SCENES `pack`
// in src/pages/home/HomeScroll.jsx): a green band with white poster type and a yellow button.
// Band colours are fixed (not theme tokens), like the kind bands, so they read the same in dark mode.
import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { PACK } from '../utils/community';

// The top of a group or event page: the pack band with the page's one poster title.
export function PackBand({ title, before, children, actions }) {
  return (
    <section className="pop-card rounded-2xl overflow-hidden mb-8 px-6 sm:px-8 py-7" style={{ background: PACK.bg, color: PACK.fg }}>
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="min-w-0 flex-1">
          {before}
          <h1 dir="auto" className="page-title" style={{ color: PACK.fg, '--title-shadow': PACK.shadow }}>{title}</h1>
          {children}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </section>
  );
}

// A short message after an action (joined, saved, failed). Word and icon, not colour alone.
export function Notice({ type = 'success', children }) {
  const ok = type === 'success';
  const Icon = ok ? CheckCircle2 : AlertCircle;
  return (
    <div role={ok ? 'status' : 'alert'}
      className="mb-6 flex items-center gap-2 rounded-2xl border-2 border-ink-900 bg-surface px-4 py-3 text-sm font-semibold text-ink-900">
      <Icon className={`h-4 w-4 shrink-0 ${ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`} aria-hidden="true" />
      {children}
    </div>
  );
}

// A person's initial in a small sticker (no photos, no gradients).
export function Initial({ name, size = 'md' }) {
  const sz = size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm';
  return (
    <span aria-hidden="true" className={`${sz} inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] font-bold`}
      style={{ background: '#d9e8df', color: '#15202b', borderColor: '#15202b' }}>
      {name?.trim()?.[0]?.toUpperCase() || '?'}
    </span>
  );
}
