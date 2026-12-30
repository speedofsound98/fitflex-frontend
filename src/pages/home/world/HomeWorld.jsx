// HomeWorld.jsx — the desktop home page: a small world you walk around (see World.jsx), with an
// HTML layer on top for everything you read or click: the intro, what's within reach, the lap
// clock, the result and posting it, fact and board panels, and a plain menu with every link (so
// nothing on the site is reachable only by walking). Loaded only on capable desktops (../useHomeMode).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import authFetch from '../../../utils/authFetch';
import World from './World';
import { SIGNS, FACTS, ZONES, SPAWN, linkFor } from './layout';
import { START, GATES, COURSE, createRace, startCountdown, elapsed, formatLap } from './race';

const api = import.meta.env.VITE_API_URL;
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'shift', ShiftRight: 'shift',
};
const INTRO_KEY = 'fitflex.worldIntroSeen';
const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const pressable = (el) => el && /^(BUTTON|A)$/.test(el.tagName);

function RaceClock({ raceRef, race, go }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (race.state !== 'running' && race.state !== 'countdown') return undefined;
    let id;
    const loop = () => { tick(n => n + 1); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [race.state]);
  const r = raceRef.current, now = performance.now();
  if (r.state === 'countdown') {
    const left = Math.ceil((r.goAt - now) / 1000);
    return <span className="tabular-nums">{left > 0 ? left : ''}</span>;
  }
  if (r.state === 'running' && now - r.goAt < 700) return <span>{go}</span>;
  return <span className="tabular-nums" dir="ltr">{formatLap(elapsed(r, now))}</span>;
}

export default function HomeWorld({ onSimple }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const rtl = i18n.dir() === 'rtl';
  const role = localStorage.getItem('userRole');
  const loggedIn = !!localStorage.getItem('userName');

  const body = useRef({ x: SPAWN.x, z: SPAWN.z, heading: SPAWN.heading, vx: 0, vz: 0, speed: 0 });
  const keys = useRef({});
  const target = useRef(null);
  const raceRef = useRef(createRace());
  const token = useRef(null);
  const [race, setRace] = useState(raceRef.current);
  const [near, setNear] = useState(null);
  const [panel, setPanel] = useState(null);          // { kind: 'fact', id } | { kind: 'board' }
  const [menu, setMenu] = useState(false);
  const [intro, setIntro] = useState(() => { try { return !sessionStorage.getItem(INTRO_KEY); } catch { return true; } });
  const [fontsReady, setFontsReady] = useState(false);
  const [rows, setRows] = useState([]);
  const [boardError, setBoardError] = useState(false);
  const [post, setPost] = useState({ state: 'idle' }); // idle | posting | done {rank,best} | error {msg}

  useEffect(() => {
    let live = true;
    (document.fonts?.ready || Promise.resolve()).then(() => { if (live) setFontsReady(true); });
    return () => { live = false; document.body.style.cursor = ''; };
  }, []);

  const loadBoard = useCallback(async () => {
    try {
      const res = await fetch(`${api}/race/board?course=${COURSE}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRows((data.board || []).map(r => ({ rank: r.rank, name: r.name, time: formatLap(r.time_ms) })));
      setBoardError(false);
    } catch { setBoardError(true); }
  }, []);
  useEffect(() => { loadBoard(); }, [loadBoard]);

  // Everything written on the world, in the current language.
  const variant = role === 'user' || role === 'studio' ? role : 'guest';
  const labels = useMemo(() => {
    const signs = {};
    for (const s of SIGNS) signs[s.id] = s.id === 'account' ? t(`landing.world.signs.account.${variant}`, { returnObjects: true }) : t(`landing.world.signs.${s.id}`, { returnObjects: true });
    const zones = Object.fromEntries(ZONES.map(z => [z.id, t(`landing.world.zones.${z.id}`, { returnObjects: true })]));
    const facts = Object.fromEntries(FACTS.map(f => [f.id, t(`landing.world.facts.${f.id}`, { returnObjects: true })]));
    const board = { title: t('landing.world.board.title'), sub: t('landing.world.board.sub'), empty: boardError ? t('landing.world.board.offline') : t('landing.world.board.empty') };
    return { signs, zones, facts, board };
  }, [t, variant, boardError]);

  const linkOf = useCallback((item) => {
    if (item.kind === 'sign') return linkFor(SIGNS.find(s => s.id === item.id).to, role);
    if (item.kind === 'zone') return `/studios?q=${encodeURIComponent(ZONES.find(z => z.id === item.id).q)}`;
    return null;
  }, [role]);

  const beginRace = useCallback(() => {
    const r = raceRef.current;
    if (r.state === 'countdown' || r.state === 'running') return;
    Object.assign(body.current, { x: START.x, z: START.z, heading: START.heading, vx: 0, vz: 0, speed: 0 });
    target.current = null;
    raceRef.current = startCountdown(r, performance.now());
    setRace(raceRef.current);
    setPanel(null);
    setPost({ state: 'idle' });
    token.current = null;
    if (role === 'user') {
      authFetch(`${api}/race/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course: COURSE }) })
        .then(res => (res.ok ? res.json() : null)).then(d => { token.current = d?.token || null; }).catch(() => {});
    }
  }, [role]);

  const stopRace = useCallback(() => { raceRef.current = createRace(); setRace(raceRef.current); }, []);

  const act = useCallback((item) => {
    if (!item) return;
    if (item.kind === 'race') return beginRace();
    if (item.kind === 'fact' || item.kind === 'board') return setPanel(item);
    const to = linkOf(item);
    if (to) navigate(to);
  }, [beginRace, linkOf, navigate]);

  const nearRef = useRef(null);
  nearRef.current = near;
  useEffect(() => {
    const down = (e) => {
      if (typing(e.target)) return;
      const k = KEYMAP[e.code];
      if (k) {
        keys.current[k] = true;
        if (k !== 'shift') { e.preventDefault(); setIntro(false); }
        return;
      }
      if ((e.code === 'Enter' || e.code === 'KeyE') && !pressable(e.target)) { e.preventDefault(); act(nearRef.current); }
      if (e.code === 'Escape') {
        if (menu) setMenu(false);
        else if (panel) setPanel(null);
        else if (raceRef.current.state === 'running' || raceRef.current.state === 'countdown') stopRace();
      }
    };
    const up = (e) => { const k = KEYMAP[e.code]; if (k) keys.current[k] = false; };
    const blur = () => { keys.current = {}; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [act, menu, panel, stopRace]);

  const dismissIntro = () => { setIntro(false); try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* private mode */ } };

  const submit = async () => {
    const r = raceRef.current;
    if (!token.current || r.state !== 'finished') return;
    setPost({ state: 'posting' });
    try {
      const res = await authFetch(`${api}/race/finish`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.current, time_ms: r.time, splits: r.splits }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '');
      token.current = null;
      setPost({ state: 'done', rank: data.rank, best: formatLap(data.best_ms) });
      loadBoard();
    } catch (e) {
      setPost({ state: 'error', msg: e.message });
    }
  };

  const nearLabel = (n) => {
    if (!n) return '';
    if (n.kind === 'race') return t('landing.world.raceHere');
    if (n.kind === 'board') return t('landing.world.seeBoard');
    if (n.kind === 'fact') return t('landing.world.readFact', { name: labels.facts[n.id].title });
    const name = n.kind === 'sign' ? labels.signs[n.id].title : labels.zones[n.id].title;
    return t('landing.world.open', { name });
  };

  const racing = race.state === 'countdown' || race.state === 'running';
  const card = 'rounded-xl border border-ink-100 bg-surface/95 text-ink-900 shadow-card backdrop-blur-sm';
  const btn = 'rounded-lg px-4 py-2 text-sm font-semibold transition-colors';

  return (
    <div className="fixed inset-0 bg-[#cfe0e6] select-none" dir={rtl ? 'rtl' : 'ltr'}>
      <a href="#simple" onClick={(e) => { e.preventDefault(); onSimple(); }} className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:start-3 focus:z-50 bg-surface px-3 py-2 rounded-lg">
        {t('landing.world.skip')}
      </a>
      <Canvas shadows flat dpr={[1, 2]} camera={{ fov: 40, position: [SPAWN.x, 21, SPAWN.z + 21], near: 0.5, far: 400 }} aria-hidden="true">
        <World body={body} keys={keys} target={target} raceRef={raceRef} race={race}
          onRaceChange={setRace} onNear={setNear} labels={labels} rows={rows} rtl={rtl} ready={fontsReady}
          onSelect={act} />
      </Canvas>

      {/* top bar */}
      <header className="absolute top-0 inset-x-0 flex items-center justify-between gap-3 px-5 py-4 pointer-events-none">
        <span className="pointer-events-auto font-display text-xl font-bold text-ink-900">FitFlex</span>
        <div className="pointer-events-auto flex items-center gap-2">
          <button type="button" onClick={() => i18n.changeLanguage(rtl ? 'en' : 'he')} className={`${btn} bg-surface/90 text-ink-800 hover:bg-surface`}>{t('landing.world.language')}</button>
          <button type="button" onClick={onSimple} className={`${btn} bg-surface/90 text-ink-800 hover:bg-surface`}>{t('landing.world.simple')}</button>
          <button type="button" onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-controls="world-menu" className={`${btn} bg-ink-900 text-white hover:bg-ink-800`}>
            {menu ? t('landing.world.closeMenu') : t('landing.world.menu')}
          </button>
        </div>
      </header>

      {/* the plain menu: every place the signs lead to */}
      <nav id="world-menu" aria-label={t('landing.world.menu')} className={menu ? `absolute top-16 end-5 w-72 p-2 ${card}` : 'sr-only'}>
        <ul>
          {SIGNS.map(s => (
            <li key={s.id}>
              <Link to={linkFor(s.to, role)} className="block rounded-lg px-3 py-2 hover:bg-ink-50">
                <span className="font-semibold">{labels.signs[s.id].title}</span>
                <span className="block text-sm text-ink-500">{labels.signs[s.id].sub}</span>
              </Link>
            </li>
          ))}
          {!loggedIn && <li><Link to="/login" className="block rounded-lg px-3 py-2 font-semibold hover:bg-ink-50">{t('nav.login')}</Link></li>}
        </ul>
      </nav>

      {/* race: countdown / clock and checkpoints */}
      {racing && (
        <div className="absolute top-20 inset-x-0 flex flex-col items-center pointer-events-none" aria-live="polite">
          <div className="font-display font-bold text-6xl text-ink-900 drop-shadow-sm">
            <RaceClock raceRef={raceRef} race={race} go={t('landing.world.go')} />
          </div>
          {race.state === 'running' && (
            <p className="mt-1 text-sm font-medium text-ink-700">
              {t('landing.world.checkpoint', { n: Math.min(race.next + 1, GATES.length), total: GATES.length })} · {t('landing.world.stop')}
            </p>
          )}
        </div>
      )}

      {/* lap result */}
      {race.state === 'finished' && (
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <section className={`pointer-events-auto w-80 p-5 ${card}`} aria-live="polite">
            <h2 className="text-sm font-semibold text-ink-500">{t('landing.world.finished')}</h2>
            <p className="mt-1 font-display text-5xl font-bold tabular-nums" dir="ltr">{formatLap(race.time)}</p>
            <div className="mt-4 space-y-2 text-sm">
              {role === 'user' && token.current && post.state === 'idle' && (
                <button type="button" onClick={submit} className={`${btn} w-full bg-brand-700 text-white hover:bg-brand-800`}>{t('landing.world.post')}</button>
              )}
              {role === 'user' && !token.current && post.state === 'idle' && <p className="text-ink-600">{t('landing.world.board.offline')}</p>}
              {post.state === 'posting' && <p className="text-ink-600">{t('landing.world.posting')}</p>}
              {post.state === 'done' && <p className="text-ink-700">{t('landing.world.posted', { rank: post.rank, best: post.best })}</p>}
              {post.state === 'error' && <p className="text-red-700">{t('landing.world.postFailed', { reason: post.msg })}</p>}
              {!loggedIn && <Link to="/login" className="block text-brand-700 font-semibold hover:underline">{t('landing.world.loginToPost')}</Link>}
              {role === 'studio' && <p className="text-ink-600">{t('landing.world.studioCantPost')}</p>}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={beginRace} className={`${btn} flex-1 bg-ink-900 text-white hover:bg-ink-800`}>{t('landing.world.again')}</button>
              <button type="button" onClick={stopRace} className={`${btn} border border-ink-200 hover:bg-ink-50`}>{t('landing.world.close')}</button>
            </div>
          </section>
        </div>
      )}

      {/* fact / board panel */}
      {panel && (
        <section className={`absolute bottom-24 end-5 w-80 p-5 ${card}`} aria-live="polite">
          {panel.kind === 'fact' ? (
            <>
              <h2 className="font-display text-lg font-bold">{labels.facts[panel.id].title}</h2>
              <p className="mt-1 text-ink-700">{labels.facts[panel.id].body}</p>
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-bold">{labels.board.title}</h2>
              <p className="text-sm text-ink-500">{labels.board.sub}</p>
              {rows.length ? (
                <table className="mt-3 w-full text-sm">
                  <thead><tr className="text-ink-500 text-start"><th className="text-start font-medium">{t('landing.world.board.rank')}</th><th className="text-start font-medium">{t('landing.world.board.name')}</th><th className="text-end font-medium">{t('landing.world.board.time')}</th></tr></thead>
                  <tbody>{rows.map(r => <tr key={`${r.rank}${r.name}`} className="border-t border-ink-100"><td className="py-1">{r.rank}</td><td><bdi>{r.name}</bdi></td><td className="text-end tabular-nums" dir="ltr">{r.time}</td></tr>)}</tbody>
                </table>
              ) : <p className="mt-3 text-ink-600">{labels.board.empty}</p>}
            </>
          )}
          <button type="button" onClick={() => setPanel(null)} className={`${btn} mt-4 border border-ink-200 hover:bg-ink-50`}>{t('landing.world.close')}</button>
        </section>
      )}

      {/* what's within reach */}
      {near && !racing && race.state !== 'finished' && !intro && (
        <div className="absolute bottom-8 inset-x-0 flex justify-center pointer-events-none">
          <button type="button" onClick={() => act(near)} className={`pointer-events-auto flex items-center gap-3 px-4 py-3 ${card} hover:bg-surface`}>
            <kbd className="rounded-md border border-ink-200 bg-ink-50 px-2 py-0.5 text-xs font-semibold" dir="ltr">{t('landing.world.press')}</kbd>
            <span className="font-semibold">{nearLabel(near)}</span>
          </button>
        </div>
      )}

      <p className="absolute bottom-3 start-5 text-xs text-ink-700/80 pointer-events-none">{t('landing.world.controls')}</p>
      <Link to={rtl ? '/he/privacy' : '/privacy'} className="absolute bottom-1.5 end-5 py-1.5 text-xs font-semibold text-ink-800 hover:underline">{t('footer.privacy')}</Link>

      {intro && (
        <div className="absolute inset-0 grid place-items-center bg-ink-900/10">
          <section className={`w-[26rem] p-6 ${card}`} role="dialog" aria-labelledby="world-intro-title">
            <h1 id="world-intro-title" className="font-display text-2xl font-bold">{t('landing.world.introTitle')}</h1>
            <p className="mt-2 text-ink-700">{t('landing.world.introBody')}</p>
            <p className="mt-3 text-sm text-ink-500">{t('landing.world.controls')}</p>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={dismissIntro} autoFocus className={`${btn} bg-brand-700 text-white hover:bg-brand-800`}>{t('landing.world.introGo')}</button>
              <button type="button" onClick={onSimple} className={`${btn} border border-ink-200 hover:bg-ink-50`}>{t('landing.world.simple')}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
