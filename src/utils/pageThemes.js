// Page themes a studio can choose for its public page (Studio Settings → Page theme).
// null / 'classic' = FitFlex's own look. Kept in step with the backend's PAGE_THEMES.
//
// A theme is a class on the page wrapper that re-points the colour and font variables
// (src/index.css), so every component on the page follows it without its own styles.

export const PAGE_THEMES = {
  calm: {
    className: 'theme-calm',
    label: { en: 'Calm: plum & sage, serif headings', he: 'רגוע: שזיף ומרווה, כותרות עם סריפים' },
    // Bellefair has Hebrew and Latin; loaded only on pages that use the theme.
    fontsHref: 'https://fonts.googleapis.com/css2?family=Bellefair&display=swap',
  },
};

export function pageTheme(studio) {
  const key = studio?.page_theme;
  return key && Object.prototype.hasOwnProperty.call(PAGE_THEMES, key) ? { key, ...PAGE_THEMES[key] } : null;
}

// Adds the theme's font stylesheet once; returns a cleanup that removes it.
export function loadThemeFonts(theme) {
  if (!theme?.fontsHref || typeof document === 'undefined') return () => {};
  const id = `theme-fonts-${theme.key}`;
  if (document.getElementById(id)) return () => {};
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = theme.fontsHref;
  document.head.appendChild(link);
  return () => link.remove();
}
