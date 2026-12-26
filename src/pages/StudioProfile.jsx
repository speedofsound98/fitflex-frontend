import authFetch from '../utils/authFetch';
// src/pages/StudioProfile.jsx  — public view
import React, { useEffect, useRef, useState } from 'react';
import { studioIconDataUri } from '../utils/studioIcon';
import { setTabIcon } from '../utils/tabIcon';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MapPin, CheckCircle2, Lock, MessageCircle, Mail, CalendarDays, Clock,
  Tag as TagIcon, Users, Phone, Globe, AtSign, X,
} from 'lucide-react';
import Navbar from '../components/NavBar';
import { studioPath, localized, pageTitle, hoursText, normLang } from '../utils/studioPage';
import AppointmentMatrix from '../components/AppointmentMatrix';
import StudioDetails from '../components/StudioDetails';
import { serviceDetail } from '../utils/studioProfile';
import StudioBlogPosts from '../components/StudioBlogPosts';
import { pageTheme, loadThemeFonts } from '../utils/pageThemes';
import { HeartFigure, LotusDivider } from '../components/Ornaments';
import { Button, Tag, EmptyState, SiteFooter } from '../components/ui';
import { StudioArt } from './home/Illustrations';
import { KINDS, kindsOf, NO_KIND } from '../utils/kinds';

// Studios are in Israel: session times show in the studio's time, whoever is looking
// (Google renders pages in US time, which put a 9:00 session at 23:00 the day before).
const STUDIO_TZ = 'Asia/Jerusalem';

// The cover colours a studio can pick in settings, as flat colours (no gradients, DESIGN §2).
// 'blue' is the database default, so it counts as "not chosen": those studios get the colour of
// their first kind of mover (src/utils/kinds.js), as on the studios list.
const COVER_COLOURS = {
  purple: { bg: '#e4d9ef', fg: '#2e1f40' },
  green:  { bg: '#cfe0d4', fg: '#1f3a2e' },
  orange: { bg: '#f2a65a', fg: '#2a1a10' },
  rose:   { bg: '#f3d3d0', fg: '#4a1f2a' },
  teal:   { bg: '#cde6e4', fg: '#123634' },
  slate:  { bg: '#1b1f2a', fg: '#ffffff' },
};
function coverLook(studio) {
  return COVER_COLOURS[studio?.cover_color] || kindsOf(studio)[0] || NO_KIND;
}

// Service stickers take their kind's tone; the calm theme keeps them all cream.
const KIND_TAG_TONE = { run: 'orange', yoga: 'sage', shiatsu: 'cream', pilates: 'blush', lift: 'sky' };
function serviceTone(service) {
  const kind = KINDS.find(k => k.services.includes(service));
  return (kind && KIND_TAG_TONE[kind.id]) || 'cream';
}

// Quieter containers, and the calm theme's soft version of .pop-card: same outline and offset
// shadow, in the theme's plum instead of ink.
const QUIET_CARD = 'bg-surface rounded-2xl border-2 border-ink-100';
const CALM_CARD = 'bg-surface rounded-2xl border-2 border-brand-200 shadow-[4px_4px_0_var(--color-brand-100)] rtl:shadow-[-4px_4px_0_var(--color-brand-100)]';
// In dark mode the calm theme makes brand-700 a light plum, so white text needs brand-500 there.
const CALM_DARK_BTN = 'dark:in-[.theme-calm]:bg-brand-500';

function formatHour(h) {
  if (h === 0) return '12:00 AM';
  if (h < 12) return `${h}:00 AM`;
  if (h === 12) return '12:00 PM';
  return `${h - 12}:00 PM`;
}

// The page's language follows its address: /studios/:key is English, /he/studios/:key Hebrew.
//  - /he/... switches the app to Hebrew on arrival (a link from Hebrew search results).
//  - A visitor whose app is in Hebrew who opens /studios/x is moved to /he/studios/x.
//  - Switching language in the navbar while here moves to the other language's address.
function useStudioPageLanguage(key, urlLang) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const uiLang = normLang(i18n.language);
  const prevUi = useRef(null);
  useEffect(() => {
    const prev = prevUi.current;
    prevUi.current = uiLang;
    if (prev === null) {
      // First render here.
      if (urlLang === 'he' && uiLang !== 'he') i18n.changeLanguage('he');
      else if (urlLang === 'en' && uiLang === 'he') navigate(studioPath({ slug: key }, 'he'), { replace: true });
      return;
    }
    if (prev !== uiLang && uiLang !== urlLang) navigate(studioPath({ slug: key }, uiLang), { replace: true });
  }, [uiLang, urlLang, key, i18n, navigate]);
}

export default function StudioProfile() {
  const { t, i18n } = useTranslation();
  const { key } = useParams();
  const { pathname } = useLocation();
  const urlLang = pathname.startsWith('/he/') ? 'he' : 'en';
  const navigate = useNavigate();
  const api = import.meta.env.VITE_API_URL;
  const dateLocale = i18n.language === 'he' ? 'he-IL' : 'en-US';
  useStudioPageLanguage(key, urlLang);

  const [studio, setStudio] = useState(null);
  const loadedSlug = useRef(null);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryMsg, setEnquiryMsg] = useState('');
  const [enquiryStatus, setEnquiryStatus] = useState('');
  const [guestNotice, setGuestNotice] = useState('');

  const userRole = localStorage.getItem('userRole');
  const isLoggedIn = !!localStorage.getItem('userId');

  // The address may be an old slug or a numeric id: load the studio, then move to its
  // current address. Everything else uses studio.id, never the URL.
  useEffect(() => {
    if (loadedSlug.current && loadedSlug.current === key) return; // we just redirected here
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    fetch(`${api}/studio-pages/${encodeURIComponent(key)}`)
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        if (!data?.studio) { setNotFound(true); setLoading(false); return; }
        const s = data.studio;
        loadedSlug.current = s.slug;
        setStudio(s);
        setLoading(false);
        if (s.slug && s.slug !== key) {
          navigate(studioPath(s, urlLang) + window.location.search, { replace: true });
        }
      })
      .catch(() => { if (!cancelled) { setNotFound(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [api, key, urlLang, navigate]);

  const studioId = studio?.id;
  useEffect(() => {
    if (studioId == null) return;
    let cancelled = false;
    fetch(`${api}/studios/${studioId}/classes`)
      .then(r => r.json())
      .then(d => { if (!cancelled) setClasses(d.classes || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [api, studioId]);

  const shown = studio ? localized(studio, urlLang) : null;
  const title = studio ? pageTitle(studio, urlLang) : null;
  useEffect(() => {
    document.title = title || 'FitFlex — Book Fitness Classes Near You';
  }, [title]);

  // The studio's initials as the tab icon while its page is open; FitFlex's again after.
  const theme = pageTheme(studio);
  useEffect(() => loadThemeFonts(theme), [theme?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const iconHref = studio ? studioIconDataUri(studio) : null;
  useEffect(() => {
    if (!iconHref) return undefined;
    return setTabIcon(iconHref);
  }, [iconHref]);

  if (loading || (!studio && !notFound)) return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <div className="pt-32 text-center text-ink-500">{t('common.loading')}</div>
    </div>
  );

  async function sendEnquiry(e) {
    e.preventDefault();
    if (!enquiryMsg.trim()) return;
    try {
      const res = await authFetch(`${api}/studios/${studio.id}/enquire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: enquiryMsg.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('studioProfile.failedToSend'));
      setEnquiryStatus('success');
      setEnquiryMsg('');
    } catch (err) {
      setEnquiryStatus(err.message);
    }
  }

  function showGuestNotice(msg) {
    setGuestNotice(msg);
    setTimeout(() => setGuestNotice(''), 4000);
  }

  if (notFound) return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Navbar />
      <main className="flex-1 w-full pt-28 pb-16 px-4">
        <EmptyState Art={StudioArt} title={t('studioProfile.notFound')}
          action={<Button to="/" tone="dark">{t('studioProfile.goHome')}</Button>} />
      </main>
      <SiteFooter />
    </div>
  );

  const upcomingClasses = classes.filter(c => new Date(c.datetime) >= new Date())
    .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

  const calm = !!theme;
  const look = coverLook(studio);
  const kinds = kindsOf(studio);
  const eyebrow = [shown.serviceLabels[0], shown.city].filter(Boolean).join(' · ');
  const hours = hoursText(studio);
  const place = [shown.neighbourhood, shown.city].filter(Boolean).join(', ');
  const ownStudio = userRole === 'studio' && localStorage.getItem('userId') === String(studio.id);

  // Calm keeps its own serif (Bellefair, via --font-display) and plum; everything else gets the
  // site's look: Inter section headings, ink outlines.
  const card = calm ? CALM_CARD : 'pop-card rounded-2xl bg-surface';
  const h2 = calm ? 'font-display text-3xl text-ink-900 text-center' : 'text-2xl font-bold text-ink-900';
  const outlineBtn = `inline-flex items-center justify-center gap-2 rounded-full border-2 bg-surface px-5 py-2.5 text-sm font-bold transition-colors ${
    calm ? 'border-brand-700 text-brand-700 hover:bg-brand-50' : 'border-ink-900 text-ink-900 hover:bg-ink-50'}`;

  // The studio's name: the site's poster title, or in the calm theme its serif with a soft
  // version of the same offset shadow. .page-title sets its font directly, so calm doesn't use it.
  const nameTitle = calm ? (
    <h1 dir="auto" data-title-style="calm"
      className="studio-title-calm font-display text-4xl sm:text-5xl leading-tight text-ink-900 [text-shadow:0.05em_0.05em_0_var(--color-sage-soft)] rtl:[text-shadow:-0.05em_0.05em_0_var(--color-sage-soft)]">
      {shown.name}
    </h1>
  ) : (
    <h1 dir="auto" data-title-style="poster" className="page-title">{shown.name}</h1>
  );

  const headerBody = (
    <>
      {nameTitle}
      {(studio.verified || studio.offers_appointments) && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {studio.verified && (
            <Tag tone={calm ? 'blush' : 'orange'} icon={CheckCircle2}>
              {t('studios.verified', { context: studio.gender_he === 'f' ? 'female' : undefined })}
            </Tag>
          )}
          {studio.offers_appointments && <Tag tone="sage" icon={CalendarDays}>{t('studios.appointments')}</Tag>}
        </div>
      )}
      <div className="mt-4 space-y-1">
        {place && (
          <p className="text-ink-700 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <bdi>{place}</bdi>
          </p>
        )}
        {shown.location && <p dir="auto" className="text-ink-600 text-sm ps-5.5">{shown.location}</p>}
        {hours && (
          <p className="text-ink-600 text-sm flex items-center gap-1.5">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" /> {t('studioProfile.hours')} <span dir="ltr">{hours}</span>
          </p>
        )}
      </div>
      {shown.serviceLabels.length > 0 && (
        <ul className="flex flex-wrap items-start gap-2 mt-4" aria-label={t('studioProfile.services')}>
          {shown.services.map(s => {
            const detail = serviceDetail(studio, s, urlLang);
            return (
              <li key={s} className="flex flex-col items-start gap-0.5">
                <Tag tone={calm ? 'cream' : serviceTone(s)}>{t(`services.${s}`)}</Tag>
                {detail && <span dir="auto" className="text-xs text-ink-600 ps-1">{detail}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {shown.tagline && (
        <p dir="auto" className={calm ? 'mt-4 text-brand-700 font-display text-xl' : 'mt-4 text-ink-800 italic text-lg'}>
          {calm ? shown.tagline : `“${shown.tagline}”`}
        </p>
      )}
      {shown.about && <p dir="auto" className="mt-3 text-ink-600 max-w-prose text-sm leading-relaxed whitespace-pre-line">{shown.about}</p>}
      <p className="mt-3 text-sm">
        <Link to={studioPath(studio, urlLang === 'he' ? 'en' : 'he')}
          onClick={() => i18n.changeLanguage(urlLang === 'he' ? 'en' : 'he')}
          lang={urlLang === 'he' ? 'en' : 'he'} className="font-semibold text-brand-700 underline hover:text-brand-800">
          {urlLang === 'he' ? 'English page' : 'לדף בעברית'}
        </Link>
      </p>

      <div className="flex flex-wrap items-center gap-3 mt-6">
        {!isLoggedIn && (
          <Button to="/login" arrow={false} className={CALM_DARK_BTN}>
            <Lock className="w-4 h-4" aria-hidden="true" /> {t('studioProfile.loginToBook')}
          </Button>
        )}
        {studio.accepts_enquiries && userRole === 'user' && (
          <Button onClick={() => { setEnquiryOpen(o => !o); setEnquiryStatus(''); }} aria-expanded={enquiryOpen} className={CALM_DARK_BTN}>
            <MessageCircle className="w-4 h-4" aria-hidden="true" /> {t('studioProfile.enquireCustom')}
          </Button>
        )}
        {isLoggedIn && !ownStudio && (
          <button type="button" className={outlineBtn}
            onClick={() => navigate(`/messages?type=studio&id=${studio.id}&name=${encodeURIComponent(studio.name)}`)}>
            <Mail className="w-4 h-4" aria-hidden="true" /> {t('studioProfile.sendMessage')}
          </button>
        )}
        {!isLoggedIn && (
          <button type="button" className={outlineBtn} onClick={() => showGuestNotice(t('studioProfile.guestMessages'))}>
            <Mail className="w-4 h-4" aria-hidden="true" /> {t('studioProfile.sendMessage')}
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className={`min-h-screen bg-cream flex flex-col ${theme?.className || ''}`}>
      <Navbar />
      <main className="flex-1 w-full pt-24 pb-16 px-4 max-w-4xl mx-auto">

        {/* Guest notice toast */}
        {guestNotice && (
          <div role="status" className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-ink-900 dark:bg-ink-100 text-white text-sm font-medium px-5 py-3 rounded-full shadow-card-lg flex items-center gap-2">
            <Lock className="w-4 h-4 text-brand-300" aria-hidden="true" /> {guestNotice}
            <Link to="/login" className="underline text-brand-300 ms-1">{t('common.login')}</Link>
          </div>
        )}

        {/* Studio header */}
        {calm ? (
          <header className={`${card} grid overflow-hidden mb-8 ${studio.cover_photo ? 'md:grid-cols-[1.1fr_1fr]' : ''}`}>
            <div className="p-8 sm:p-10 order-2 md:order-1">
              <div className="flex items-center gap-3 text-sage mb-4">
                <HeartFigure className="w-8 h-9" />
                {eyebrow && <span className="eyebrow text-xs font-semibold text-ink-500">{eyebrow}</span>}
              </div>
              {headerBody}
            </div>
            {studio.cover_photo && (
              <div className="relative min-h-60 md:min-h-full order-1 md:order-2 bg-sage-soft">
                <img src={studio.cover_photo} alt="" className="absolute inset-0 w-full h-full object-cover" />
              </div>
            )}
          </header>
        ) : (
          <header className={`${card} overflow-hidden mb-8`}>
            {studio.cover_photo ? (
              <div className="h-48 sm:h-64 border-b-2 border-ink-900" style={{ background: look.bg }}>
                <img src={studio.cover_photo} alt={`${shown.name} cover`} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div data-testid="studio-band" className="flex items-end justify-between gap-3 px-6 sm:px-8 pt-5 pb-3 min-h-[6rem] border-b-2 border-ink-900"
                style={{ background: look.bg, color: look.fg }}>
                <span aria-hidden="true" className="page-initial">{(shown.name || '?').trim().charAt(0)}</span>
                {kinds.length > 0 && (
                  <span className="pb-2 text-xs font-bold uppercase tracking-wide rtl:tracking-normal">
                    {kinds.map(k => t(`studios.kinds.${k.id}`)).join(' · ')}
                  </span>
                )}
              </div>
            )}
            <div className="p-6 sm:p-8">{headerBody}</div>
          </header>
        )}

        {/* Enquiry form */}
        {enquiryOpen && studio.accepts_enquiries && (
          <section className={`${card} p-6 mb-8`} aria-labelledby="enquiry-heading">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="enquiry-heading" className={calm ? 'font-display text-2xl text-ink-900 mb-1' : 'text-lg font-bold text-ink-900 mb-1'}>{t('studioProfile.sendEnquiryTitle')}</h2>
                <p className="text-sm text-ink-600 mb-4">{t('studioProfile.enquireAbout', { name: shown.name })}</p>
              </div>
              <button type="button" onClick={() => setEnquiryOpen(false)} aria-label={t('studioProfile.close')}
                className="p-2 -m-2 rounded-full text-ink-500 hover:text-ink-900 transition-colors">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            {enquiryStatus === 'success' ? (
              <div role="status" className="bg-emerald-50 text-emerald-800 rounded-xl p-4 text-sm font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> {t('studioProfile.enquirySent')}
              </div>
            ) : (
              <form onSubmit={sendEnquiry} className="space-y-3">
                {enquiryStatus && <p role="alert" className="text-rose-700 text-sm">{enquiryStatus}</p>}
                <textarea
                  rows={3}
                  aria-label={t('studioProfile.sendEnquiryTitle')}
                  className="w-full bg-surface border-2 border-ink-200 rounded-2xl p-3 text-sm focus:outline-none focus:border-ink-900 transition-colors"
                  placeholder={t('studioProfile.enquiryPlaceholder')}
                  value={enquiryMsg}
                  onChange={e => setEnquiryMsg(e.target.value)}
                  required
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" size="sm" className={CALM_DARK_BTN}>{t('studioProfile.sendEnquiry')}</Button>
                  <button type="button" onClick={() => setEnquiryOpen(false)} className="px-3 py-2 text-sm font-semibold text-ink-700 hover:text-ink-900 hover:underline">{t('common.cancel')}</button>
                </div>
              </form>
            )}
          </section>
        )}

        <StudioDetails studio={studio} lang={urlLang} />

        {/* Appointment slots, and the studio's classes in the same calendar */}
        {calm && <LotusDivider className="mb-4" />}
        {(studio.offers_appointments || upcomingClasses.length > 0) && (
          <section className="mb-10" aria-labelledby="appointments-heading">
            <h2 id="appointments-heading" className={`${h2} mb-1`}>{t('studioProfile.bookAppointment')}</h2>
            <p className={`text-sm text-ink-600 mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 ${calm ? 'justify-center' : ''}`}>
              <span>{t('studioProfile.reserveWith', { name: shown.name })}</span>
              {(studio.opening_hour != null && studio.closing_hour != null) && (
                <span className="inline-flex items-center gap-1 text-ink-500">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" /> <span dir="ltr">{formatHour(studio.opening_hour)} – {formatHour(studio.closing_hour)}</span>
                </span>
              )}
            </p>
            {!isLoggedIn ? (
              <div className={`${QUIET_CARD} p-8 text-center`}>
                <Lock className="w-6 h-6 text-ink-500 mx-auto mb-3" aria-hidden="true" />
                <p className="text-ink-800 font-semibold mb-4">{t('studioProfile.loginToViewSlots')}</p>
                <Button to="/login" tone="dark">{t('common.login')}</Button>
              </div>
            ) : (
              <AppointmentMatrix
                studioId={studio.id}
                mode="view"
                userId={userRole === 'user' ? localStorage.getItem('userId') : null}
                openingHour={studio.opening_hour ?? 9}
                closingHour={studio.closing_hour ?? 18}
                lang={urlLang}
              />
            )}
          </section>
        )}

        {/* Upcoming classes */}
        {calm && <LotusDivider className="mb-4" />}
        <section aria-labelledby="classes-heading">
          <h2 id="classes-heading" className={`${h2} mb-4`}>{t('studioProfile.upcomingClasses')}</h2>
          {upcomingClasses.length === 0 ? (
            <p className={`text-ink-600 ${calm ? 'text-center' : ''}`}>{t('studioProfile.noUpcoming')}</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcomingClasses.map(cls => (
                <li key={cls.id} className={`${QUIET_CARD} p-5 flex flex-col gap-3`}>
                  <div className="flex items-start justify-between gap-3">
                    <h3 dir="auto" className="font-bold text-ink-900 text-lg leading-tight">{cls.name}</h3>
                    <Tag className="whitespace-nowrap shrink-0">
                      {cls.credit_cost === 0 ? t('studioProfile.free') : t('studioProfile.crCost', { count: cls.credit_cost })}
                    </Tag>
                  </div>
                  <div className="text-sm text-ink-600 space-y-1.5">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-ink-500" aria-hidden="true" />
                      {new Date(cls.datetime).toLocaleDateString(dateLocale, { timeZone: STUDIO_TZ, weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-ink-500" aria-hidden="true" />
                      <span dir="ltr">{new Date(cls.datetime).toLocaleTimeString(dateLocale, { timeZone: STUDIO_TZ, hour: '2-digit', minute: '2-digit' })}</span>
                    </p>
                    {cls.sport_type && <p className="flex items-center gap-2"><TagIcon className="w-4 h-4 text-ink-500" aria-hidden="true" />{t(`services.${String(cls.sport_type).toLowerCase().replace(/\s+/g, '-')}`, { defaultValue: cls.sport_type })}</p>}
                    {cls.capacity && <p className="flex items-center gap-2"><Users className="w-4 h-4 text-ink-500" aria-hidden="true" />{t('studioProfile.spots', { count: cls.capacity })}</p>}
                  </div>
                  {isLoggedIn ? (
                    <Link to="/dashboard" className={`${outlineBtn} mt-auto w-full`}>
                      {t('studioProfile.bookViaDashboard')}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => showGuestNotice(t('studioProfile.guestBook'))} className={`${outlineBtn} mt-auto w-full`}>
                      {t('studioProfile.bookThisClass')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Contact info */}
        {/* The phone is left out here when the call button above already shows it. */}
        {((studio.phone && !studio.contact?.phone) || studio.website || studio.instagram) && (
          <section className={`mt-10 ${QUIET_CARD} p-6`} aria-labelledby="contact-heading">
            <h2 id="contact-heading" className={calm ? 'font-display text-2xl text-ink-900 mb-4' : 'text-lg font-bold text-ink-900 mb-4'}>{t('studioProfile.contactLinks')}</h2>
            <div className="flex flex-col gap-3 text-sm text-ink-700">
              {studio.phone && !studio.contact?.phone && (
                <a href={`tel:${studio.phone}`} className="flex items-center gap-2.5 hover:text-brand-700 transition-colors">
                  <Phone className="w-4 h-4 text-ink-500" aria-hidden="true" /> <span dir="ltr">{studio.phone}</span>
                </a>
              )}
              {studio.website && (
                <a href={studio.website} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:text-brand-700 transition-colors">
                  <Globe className="w-4 h-4 text-ink-500" aria-hidden="true" /> <span dir="ltr" className="underline">{studio.website}</span>
                </a>
              )}
              {studio.instagram && (
                <a href={`https://instagram.com/${studio.instagram.replace('@','')}`} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:text-brand-700 transition-colors">
                  <AtSign className="w-4 h-4 text-ink-500" aria-hidden="true" /> <span dir="ltr" className="underline">{studio.instagram}</span>
                </a>
              )}
            </div>
          </section>
        )}

        {/* Posts about this studio, in this page's language */}
        <StudioBlogPosts studioSlug={studio.slug} lang={urlLang} />

      </main>
      <SiteFooter />
    </div>
  );
}
