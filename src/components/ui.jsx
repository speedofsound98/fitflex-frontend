// ui.jsx — the shared pieces of the site's look (docs/DESIGN.md §14): the chunky pill button,
// the poster page title, the illustrated empty state and the footer. Pages use these instead of
// hand-writing class strings, so the look stays one look.
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const TONES = {
  primary: 'bg-brand-700 text-white',
  dark: 'bg-ink-900 text-cream',
  light: 'bg-surface text-ink-900 border-2 border-ink-900',
};

// A main action. With `to` it's a link, otherwise a button. Arrow only on links that go somewhere.
export function Button({ to, tone = 'primary', size = 'md', arrow = !!to, className = '', children, ...rest }) {
  const cls = `btn-pop ${size === 'sm' ? 'btn-pop-sm' : ''} ${TONES[tone] || TONES.primary} ${className}`;
  const inner = <>{children}{arrow && <span aria-hidden="true" className="rtl:rotate-180">→</span>}</>;
  if (to) return <Link to={to} className={cls} {...rest}>{inner}</Link>;
  return <button type="button" className={cls} {...rest}>{inner}</button>;
}

// A small label (verified, appointments, a status): a sticker with an ink outline on a flat
// colour. Colours are fixed (not theme tokens), so it reads the same in dark mode.
const TAG_TONES = {
  cream: '#f6efe2', orange: '#fbe0c8', sage: '#d9e8df', blush: '#f6dcd9', sky: '#dbe7f3', ink: '#15202b',
};
export function Tag({ tone = 'cream', icon: Icon, className = '', children }) {
  const bg = TAG_TONES[tone] || TAG_TONES.cream;
  const fg = tone === 'ink' ? '#ffffff' : '#15202b';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-bold ${className}`}
      style={{ background: bg, color: fg, borderColor: '#15202b' }}>
      {Icon && <Icon className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />}
      {children}
    </span>
  );
}

// The top of a page: an optional script line, the poster title, one line under it.
export function PageHeader({ kicker, title, sub, children }) {
  return (
    <header className="mb-8">
      {kicker && <p className="landing-script text-2xl sm:text-3xl leading-none text-brand-700 dark:text-brand-400 mb-1">{kicker}</p>}
      <h1 className="page-title">{title}</h1>
      {sub && <p className="mt-3 max-w-xl text-lg text-ink-600">{sub}</p>}
      {children}
    </header>
  );
}

// Nothing to show: a small scene from the home page's kit, a line, and a way forward.
export function EmptyState({ Art, title, body, action }) {
  return (
    <div className="mx-auto max-w-md text-center py-8">
      {Art && <div className="mx-auto h-40 w-64 overflow-hidden rounded-2xl" aria-hidden="true"><Art className="h-full w-full" /></div>}
      <h2 className="mt-6 text-xl font-bold text-ink-900">{title}</h2>
      {body && <p className="mt-2 text-ink-600">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SiteFooter({ className = 'bg-cream', style }) {
  const { t } = useTranslation();
  return (
    <footer className={`relative px-6 sm:px-10 py-10 border-t border-ink-100 text-ink-700 ${className}`} style={style}>
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-sm">
        <span className="landing-script text-3xl leading-none text-brand-700 dark:text-brand-400">FitFlex</span>
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label={t('footer.nav', 'Footer')}>
          <Link to="/studios" className="hover:text-ink-900 hover:underline">{t('footer.studios')}</Link>
          <Link to="/pricing" className="hover:text-ink-900 hover:underline">{t('nav.pricing')}</Link>
          <Link to="/blog" className="hover:text-ink-900 hover:underline">{t('nav.blog')}</Link>
          <Link to="/groups" className="hover:text-ink-900 hover:underline">{t('nav.communities')}</Link>
        </nav>
        <span className="text-ink-600">{t('footer.rights', { year: new Date().getFullYear() })}</span>
      </div>
    </footer>
  );
}
