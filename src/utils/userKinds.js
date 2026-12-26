// userKinds.js — the member's own "What kind of mover are you?" answer, remembered in the browser
// after login or signup (localStorage `userKinds`, a JSON list of ids from kinds.js). The server
// copy is the truth (users.kinds); this one only lets pages like the studio list open on it.
// Cleared with the rest of the session (authFetch clearSession, the header's log out).
import { KIND } from './kinds';

export const USER_KINDS_KEY = 'userKinds';

// Only known kind ids, no duplicates, whatever is stored.
export function cleanKinds(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((k, i) => typeof k === 'string' && Object.hasOwn(KIND, k) && list.indexOf(k) === i).slice(0, 5);
}

export function readUserKinds() {
  try {
    return cleanKinds(JSON.parse(localStorage.getItem(USER_KINDS_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function saveUserKinds(list) {
  const kinds = cleanKinds(list);
  if (kinds.length) localStorage.setItem(USER_KINDS_KEY, JSON.stringify(kinds));
  else localStorage.removeItem(USER_KINDS_KEY);
}

// The kind the studio list opens on: the member's first pick, or none.
export function firstUserKind() {
  return readUserKinds()[0] || null;
}
