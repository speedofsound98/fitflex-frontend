// A studio's own tab icon: its initials on its page's theme colour, as an SVG data URI.
// Plain JS (no React, no browser globals) so the Vercel functions can use it too.

// The darker end of each header gradient on the studio page (StudioProfile COVER_GRADIENTS).
export const ICON_COLORS = {
  blue: '#1f2937', purple: '#7e22ce', green: '#047857', orange: '#d55f1f',
  rose: '#e11d48', teal: '#0f766e', slate: '#111827',
};

// "Laurence Berman" → "LB", "Naomie's Studio" → "NS", "סטודיו שקט" → "סש". Letters only,
// so nothing a studio types can reach the SVG markup.
export function studioInitials(name) {
  const words = String(name || '').split(/\s+/)
    .map((w) => w.replace(/[^A-Za-zÀ-ɏ֐-׿]/g, ''))
    .filter(Boolean);
  const initials = words.slice(0, 2).map((w) => w[0]).join('');
  return (initials || 'F').toUpperCase();
}

export function studioIconSvg(studio) {
  const bg = ICON_COLORS[studio?.cover_color] || ICON_COLORS.blue;
  const text = studioInitials(studio?.name);
  const size = text.length > 1 ? 26 : 34;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    `<rect width="64" height="64" rx="16" fill="${bg}"/>` +
    `<text x="32" y="${text.length > 1 ? 41 : 44}" text-anchor="middle" font-family="Inter, Helvetica, Arial, sans-serif" ` +
    `font-weight="700" font-size="${size}" fill="#ffffff">${text}</text></svg>`;
}

export function studioIconDataUri(studio) {
  return `data:image/svg+xml,${encodeURIComponent(studioIconSvg(studio))}`;
}
