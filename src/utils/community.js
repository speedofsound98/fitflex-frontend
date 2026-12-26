// src/utils/community.js — colours and class strings shared by the communities pages
// (see src/components/CommunityBits.jsx). The pack colours are SCENES `pack` in HomeScroll.jsx.

// white on #2f5d50 is 7.4:1; #1b2a26 on #f6c86b is 9.5:1
export const PACK = { bg: '#2f5d50', fg: '#ffffff', shadow: '#1b3a32', btn: '#f6c86b', btnText: '#1b2a26' };

// The pack's yellow on a Button: ink outline so the pill still shows on cream.
export const packButton = { background: PACK.btn, color: PACK.btnText, border: '2px solid #15202b' };

// Locale for dates and times shown on these pages.
export const dateLocale = (lng) => ((lng || '').startsWith('he') ? 'he-IL' : 'en-US');

// An outlined pill for secondary actions on the green band.
export const bandPill = 'inline-flex items-center gap-1.5 rounded-full border-2 border-white px-4 py-2 text-sm font-bold text-white hover:bg-white/10 transition-colors';

// The quiet container for lists, forms and posts.
export const quiet = 'bg-surface rounded-2xl border-2 border-ink-100';

// Inputs as in the studios list.
export const fieldClass = 'w-full bg-surface rounded-full px-4 py-2.5 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors';
export const areaClass = 'w-full bg-surface rounded-2xl px-4 py-3 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 resize-none transition-colors';
