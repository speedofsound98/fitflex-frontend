// src/components/running/RunUi.jsx — small pieces shared by the /running pages, so the section keeps
// one look (docs/DESIGN.md §14): the Road Runner colours, a quiet panel, a stat tile, a back link
// and the class strings for fields and secondary buttons.
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { KIND } from '../../utils/kinds';

// The "run" kind of mover: band #f2a65a, ink #2a1a10 (8.4:1), title shadow #fff1dd. Fixed colours,
// so a band or a sticker in them reads the same in dark mode.
export const RUN = KIND.run;

// A quiet container. Things you click or that stand on their own use `.pop-card` instead.
export function Panel({ as: Tag = 'div', className = '', children, ...rest }) {
  return <Tag className={`bg-surface rounded-2xl border-2 border-ink-100 p-5 sm:p-6 min-w-0 ${className}`} {...rest}>{children}</Tag>;
}

// A number with its label. With `to` the tile opens that page (the run behind a record).
export function Stat({ Icon, label, value, sub, to }) {
  const body = (
    <>
      <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-600">
        {Icon && <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
        {label}
      </div>
      <div className="mt-2 font-sans font-bold text-2xl text-ink-900 tabular-nums"><span dir="ltr">{value}</span></div>
      {sub && <div className="text-xs text-ink-500 mt-0.5">{sub}</div>}
    </>
  );
  return to
    ? <Link to={to} className="pop-card block bg-surface rounded-2xl p-5 min-w-0">{body}</Link>
    : <div className="bg-surface rounded-2xl border-2 border-ink-100 p-5 min-w-0">{body}</div>;
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-700 hover:text-ink-900 hover:underline">
      <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {children}
    </Link>
  );
}

// Secondary action: an outlined pill.
export const outlineBtn = 'inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink-900 bg-surface px-4 py-2 text-sm font-bold text-ink-900 transition-colors hover:bg-ink-50 disabled:opacity-50';

// Inputs as on the studios page.
export const fieldClass = 'w-full bg-surface rounded-full px-4 py-2.5 text-sm text-ink-900 border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors';
export const labelClass = 'block text-sm font-semibold text-ink-700 mb-1.5';
