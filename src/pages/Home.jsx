// src/pages/Home.jsx — the home page. Capable desktops get a small 3D world to walk around
// (home/world/HomeWorld, loaded separately so phones never download it); everyone else gets the
// scrolling page (home/HomeScroll). Both say the same things and lead to the same places.
import React, { Component, Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import usePageTitle from '../hooks/usePageTitle';
import useHomeMode from './home/useHomeMode';
import HomeScroll from './home/HomeScroll';

const HomeWorld = lazy(() => import('./home/world/HomeWorld'));

// If the world fails to load or draw, fall back to the scroll page instead of a blank screen.
class WorldBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.error('home world failed, showing the scroll page:', e?.message); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function Loading() {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 grid place-items-center bg-[#cfe0e6]" role="status">
      <p className="font-display text-lg font-semibold text-ink-700">{t('landing.world.loading')}</p>
    </div>
  );
}

export default function Home() {
  usePageTitle(null); // the default full title
  const { mode, setMode, capable } = useHomeMode();
  const scroll = <HomeScroll canWorld={capable} onWorld={() => setMode('world')} />;
  if (mode !== 'world') return scroll;
  return (
    <WorldBoundary fallback={scroll}>
      <Suspense fallback={<Loading />}>
        <HomeWorld onSimple={() => setMode('simple')} />
      </Suspense>
    </WorldBoundary>
  );
}
