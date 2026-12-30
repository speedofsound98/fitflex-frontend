// src/components/AuthShell.jsx
// Shared layout for the auth pages (Login, Signup, Forgot/Reset password): a script line, the
// poster title (PageHeader), the form on a quiet panel, and on wide screens a small scene from the
// home page's kit beside it (decorative). Also the notice blocks and the site-wide `inputClass`.
import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import Navbar from './NavBar';
import { PageHeader, SiteFooter } from './ui';

export default function AuthShell({ kicker, title, subtitle, children, footer, Art }) {
  return (
    <>
    <div className="min-h-screen bg-cream">
      <Navbar />
      <main className="pt-28 pb-16 px-4">
        <div className="mx-auto w-full max-w-md lg:max-w-5xl lg:grid lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:gap-16 lg:items-start">
          <div>
            <PageHeader kicker={kicker} title={title} sub={subtitle} />
            <div className="bg-surface rounded-2xl border-2 border-ink-100 p-6 sm:p-8">
              {children}
            </div>
            {footer && <div className="text-sm text-ink-600 mt-6">{footer}</div>}
          </div>
          {Art && (
            <div aria-hidden="true" data-testid="auth-art"
              className="hidden lg:block lg:mt-28 aspect-[4/3] overflow-hidden rounded-2xl border-2 border-ink-900 bg-surface">
              <Art className="h-full w-full" />
            </div>
          )}
        </div>
      </main>
    </div>
    <SiteFooter />
    </>
  );
}

// A notice above a form: errors, the expired-login note, a success. Light, fixed colours with an
// outline and an icon, so it reads the same in dark mode and never by colour alone.
const NOTICE = {
  error: { cls: 'bg-rose-50 text-rose-800 border-rose-700', Icon: AlertCircle, role: 'alert' },
  info: { cls: 'bg-amber-50 text-amber-900 border-amber-700', Icon: AlertCircle, role: 'status' },
  success: { cls: 'bg-emerald-50 text-emerald-800 border-emerald-700', Icon: CheckCircle2, role: 'status' },
};
export function AuthNotice({ tone = 'error', children }) {
  const { cls, Icon, role } = NOTICE[tone] || NOTICE.error;
  return (
    <div role={role} className={`flex items-start gap-2 rounded-2xl border-2 px-4 py-3 mb-5 text-sm font-medium ${cls}`}>
      <Icon className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" /> <span>{children}</span>
    </div>
  );
}

// Shared input styling, used by forms across the site (inputs, selects and textareas): the
// studio list's search box. Pills for one-line fields, rounded-2xl for textareas.
export const inputClass =
  'w-full bg-surface border-2 border-ink-200 rounded-full [&:is(textarea)]:rounded-2xl px-4 py-3 text-sm text-ink-800 placeholder:text-ink-500 focus:outline-none focus:border-ink-900 transition-colors';
