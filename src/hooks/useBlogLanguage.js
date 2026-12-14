// Blog addresses and the app language, following the same rules as StudioProfile:
//   - /he/... switches the app to Hebrew on arrival (a link from Hebrew search results).
//   - A visitor whose app is in Hebrew who opens the English address moves to the Hebrew one.
//   - Switching language in the navbar moves to the other language's address.
// A post has one language, so for posts "the other language's address" is its translation;
// a post without one stays put (its article keeps its own lang/dir).
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { normLang } from '../utils/studioPage';
import { blogListPath, postPath } from '../utils/blogPage';

// pathFor(lang) is the list's address in a language (the blog, or one studio's blog).
export function useBlogListLanguage(urlLang, pathFor = blogListPath) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const uiLang = normLang(i18n.language);
  const prevUi = useRef(null);
  useEffect(() => {
    const prev = prevUi.current;
    prevUi.current = uiLang;
    if (prev === null) {
      if (urlLang === 'he' && uiLang !== 'he') i18n.changeLanguage('he');
      else if (urlLang === 'en' && uiLang === 'he') navigate(pathFor('he'), { replace: true });
      return;
    }
    if (prev !== uiLang && uiLang !== urlLang) navigate(pathFor(uiLang), { replace: true });
  }, [uiLang, urlLang, i18n, navigate, pathFor]);
}

// `post` is null until loaded. `slug`/`urlLang` come from the address.
// Both post routes render the same component, so it stays mounted when the address
// changes: the arrival rules run once per loaded post (never against a stale one), and
// the switch rule only when the app language changes.
export function useBlogPostLanguage(post, slug, urlLang) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const uiLang = normLang(i18n.language);
  const seenPost = useRef(null);
  const prevUi = useRef(uiLang);

  useEffect(() => {
    if (!post) return;
    const postLang = normLang(post.lang);
    const tr = post.translation && normLang(post.translation.lang) !== postLang ? post.translation : null;
    const trLang = tr ? normLang(tr.lang) : null;
    const uiChanged = prevUi.current !== uiLang;
    prevUi.current = uiLang;

    if (seenPost.current !== post) {
      // Arrival: a newly loaded post.
      seenPost.current = post;
      // 1. The address must be the post's own: right language prefix, canonical slug.
      if (post.slug !== slug || postLang !== urlLang) {
        navigate(postPath(post) + window.location.search, { replace: true });
      }
      // 2. A Hebrew post switches the app to Hebrew; an app in Hebrew prefers the Hebrew version.
      if (postLang === 'he' && uiLang !== 'he') i18n.changeLanguage('he');
      else if (postLang === 'en' && uiLang === 'he' && trLang === 'he') navigate(postPath(tr), { replace: true });
      return;
    }
    // 3. Navbar switch while reading: go to the translation in that language, if there is one.
    if (uiChanged && uiLang !== postLang && trLang === uiLang) navigate(postPath(tr), { replace: true });
  }, [post, slug, urlLang, uiLang, i18n, navigate]);
}
