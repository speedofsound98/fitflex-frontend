// WorkTools.jsx — the calm pieces of the studio and admin tools (/studio, /studio/settings,
// /studio/blog, /admin, /admin/blog), in the site's look (docs/DESIGN.md §14): quiet containers,
// a tab row, flash notices, number tiles, readable tables and the secondary/destructive buttons.
// Only these pages use it; the main actions use Button from ui.jsx.
import React, { useId } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

// Secondary action: an outlined pill. Destructive: the same in red (still confirmed by the caller).
export const outlineBtn = 'inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink-900 bg-surface px-4 py-2 text-sm font-bold text-ink-900 transition-colors hover:bg-paper disabled:opacity-50 disabled:cursor-not-allowed';
export const outlineBtnSm = 'inline-flex items-center justify-center gap-1 rounded-full border-2 border-ink-900 bg-surface px-3 py-1.5 text-xs font-bold text-ink-900 transition-colors hover:bg-paper disabled:opacity-50 disabled:cursor-not-allowed';
export const dangerBtnSm = 'inline-flex items-center justify-center gap-1 rounded-full border-2 border-red-700 bg-surface px-3 py-1.5 text-xs font-bold text-red-700 transition-colors hover:bg-red-50 dark:border-red-400 dark:text-red-300 dark:hover:bg-transparent';
// Plain bold text actions in a row (class lists).
export const textBtn = 'inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 px-1 text-sm font-bold text-ink-800 hover:underline';
export const dangerTextBtn = 'inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 px-1 text-sm font-bold text-red-700 dark:text-red-300 hover:underline';
export const linkCls = 'font-bold text-brand-700 dark:text-brand-400 hover:underline';
// Field labels and hints.
export const labelCls = 'text-sm font-semibold text-ink-700';
export const hintCls = 'text-xs text-ink-500';

// A quiet container with a section heading, an optional hint, sticker and action.
export function Section({ title, hint, tag, action, className = '', children }) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={`rounded-2xl border-2 border-ink-100 bg-surface p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {title && <h2 id={id} className="text-lg font-bold text-ink-900">{title}</h2>}
              {tag}
            </div>
            {hint && <p className="mt-1 text-sm text-ink-500">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// The row of views on a tool page. Buttons with aria-pressed, like the studios list's chips.
export function TabBar({ tabs, active, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="mb-8 flex flex-wrap gap-2">
      {tabs.map(({ key, label: text, Icon }) => {
        const on = active === key;
        return (
          <button key={key} type="button" aria-pressed={on} onClick={() => onChange(key)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors
              ${on ? 'border-ink-900 bg-ink-900 text-cream' : 'border-ink-200 bg-surface text-ink-700 hover:border-ink-900'}`}>
            {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />} {text}
          </button>
        );
      })}
    </div>
  );
}

// A flash message: words and an icon, never colour alone. `role` is up to the page.
export function Notice({ type = 'success', role, children }) {
  const ok = type === 'success';
  const Icon = ok ? CheckCircle2 : AlertCircle;
  return (
    <div role={role}
      className={`mb-4 flex items-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-semibold
        ${ok ? 'border-emerald-700 bg-emerald-50 text-emerald-800' : 'border-red-700 bg-red-50 text-red-800'}`}>
      <Icon className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" /> {children}
    </div>
  );
}

// A number with its label. Inter, tabular figures; no poster type, no gradient.
export function Stat({ label, value, Icon }) {
  return (
    <div className="rounded-2xl border-2 border-ink-100 bg-surface p-4 sm:p-5">
      <p className="flex items-center gap-1.5 text-sm text-ink-600">
        {Icon && <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />} {label}
      </p>
      <p className="mt-1 text-3xl font-bold text-ink-900 tabular-nums">{value}</p>
    </div>
  );
}

// Table cells: clear headers, tabular numbers.
export const thCls = 'px-4 py-3 text-start text-xs font-bold text-ink-600 whitespace-nowrap';
export const tdCls = 'px-4 py-3 text-ink-700 tabular-nums';
export const tableWrap = 'overflow-x-auto rounded-2xl border-2 border-ink-100 bg-surface';
