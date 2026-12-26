// HomeScroll.jsx — the home page for phones, tablets and anyone who prefers it. "What kind of
// mover are you?": one full-screen scene per kind of mover, each its own little illustrated
// world. Scenes stack, each sliding up over the last. A route down the side marks every scene as
// a stop and fills as you go. Light on purpose: CSS, one scroll listener, no libraries. All the
// real content (headings, links, the race board) is plain HTML.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RunArt, YogaArt, ShiatsuArt, PilatesArt, LiftArt, PackArt, RaceArt, CreditsArt, StudioArt } from './Illustrations';
import { formatLap } from './world/race';

const api = import.meta.env.VITE_API_URL;

// Each kind of mover: its colours (all checked for contrast against bg), its world, where it leads.
// bg: background, fg: text, shadow: the title's offset shadow, btn/btnText: the button.
const SCENES = [
  { id: 'run', bg: '#f2a65a', fg: '#2a1a10', shadow: '#fff1dd', btn: '#2a1a10', btnText: '#fff', Art: RunArt, to: (r) => (r === 'user' ? '/running' : '/signup') },
  { id: 'yoga', bg: '#cfe0d4', fg: '#1f3a2e', shadow: '#ffffff', btn: '#1f3a2e', btnText: '#fff', Art: YogaArt, to: () => '/studios?q=yoga' },
  { id: 'shiatsu', bg: '#efe1c6', fg: '#3b2a1e', shadow: '#ffffff', btn: '#8e3c13', btnText: '#fff', Art: ShiatsuArt, to: () => '/studios?q=shiatsu' },
  { id: 'pilates', bg: '#f3d3d0', fg: '#4a1f2a', shadow: '#ffffff', btn: '#4a1f2a', btnText: '#fff', Art: PilatesArt, to: () => '/studios?q=pilates' },
  { id: 'lift', bg: '#1b1f2a', fg: '#ffffff', shadow: '#b24c17', btn: '#e8702a', btnText: '#15202b', Art: LiftArt, to: () => '/studios?q=strength' },
  { id: 'pack', bg: '#2f5d50', fg: '#ffffff', shadow: '#1b3a32', btn: '#f6c86b', btnText: '#1b2a26', Art: PackArt, to: () => '/groups' },
  { id: 'race', bg: '#101826', fg: '#ffffff', shadow: '#b24c17', btn: '#ffffff', btnText: '#101826', Art: RaceArt },
  { id: 'credits', bg: '#fbf3e4', fg: '#1d2733', shadow: '#f6d4b6', btn: '#b24c17', btnText: '#fff', Art: CreditsArt, to: () => '/pricing' },
  { id: 'studio', bg: '#6b4b63', fg: '#ffffff', shadow: '#3f2b3a', btn: '#ffffff', btnText: '#4b3445', Art: StudioArt, to: () => '/signup?role=studio' },
];
const INTRO = { bg: '#f4ecdf', fg: '#1d2733' };

// A full-screen scene. Sticky, so the next one slides over it. Its little animations run only
// while it (or a neighbour) is on screen: covered scenes stay still.
function Scene({ id, bg, fg, index, shown, live, children }) {
  return (
    <section id={id} data-in={shown} data-live={live} className="landing-scene landing-stack" style={{ background: bg, color: fg, zIndex: index + 1 }}>
      {children}
    </section>
  );
}

function Button({ to, bg, fg, children, delay = 3 }) {
  return (
    <Link to={to} className="reveal landing-btn" style={{ '--d': delay, background: bg, color: fg }}>
      {children} <span aria-hidden="true" className="rtl:rotate-180">→</span>
    </Link>
  );
}

// The circular "scroll to find out" stamp on the intro. (Hebrew on a circular path renders
// unreliably, so in Hebrew the ring carries the Latin brand name.)
function Stamp({ text }) {
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-36 sm:w-36" aria-hidden="true">
      <defs><path id="stamp-ring" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" /></defs>
      <circle cx="60" cy="60" r="58" fill="#e8702a" />
      <text className="landing-stamp-ring" fontSize="11.5" fontWeight="700" letterSpacing="2.2" fill="#2a1a10">
        <textPath href="#stamp-ring">{`${text} · ${text} · `}</textPath>
      </text>
      <path d="M60 44 V76 M48 64 L60 76 L72 64" stroke="#2a1a10" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export default function HomeScroll({ canWorld = false, onWorld }) {
  const { t, i18n } = useTranslation();
  const role = localStorage.getItem('userRole');
  const loggedIn = !!localStorage.getItem('userName');
  const dashboard = role === 'studio' ? '/studio' : '/dashboard';
  const s = (k, o) => t(`landing.scroll.${k}`, o);
  const [board, setBoard] = useState(null);
  const [active, setActive] = useState(0); // the scene in the middle of the screen: 0 = intro, i + 1 = SCENES[i]
  const [under, setUnder] = useState(0);   // the scene under the header
  const [shown, setShown] = useState(1);   // scenes revealed so far (intro included)
  const root = useRef(null);
  const tops = useRef([]);

  useEffect(() => {
    let live = true;
    fetch(`${api}/race/board?course=track`).then(r => (r.ok ? r.json() : null)).then(d => { if (live && d) setBoard(d.board || []); }).catch(() => {});
    return () => { live = false; };
  }, []);

  // Where each scene starts. They're sticky, so add up heights instead of asking each its place.
  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    let y = el.getBoundingClientRect().top + window.scrollY;
    tops.current = [...el.querySelectorAll(':scope > section')].map(sec => { const top = y; y += sec.offsetHeight; return top; });
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY, h = window.innerHeight;
      let a = 0, u = 0, n = 1;
      tops.current.forEach((top, i) => { if (y >= top - h * 0.5) a = i; if (y >= top - 40) u = i; if (y + h * 0.65 >= top) n = i + 1; });
      setActive(a);
      setUnder(u);
      setShown(m => Math.max(m, n));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onResize = () => { measure(); onScroll(); };
    measure(); update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); cancelAnimationFrame(frame); };
  }, [measure]);

  const goTo = (i) => {
    measure();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: tops.current[i] ?? 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  const ink = (i) => (i === 0 ? INTRO.fg : SCENES[i - 1].fg);
  const nextLang = i18n.language?.startsWith('he') ? 'en' : 'he';
  const stops = [{ id: 'intro', name: 'FitFlex' }, ...SCENES.map(sc => ({ id: sc.id, name: s(`scenes.${sc.id}.title`) }))];

  return (
    <div className="landing">
      <a href="#run" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">{s('scrollHint')}</a>

      {/* a header that stays out of the way */}
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 px-4 sm:px-8 py-3 transition-colors duration-300" style={{ color: ink(under) }}>
        <Link to="/" className="landing-script text-3xl leading-none">FitFlex</Link>
        <nav className="flex items-center gap-1 sm:gap-2 text-sm font-semibold">
          <Link to="/studios" className="hidden sm:inline px-3 py-2 hover:underline">{s('nav.studios')}</Link>
          <Link to="/pricing" className="hidden sm:inline px-3 py-2 hover:underline">{s('nav.credits')}</Link>
          <Link to="/groups" className="hidden md:inline px-3 py-2 hover:underline">{s('nav.groups')}</Link>
          <button type="button" onClick={() => i18n.changeLanguage(nextLang)} lang={nextLang} aria-label={s('nav.languageName')} className="px-3 py-2 hover:underline">{s('nav.language')}</button>
          <Link to={loggedIn ? dashboard : '/login'} className="rounded-full border-2 border-current px-4 py-1.5 hover:bg-current/10">{loggedIn ? s('nav.dashboard') : s('nav.login')}</Link>
        </nav>
      </header>

      {/* the route: one stop per scene, filled up to where you are */}
      <nav aria-label={s('scenesNav')} className="landing-route fixed end-2 sm:end-5 top-1/2 -translate-y-1/2 z-50 transition-colors duration-300" style={{ color: ink(active) }}>
        <ol className="relative flex flex-col gap-3.5">
          <span aria-hidden="true" className="absolute start-1/2 top-1 bottom-1 w-0.5 -translate-x-1/2 rtl:translate-x-1/2 bg-current opacity-30" />
          <span aria-hidden="true" className="absolute start-1/2 top-1 w-0.5 -translate-x-1/2 rtl:translate-x-1/2 bg-current transition-[height] duration-500" style={{ height: `calc(${(active / (stops.length - 1)) * 100}% - 0.5rem)` }} />
          {stops.map((st, i) => (
            <li key={st.id} className="relative">
              <button type="button" onClick={() => goTo(i)} aria-label={s('goTo', { name: st.name })} aria-current={i === active ? 'step' : undefined}
                className="group grid h-4 w-4 place-items-center">
                <span className={`block rounded-full bg-current transition-all ${i === active ? 'h-3.5 w-3.5' : i < active ? 'h-2 w-2' : 'h-2 w-2 opacity-50 group-hover:opacity-100'}`} />
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <main ref={root}>
        <Scene id="intro" bg={INTRO.bg} fg={INTRO.fg} index={0} shown live={active === 0}>
          <div className="landing-inner justify-center">
            <p className="reveal landing-script text-[22vw] sm:text-[9rem] leading-none text-brand-700" style={{ '--d': 0 }}>FitFlex</p>
            <h1 className="reveal landing-title landing-intro-title mt-4 max-w-4xl" style={{ '--d': 1, '--shadow': '#f6c89a' }}>{s('tagline')}</h1>
            <p className="reveal mt-5 max-w-xl text-lg sm:text-xl leading-relaxed" style={{ '--d': 2 }}>{s('introLine')}</p>
            <div className="flex flex-wrap gap-3">
              <Button to="/studios" bg="#b24c17" fg="#fff">{s('findClass')}</Button>
              <Button to={loggedIn ? dashboard : '/signup'} bg="#1d2733" fg="#fff" delay={4}>{loggedIn ? s('dashboard') : s('join')}</Button>
            </div>
            <button type="button" onClick={() => goTo(1)} className="reveal absolute bottom-6 end-10 sm:bottom-10 sm:end-24 rounded-full" style={{ '--d': 5 }} aria-label={s('scrollHint')}>
              <Stamp text={i18n.language?.startsWith('he') ? 'FITFLEX' : s('scrollHint').toUpperCase()} />
            </button>
          </div>
        </Scene>

        {SCENES.map((sc, i) => {
          const k = `scenes.${sc.id}`;
          const { Art } = sc;
          return (
            <Scene key={sc.id} id={sc.id} bg={sc.bg} fg={sc.fg} index={i + 1} shown={shown > i + 1} live={Math.abs(active - (i + 1)) <= 1}>
              <div className="landing-inner landing-row">
                <div className="relative z-10 md:w-1/2 shrink-0">
                  <p className="reveal landing-kicker" style={{ '--d': 0 }}>{sc.id === 'studio' ? s(`${k}.kicker`) : s('youre')}</p>
                  <h2 className="reveal landing-title" style={{ '--d': 1, '--shadow': sc.shadow }}>{s(`${k}.title`)}</h2>
                  <p className="reveal mt-4 max-w-md text-base sm:text-lg leading-relaxed" style={{ '--d': 2 }}>{s(`${k}.body`)}</p>
                  {sc.id === 'race' ? (
                    <div className="reveal mt-4 max-w-sm" style={{ '--d': 3 }}>
                      {board === null ? null : board.length ? (
                        <ol className="divide-y divide-white/15 border-y border-white/15">
                          {board.slice(0, 3).map(r => (
                            <li key={`${r.rank}${r.name}`} className="flex items-baseline justify-between gap-4 py-2">
                              <span className="flex gap-4"><span className="w-5 text-white/75 tabular-nums">{r.rank}</span><bdi className="font-semibold">{r.name}</bdi></span>
                              <span className="landing-poster text-xl tabular-nums" dir="ltr">{formatLap(r.time_ms)}</span>
                            </li>
                          ))}
                        </ol>
                      ) : <p className="text-white/80">{s(`${k}.empty`)}</p>}
                      {canWorld && (
                        <button type="button" onClick={onWorld} className="landing-btn" style={{ background: sc.btn, color: sc.btnText }}>{s(`${k}.open`)}</button>
                      )}
                    </div>
                  ) : (
                    <Button to={sc.to(role)} bg={sc.btn} fg={sc.btnText}>{s(`${k}.cta`)}</Button>
                  )}
                </div>
                <div className={`reveal landing-art ${['run', 'pack', 'race'].includes(sc.id) ? 'rtl:-scale-x-100' : ''}`} style={{ '--d': 2 }}>
                  <Art className="h-full w-full" />
                </div>
              </div>
            </Scene>
          );
        })}

        <footer className="relative px-6 sm:px-10 py-10 bg-[#f4ecdf] text-ink-700" style={{ zIndex: SCENES.length + 2 }}>
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-sm">
            <span className="landing-script text-3xl text-brand-700">FitFlex</span>
            <nav className="flex flex-wrap gap-x-6 gap-y-2">
              <Link to="/studios" className="hover:text-ink-900">{t('footer.studios')}</Link>
              <Link to="/pricing" className="hover:text-ink-900">{t('nav.pricing')}</Link>
              <Link to="/blog" className="hover:text-ink-900">{t('nav.blog')}</Link>
              <Link to="/groups" className="hover:text-ink-900">{t('nav.communities')}</Link>
            </nav>
            <span className="text-ink-600">{t('footer.rights', { year: new Date().getFullYear() })}</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
