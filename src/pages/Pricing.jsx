import authFetch from '../utils/authFetch';
// src/pages/Pricing.jsx — credit packs and the Stripe checkout. In the home page's "Planner" colours
// (the credits scene in src/pages/home/HomeScroll.jsx): cream band, ink text, peach title shadow.
import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, CheckCircle2, AlertCircle } from 'lucide-react';
import Navbar from '../components/NavBar';
import { PageHeader, Tag, Button, SiteFooter } from '../components/ui';
import { CreditsArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';
import { listPage } from '../utils/listPages';

const api = import.meta.env.VITE_API_URL;

// Buying credits isn't open yet: the page says it's under construction and doesn't load packs.
// The full page below is kept for when it opens: set VITE_PRICING_OPEN=true (Vercel env) to show it.
const PRICING_OPEN = import.meta.env.VITE_PRICING_OPEN === 'true';

export default function Pricing({ open = PRICING_OPEN }) {
  usePageTitle(listPage('pricing').name);
  return open ? <CreditPacks /> : <ComingSoon />;
}

function ComingSoon() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full">
        <section className="bg-[#fbf3e4] dark:bg-surface border-b-2 border-ink-900 pt-28 pb-10 px-4" style={{ '--title-shadow': '#f6d4b6' }}>
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-end gap-6">
            <div className="flex-1 [&>header]:mb-0">
              <Tag tone="orange">{t('pricing.soonTag')}</Tag>
              <div className="mt-3"><PageHeader title={t('pricing.soonTitle')} sub={t('pricing.soonBody')} /></div>
            </div>
            <div className="hidden sm:block h-40 w-64 shrink-0 overflow-hidden rounded-2xl border-2 border-ink-900 bg-[#fbf3e4]" aria-hidden="true">
              <CreditsArt className="h-full w-full" />
            </div>
          </div>
        </section>
        <div className="px-4 py-12 max-w-5xl mx-auto">
          <Button to="/studios">{t('pricing.soonCta')}</Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function CreditPacks() {
  const { t } = useTranslation();
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');
  const [searchParams] = useSearchParams();

  const userId = localStorage.getItem('userId');
  const userRole = localStorage.getItem('userRole');
  const isUser = userRole === 'user' && userId;

  useEffect(() => {
    authFetch(`${api}/credit-packs`)
      .then(r => r.json())
      .then(d => setPacks(d.packs || []));

    const payment = searchParams.get('payment');
    if (payment === 'success') {
      setMsgType('success');
      setMsg(t('pricing.paySuccess'));
    } else if (payment === 'cancelled') {
      setMsgType('error');
      setMsg(t('pricing.payCancelled'));
    }
  }, []);

  async function buyPack(packId) {
    if (!isUser) return;
    setLoading(true);
    setMsg('');
    try {
      const res = await authFetch(`${api}/payments/create-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pack_id: packId, user_id: Number(userId) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('pricing.paymentFailed'));
      window.location.href = data.url; // redirect to Stripe Checkout
    } catch (e) {
      setMsgType('error');
      setMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  function formatPrice(cents) {
    return `$${(cents / 100).toFixed(2)}`;
  }

  // How credits work, in plain words: only facts that are true today (see the locale files).
  const INFO = [
    { title: t('pricing.info1Title'), desc: t('pricing.info1Desc') },
    { title: t('pricing.cancelTitle'), desc: t('pricing.cancelDesc') },
    { title: t('pricing.oneBalanceTitle'), desc: t('pricing.oneBalanceDesc') },
    { title: t('pricing.info2Title'), desc: t('pricing.info2Desc') },
    { title: t('pricing.info3Title'), desc: t('pricing.info3Desc') },
  ];

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full">

        {/* Header band in the credits scene's cream */}
        <section className="bg-[#fbf3e4] dark:bg-surface border-b-2 border-ink-900 pt-28 pb-10 px-4" style={{ '--title-shadow': '#f6d4b6' }}>
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-end gap-6">
            <div className="flex-1 [&>header]:mb-0">
              <PageHeader title={t('pricing.title')} sub={t('pricing.subtitle')} />
            </div>
            <div className="hidden sm:block h-40 w-64 shrink-0 overflow-hidden rounded-2xl border-2 border-ink-900 bg-[#fbf3e4]" aria-hidden="true">
              <CreditsArt className="h-full w-full" />
            </div>
          </div>
        </section>

        <div className="px-4 py-12 max-w-5xl mx-auto">
          {msg && (
            <div role="status" className="mb-8 flex items-start gap-3 rounded-2xl border-2 border-ink-900 bg-surface p-4 text-sm font-semibold text-ink-900">
              {msgType === 'success'
                ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                : <AlertCircle className="h-5 w-5 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />}
              <span>{msg}</span>
            </div>
          )}

          {/* Packs */}
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14 items-stretch">
            {packs.map(pack => {
              const popular = pack.popular;
              const priceId = `pack-${pack.id}-price`;
              return (
                <li
                  key={pack.id}
                  className={`pop-card relative rounded-2xl p-7 flex flex-col text-center text-ink-900 ${popular ? 'bg-[#fbf3e4] dark:bg-surface' : 'bg-surface'}`}
                >
                  {popular && (
                    <Tag tone="orange" className="absolute -top-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 whitespace-nowrap">{t('pricing.mostPopular')}</Tag>
                  )}
                  <h2 className="mt-2">
                    <span className="block text-6xl font-extrabold tabular-nums leading-none">{pack.credits}</span>{' '}
                    <span className="block mt-1 text-base font-semibold text-ink-600">{t('pricing.credits')}</span>
                  </h2>
                  <p id={priceId} className="mt-5 text-3xl font-bold tabular-nums">{formatPrice(pack.price_cents)}</p>
                  <p className="mt-1 text-sm text-ink-600">
                    {t('pricing.perCredit', { price: formatPrice(Math.round(pack.price_cents / pack.credits * 10) / 10) })}
                  </p>
                  <p className="mt-4 mb-6 inline-flex items-center justify-center gap-1.5 text-sm text-ink-600">
                    <Check className="w-4 h-4" strokeWidth={2.4} aria-hidden="true" /> {t('pricing.validYear')}
                  </p>

                  {isUser ? (
                    <Button
                      tone={popular ? 'primary' : 'dark'}
                      arrow={false}
                      onClick={() => buyPack(pack.id)}
                      disabled={loading}
                      aria-describedby={priceId}
                      className="mt-auto w-full"
                    >
                      {loading ? t('pricing.redirecting') : t('pricing.buyNow')}
                    </Button>
                  ) : (
                    <Button to="/login" tone={popular ? 'primary' : 'dark'} className="mt-auto w-full">
                      {t('pricing.loginToBuy')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>

          {/* How credits work */}
          <section id="how-credits-work" aria-labelledby="how-credits-work-title" className="bg-surface rounded-2xl border-2 border-ink-100 p-6 sm:p-8">
            <h2 id="how-credits-work-title" className="text-2xl font-bold text-ink-900 mb-5">{t('pricing.howCreditsWork')}</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-5">
              {INFO.map(({ title, desc }) => (
                <div key={title}>
                  <dt className="font-bold text-ink-900">{title}</dt>
                  <dd className="mt-1 leading-relaxed text-ink-700">{desc}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
