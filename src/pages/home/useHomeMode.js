// useHomeMode.js — which home page to show: the 3D world (desktop) or the scrolling page (phones,
// tablets, and anyone who prefers it). Decided once per visit, so resizing doesn't swap pages.
//
// The world needs: a wide screen with a mouse or trackpad, no reduced-motion request, no data
// saver, and working WebGL2. A choice made with the page's own switch is remembered and wins,
// except that the world is never forced onto a device that can't draw it.
import { useCallback, useState } from 'react';

const KEY = 'fitflex.home';

export function canRunWorld(win = typeof window === 'undefined' ? null : window) {
  if (!win?.matchMedia) return false;
  const mm = (q) => win.matchMedia(q).matches;
  if (!mm('(min-width: 1024px)') || !mm('(hover: hover) and (pointer: fine)')) return false;
  if (mm('(prefers-reduced-motion: reduce)')) return false;
  if (win.navigator?.connection?.saveData) return false;
  try {
    return !!win.document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

function stored() {
  try { const v = localStorage.getItem(KEY); return v === 'world' || v === 'simple' ? v : null; } catch { return null; }
}

export function pickMode(capable, choice) {
  if (!capable) return 'simple';
  return choice || 'world';
}

export default function useHomeMode() {
  const [capable] = useState(() => canRunWorld());
  const [mode, setModeState] = useState(() => pickMode(capable, stored()));
  const setMode = useCallback((m) => {
    try { localStorage.setItem(KEY, m); } catch { /* private mode */ }
    setModeState(pickMode(capable, m));
    window.scrollTo?.(0, 0);
  }, [capable]);
  return { mode, setMode, capable };
}
