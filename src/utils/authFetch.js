// Wrapper around fetch that automatically adds Authorization header
// Falls back to cookie-based auth via credentials: 'include'
// SECURITY TODO: the token in localStorage is XSS-readable. It exists because
// cross-site cookies (vercel.app -> onrender.com) get blocked. Fix options are in
// ../FITFLEX_STATUS.md -> "Security Follow-ups" (Vercel proxy or custom domain).
//
// A stale login: the site remembers the member's name and role in localStorage, but the server
// login lasts 7 days. When the server says the login itself is gone (its 401s carry
// code session_expired / not_authenticated; other 401s, like a wrong current password, don't),
// clear the remembered session and send the member to log in, coming back here afterwards.

const SESSION_KEYS = ['userName', 'userRole', 'userId', 'authToken', 'userKinds'];
const LOGIN_GONE = new Set(['session_expired', 'not_authenticated']);

export function clearSession() {
  SESSION_KEYS.forEach((k) => localStorage.removeItem(k));
}

// Only same-site paths, never "//evil.example" or "/\evil.example".
export function safeNext(next) {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) && !next.startsWith('/login') ? next : null;
}

let redirecting = false;
function loginGone() {
  if (redirecting) return;
  redirecting = true;
  clearSession();
  // clear the httpOnly cookie too, in case it's the stale one
  fetch(`${import.meta.env.VITE_API_URL}/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
  const { pathname, search } = window.location;
  const next = safeNext(pathname + search);
  window.location.assign(`/login?expired=1${next ? `&next=${encodeURIComponent(next)}` : ''}`);
}

export default async function authFetch(url, options = {}) {
  const token = localStorage.getItem('authToken');
  const headers = { ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers, credentials: 'include' });
  if (res?.status === 401 && localStorage.getItem('userName') && typeof res.clone === 'function') {
    try {
      const body = await res.clone().json();
      if (LOGIN_GONE.has(body?.code)) loginGone();
    } catch { /* not JSON: leave it to the caller */ }
  }
  return res;
}
