// HomeScroll.jsx — the home page for phones, tablets and anyone who prefers it: full-height
// scenes, one per way of moving, each in its own colours, with a route line that draws itself
// down the page as you scroll. Light on purpose: CSS transitions and one scroll listener, no
// libraries. All the real content (headings, links, the race board) is plain HTML.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Navbar from '../../components/NavBar';
import { RunnerArt, StretchArt, LiftArt, TogetherArt } from './Illustrations';
import { formatLap } from './world/race';

const api = import.meta.env.VITE_API_URL;

// A scene: full height, its own colours, reveals itself when it scrolls into view.
function Scene({ id, bg, fg, first = false, children }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(first);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} data-in={inView} className="landing-scene min-h-[100svh] flex items-center" style={{ background: bg, color: fg }}>
      <div className="w-full max-w-5xl mx-auto px-6 pe-14 sm:px-10 py-24">{children}</div>
    </section>
  );
}

const Title = ({ children }) => <h2 className="reveal font-display text-5xl sm:text-7xl font-bold tracking-tight leading-[1.02]">{children}</h2>;
const Body = ({ children, delay = 1 }) => <p className="reveal mt-5 max-w-prose text-lg sm:text-xl leading-relaxed opacity-90" style={{ '--d': delay }}>{children}</p>;
function Cta({ to, children, solid, color, text = '#fff', delay = 2 }) {
  return (
    <Link to={to} className="reveal mt-8 inline-flex items-center gap-2 rounded-lg px-5 py-3 font-semibold transition-colors"
      style={{ '--d': delay, background: solid ? color : 'transparent', color: solid ? text : color, border: `2px solid ${color}` }}>
      {children} <span aria-hidden="true" className="rtl:rotate-180">→</span>
    </Link>
  );
}

function Split({ art, children, flip = false }) {
  return (
    <div className="grid gap-10 md:grid-cols-2 md:items-center">
      <div className={flip ? 'md:order-2' : ''}>{children}</div>
      <div className={`reveal ${flip ? 'md:order-1' : ''}`} style={{ '--d': 1 }}>{art}</div>
    </div>
  );
}

// The thread through the page: a route that draws itself as you scroll, with you at its tip.
function RouteLine() {
  const path = useRef(null), dot = useRef(null), wrap = useRef(null);
  useEffect(() => {
    const p = path.current;
    if (!p) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const total = p.getTotalLength?.() || 1;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const k = reduce ? 1 : Math.max(0, Math.min(1, max > 0 ? window.scrollY / max : 1));
      p.style.strokeDashoffset = String(1 - k);
      const pt = p.getPointAtLength?.(k * total);
      if (pt && dot.current && wrap.current) {
        const { width, height } = wrap.current.getBoundingClientRect();
        dot.current.style.transform = `translate(${(pt.x / 40) * width - 7}px, ${(pt.y / 1000) * height - 7}px)`;
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(draw); };
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, []);
  return (
    <div ref={wrap} className="pointer-events-none fixed top-20 bottom-0 end-2 sm:end-5 w-8 z-30 mix-blend-difference" aria-hidden="true">
      <svg viewBox="0 0 40 1000" preserveAspectRatio="none" className="h-full w-full">
        <path ref={path} pathLength="1" d="M20 0 C 36 90, 4 160, 20 250 S 36 420, 18 500 S 2 680, 22 760 S 34 920, 20 1000"
          stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke"
          style={{ strokeDasharray: 1, strokeDashoffset: 1 }} />
      </svg>
      {/* positioned from the physical left: the transform is computed in SVG (left-to-right) coordinates */}
      <span ref={dot} className="absolute h-3.5 w-3.5 rounded-full bg-white ring-2 ring-white/40" style={{ left: 0, top: 0 }} />
    </div>
  );
}

export default function HomeScroll({ canWorld = false, onWorld }) {
  const { t } = useTranslation();
  const role = localStorage.getItem('userRole');
  const loggedIn = !!localStorage.getItem('userName');
  const dashboard = role === 'studio' ? '/studio' : '/dashboard';
  const [board, setBoard] = useState(null);

  useEffect(() => {
    let live = true;
    fetch(`${api}/race/board?course=track`).then(r => (r.ok ? r.json() : null)).then(d => { if (live && d) setBoard(d.board || []); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const s = (k) => t(`landing.scroll.${k}`);

  return (
    <div className="landing">
      <Navbar />
      <RouteLine />

      <Scene id="intro" bg="#f7f4ee" fg="#15202b" first>
        <h1 className="reveal font-display text-6xl sm:text-8xl font-bold tracking-tight leading-[0.98] max-w-4xl">{s('introTitle')}</h1>
        <Body>{s('introBody')}</Body>
        <div className="flex flex-wrap gap-3">
          <Cta to="/studios" solid color="#b24c17">{s('findClass')}</Cta>
          <Cta to={loggedIn ? dashboard : '/signup'} color="#15202b">{loggedIn ? s('dashboard') : s('join')}</Cta>
        </div>
        <p className="reveal mt-16 text-sm font-medium text-ink-500" style={{ '--d': 3 }}>{s('scroll')} ↓</p>
      </Scene>

      <Scene id="run" bg="#b24c17" fg="#ffffff">
        <Split art={<RunnerArt className="w-full max-w-sm mx-auto rtl:-scale-x-100" />}>
          <Title>{s('run.title')}</Title>
          <Body>{s('run.body')}</Body>
          <Cta to={role === 'user' ? '/running' : '/signup'} solid color="#ffffff" text="#8e3c13">{s('run.cta')}</Cta>
        </Split>
      </Scene>

      <Scene id="stretch" bg="#e3ebe8" fg="#15202b">
        <Split flip art={<StretchArt className="w-full max-w-sm mx-auto" />}>
          <Title>{s('stretch.title')}</Title>
          <Body>{s('stretch.body')}</Body>
          <Cta to="/studios?q=yoga" solid color="#2c3e50">{s('stretch.cta')}</Cta>
        </Split>
      </Scene>

      <Scene id="lift" bg="#15202b" fg="#ffffff">
        <Split art={<LiftArt className="w-full max-w-sm mx-auto" />}>
          <Title>{s('lift.title')}</Title>
          <Body>{s('lift.body')}</Body>
          <Cta to="/studios?q=strength" solid color="#e8702a" text="#15202b">{s('lift.cta')}</Cta>
        </Split>
      </Scene>

      <Scene id="together" bg="#f6e3d3" fg="#15202b">
        <Split flip art={<TogetherArt className="w-full max-w-sm mx-auto rtl:-scale-x-100" />}>
          <Title>{s('together.title')}</Title>
          <Body>{s('together.body')}</Body>
          <Cta to="/groups" solid color="#b24c17">{s('together.cta')}</Cta>
        </Split>
      </Scene>

      <Scene id="credits" bg="#f7f4ee" fg="#15202b">
        <Title>{s('credits.title')}</Title>
        <ol className="mt-8 space-y-4 max-w-2xl">
          {t('landing.scroll.credits.items', { returnObjects: true }).map((item, i) => (
            <li key={i} className="reveal flex gap-4 text-lg sm:text-xl" style={{ '--d': i + 1 }}>
              <span className="font-display font-bold text-brand-700 tabular-nums">{i + 1}</span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
        <Cta to="/pricing" color="#b24c17" delay={4}>{s('credits.cta')}</Cta>
      </Scene>

      <Scene id="race" bg="#2c3e50" fg="#ffffff">
        <Title>{s('race.title')}</Title>
        <Body>{s('race.body')}</Body>
        <div className="reveal mt-8 max-w-md" style={{ '--d': 2 }}>
          {board === null ? null : board.length ? (
            <ol className="divide-y divide-white/15 border-y border-white/15">
              {board.slice(0, 3).map(r => (
                <li key={`${r.rank}${r.name}`} className="flex items-baseline justify-between gap-4 py-3">
                  <span className="flex gap-4"><span className="w-5 text-white/75 tabular-nums">{r.rank}</span><bdi className="font-semibold">{r.name}</bdi></span>
                  <span className="font-display font-bold tabular-nums" dir="ltr">{formatLap(r.time_ms)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-white/80">{s('race.empty')}</p>}
        </div>
        {canWorld && (
          <button type="button" onClick={onWorld} className="reveal mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 font-semibold text-ink-900 hover:bg-ink-50" style={{ '--d': 3 }}>
            {s('race.open')}
          </button>
        )}
      </Scene>

      <Scene id="studio" bg="#eee3ea" fg="#2a2328">
        <Title>{s('studio.title')}</Title>
        <Body>{s('studio.body')}</Body>
        <Cta to="/signup?role=studio" solid color="#6b4b63">{s('studio.cta')}</Cta>
      </Scene>

      <footer className="px-6 sm:px-10 py-10 border-t border-ink-100 bg-cream">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-sm text-ink-600">
          <span className="font-display font-bold text-ink-900">FitFlex</span>
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/studios" className="hover:text-ink-900">{t('footer.studios')}</Link>
            <Link to="/pricing" className="hover:text-ink-900">{t('nav.pricing')}</Link>
            <Link to="/blog" className="hover:text-ink-900">{t('nav.blog')}</Link>
            <Link to="/groups" className="hover:text-ink-900">{t('nav.communities')}</Link>
          </nav>
          <span className="text-ink-500">{t('footer.rights', { year: new Date().getFullYear() })}</span>
        </div>
      </footer>
    </div>
  );
}
