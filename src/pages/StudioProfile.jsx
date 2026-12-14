import authFetch from '../utils/authFetch';
// src/pages/StudioProfile.jsx  — public view
import React, { useEffect, useRef, useState } from 'react';
import { studioIconDataUri } from '../utils/studioIcon';
import { setTabIcon } from '../utils/tabIcon';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MapPin, CheckCircle2, Lock, MessageCircle, Mail, CalendarDays, Clock,
  Tag, Users, Phone, Globe, AtSign, X,
} from 'lucide-react';
import Navbar from '../components/NavBar';
import { studioPath, localized, pageTitle, hoursText, normLang } from '../utils/studioPage';
import AppointmentMatrix from '../components/AppointmentMatrix';
import StudioDetails from '../components/StudioDetails';
import { serviceDetail } from '../utils/studioProfile';
import StudioBlogPosts from '../components/StudioBlogPosts';
import { sportIcon, chipStyle } from '../utils/sport';
import { pageTheme, loadThemeFonts } from '../utils/pageThemes';
import { HeartFigure, LotusDivider } from '../components/Ornaments';

// Studios are in Israel: session times show in the studio's time, whoever is looking
// (Google renders pages in US time, which put a 9:00 session at 23:00 the day before).
const STUDIO_TZ = 'Asia/Jerusalem';

const COVER_GRADIENTS = {
  blue:   'from-ink-800 dark:from-ink-100 to-ink-600 dark:to-ink-300',
  purple: 'from-purple-700 to-purple-500',
  green:  'from-emerald-700 to-emerald-500',
  orange: 'from-brand-600 to-brand-400',
  rose:   'from-rose-600 to-pink-500',
  teal:   'from-teal-700 to-cyan-500',
  slate:  'from-ink-900 dark:from-ink-50 to-ink-700 dark:to-ink-200',
};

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
      <div className="pt-32 text-center text-ink-400">{t('common.loading')}</div>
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
    <div className="min-h-screen bg-cream">
      <Navbar />
      <div className="pt-32 text-center">
        <p className="text-xl font-display font-bold text-ink-800">{t('studioProfile.notFound')}</p>
        <Link to="/" className="text-brand-600 font-semibold hover:underline mt-2 inline-block">{t('studioProfile.goHome')}</Link>
      </div>
    </div>
  );

  const upcomingClasses = classes.filter(c => new Date(c.datetime) >= new Date())
    .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

  const gradient = COVER_GRADIENTS[studio.cover_color] || COVER_GRADIENTS.blue;
  const eyebrow = [shown.serviceLabels[0], shown.city].filter(Boolean).join(' · ');
  const hours = hoursText(studio);
  const place = [shown.neighbourhood, shown.city].filter(Boolean).join(', ');
  const ownStudio = userRole === 'studio' && localStorage.getItem('userId') === String(studio.id);

  return (
    <div className={`min-h-screen bg-cream ${theme?.className || ''}`}>
      <Navbar />
      <div className="pt-24 pb-16 px-4 max-w-4xl mx-auto">

        {/* Guest notice toast */}
        {guestNotice && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-ink-900 dark:bg-ink-100 text-white text-sm font-medium px-5 py-3 rounded-full shadow-card-lg flex items-center gap-2">
            <Lock className="w-4 h-4 text-brand-300" /> {guestNotice}
            <Link to="/login" className="underline text-brand-300 ml-1">{t('common.login')}</Link>
          </div>
        )}

        {/* Cover photo (if set) */}
        {studio.cover_photo && !theme && (
          <div className="rounded-3xl overflow-hidden -mb-6 relative h-52 sm:h-64">
            <img src={studio.cover_photo} alt={`${shown.name} cover`}
              className="w-full h-full object-cover" />
          </div>
        )}

        {/* Studio header */}
        <div className={theme
          ? `grid ${studio.cover_photo ? 'md:grid-cols-[1.1fr_1fr]' : ''} rounded-[2rem] overflow-hidden bg-surface shadow-card border border-brand-100 mb-8`
          : `bg-gradient-to-br ${gradient} rounded-3xl shadow-card-lg p-8 text-white mb-8 ${studio.cover_photo ? 'rounded-t-none pt-10' : ''}`}>
        <div className={theme ? 'p-8 sm:p-10 order-2 md:order-1' : ''}>
          {theme && (
            <div className="flex items-center gap-3 text-sage mb-4">
              <HeartFigure className="w-8 h-9" />
              {eyebrow && <span className="eyebrow text-xs font-semibold text-ink-500">{eyebrow}</span>}
            </div>
          )}
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h1 className={theme ? "font-display text-4xl sm:text-5xl leading-tight text-ink-900" : "font-display font-bold text-3xl sm:text-4xl leading-tight"}>{shown.name}</h1>
                {studio.verified && (
                  <span className={theme ? "inline-flex items-center gap-1 bg-brand-50 text-brand-700 text-xs font-semibold px-2.5 py-1 rounded-full" : "inline-flex items-center gap-1 bg-white/90 text-brand-600 text-xs font-bold px-2.5 py-1 rounded-full"}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t('studios.verified', { context: studio.gender_he === 'f' ? 'female' : undefined })}
                  </span>
                )}
              </div>
              {place && (
                <p className={theme ? "text-ink-600 flex items-center gap-1.5" : "text-white/80 flex items-center gap-1.5"}>
                  <MapPin className="w-4 h-4 shrink-0" />
                  {place}
                </p>
              )}
              {shown.location && (
                <p className={theme ? "text-ink-500 text-sm mt-1 ps-5.5" : "text-white/70 text-sm mt-1 ps-5.5"}>{shown.location}</p>
              )}
              {hours && (
                <p className={theme ? "text-ink-500 text-sm mt-1 flex items-center gap-1.5" : "text-white/70 text-sm mt-1 flex items-center gap-1.5"}>
                  <Clock className="w-4 h-4 shrink-0" /> {t('studioProfile.hours')} <span dir="ltr">{hours}</span>
                </p>
              )}
            </div>
          </div>
          {shown.serviceLabels.length > 0 && (
            <ul className="flex flex-wrap gap-2 mt-4" aria-label={t('studioProfile.services')}>
              {shown.services.map(s => {
                const detail = serviceDetail(studio, s, urlLang);
                return (
                  <li key={s} className={theme ? "bg-sage-soft text-ink-700 text-xs font-semibold px-3 py-1 rounded-2xl" : "bg-white/15 text-white text-xs font-semibold px-3 py-1 rounded-2xl backdrop-blur-sm"}>
                    {t(`services.${s}`)}
                    {detail && <span className={theme ? "block font-normal text-ink-500" : "block font-normal text-white/80"}>{detail}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          {shown.tagline && <p className={theme ? "mt-2 text-brand-700 font-display text-xl" : "mt-3 text-white/90 font-medium italic text-lg"}>{theme ? shown.tagline : `“${shown.tagline}”`}</p>}
          {shown.about && <p className={theme ? "mt-4 text-ink-600 max-w-xl text-sm leading-relaxed whitespace-pre-line" : "mt-3 text-white/75 max-w-xl text-sm leading-relaxed whitespace-pre-line"}>{shown.about}</p>}
          <p className="mt-3 text-sm">
            <Link to={studioPath(studio, urlLang === 'he' ? 'en' : 'he')}
              onClick={() => i18n.changeLanguage(urlLang === 'he' ? 'en' : 'he')}
              lang={urlLang === 'he' ? 'en' : 'he'} className={theme ? "text-brand-600 underline hover:text-brand-800" : "text-white/80 underline hover:text-white"}>
              {urlLang === 'he' ? 'English page' : 'לדף בעברית'}
            </Link>
          </p>

          <div className="flex flex-wrap gap-2 mt-5">
            {!isLoggedIn && (
              <Link to="/login"
                className={theme ? "inline-flex items-center gap-2 bg-brand-500 text-white font-semibold px-5 py-2.5 rounded-full hover:bg-brand-600 transition text-sm shadow-pill" : "inline-flex items-center gap-2 bg-surface text-ink-900 font-semibold px-5 py-2.5 rounded-full hover:bg-brand-50 transition text-sm shadow-pill"}>
                <Lock className="w-4 h-4" /> {t('studioProfile.loginToBook')}
              </Link>
            )}
            {studio.accepts_enquiries && userRole === 'user' && (
              <button
                onClick={() => { setEnquiryOpen(o => !o); setEnquiryStatus(''); }}
                className={theme ? "inline-flex items-center gap-2 bg-brand-500 text-white font-semibold px-5 py-2.5 rounded-full hover:bg-brand-600 transition text-sm shadow-pill" : "inline-flex items-center gap-2 bg-surface text-ink-900 font-semibold px-5 py-2.5 rounded-full hover:bg-brand-50 transition text-sm shadow-pill"}
              >
                <MessageCircle className="w-4 h-4" /> {t('studioProfile.enquireCustom')}
              </button>
            )}
            {isLoggedIn && !ownStudio && (
              <button
                onClick={() => navigate(`/messages?type=studio&id=${studio.id}&name=${encodeURIComponent(studio.name)}`)}
                className={theme ? "inline-flex items-center gap-2 border border-brand-300 text-brand-700 font-semibold px-5 py-2.5 rounded-full hover:bg-brand-50 transition text-sm" : "inline-flex items-center gap-2 bg-white/15 text-white font-semibold px-5 py-2.5 rounded-full hover:bg-white/25 transition text-sm backdrop-blur-sm"}
              >
                <Mail className="w-4 h-4" /> {t('studioProfile.sendMessage')}
              </button>
            )}
            {!isLoggedIn && (
              <button
                onClick={() => showGuestNotice(t('studioProfile.guestMessages'))}
                className={theme ? "inline-flex items-center gap-2 border border-brand-300 text-brand-700 font-semibold px-5 py-2.5 rounded-full hover:bg-brand-50 transition text-sm" : "inline-flex items-center gap-2 bg-white/15 text-white font-semibold px-5 py-2.5 rounded-full hover:bg-white/25 transition text-sm backdrop-blur-sm"}
              >
                <Mail className="w-4 h-4" /> {t('studioProfile.sendMessage')}
              </button>
            )}
          </div>
        </div>
          {theme && studio.cover_photo && (
            <div className="relative min-h-60 md:min-h-full order-1 md:order-2 bg-sage-soft">
              <img src={studio.cover_photo} alt="" className="absolute inset-0 w-full h-full object-cover" />
            </div>
          )}
        </div>

        {/* Enquiry form */}
        {enquiryOpen && studio.accepts_enquiries && (
          <div className="bg-surface rounded-3xl shadow-card p-6 mb-8">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display font-bold text-ink-900 mb-1">{t('studioProfile.sendEnquiryTitle')}</h3>
                <p className="text-sm text-ink-500 mb-4">{t('studioProfile.enquireAbout', { name: shown.name })}</p>
              </div>
              <button onClick={() => setEnquiryOpen(false)} className="text-ink-300 hover:text-ink-500 transition">
                <X className="w-5 h-5" />
              </button>
            </div>
            {enquiryStatus === 'success' ? (
              <div className="bg-emerald-50 text-emerald-700 rounded-2xl p-4 text-sm font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> {t('studioProfile.enquirySent')}
              </div>
            ) : (
              <form onSubmit={sendEnquiry} className="space-y-3">
                {enquiryStatus && <p className="text-rose-600 text-sm">{enquiryStatus}</p>}
                <textarea
                  rows={3}
                  className="w-full bg-paper border border-transparent rounded-2xl p-3 text-sm focus:outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-200 transition"
                  placeholder={t('studioProfile.enquiryPlaceholder')}
                  value={enquiryMsg}
                  onChange={e => setEnquiryMsg(e.target.value)}
                  required
                />
                <div className="flex gap-2">
                  <button type="submit" className="bg-brand-500 text-white px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-brand-600 transition shadow-pill">{t('studioProfile.sendEnquiry')}</button>
                  <button type="button" onClick={() => setEnquiryOpen(false)} className="text-ink-500 px-4 py-2.5 rounded-full text-sm hover:bg-ink-50 transition">{t('common.cancel')}</button>
                </div>
              </form>
            )}
          </div>
        )}

        <StudioDetails studio={studio} lang={urlLang} />

        {/* Appointment slots, and the studio's classes in the same calendar */}
        {theme && <LotusDivider className="mb-4" />}
        {(studio.offers_appointments || upcomingClasses.length > 0) && (
          <div className="mb-10">
            <h2 className={`font-display font-bold text-2xl text-ink-900 mb-1 ${theme ? 'text-center text-3xl' : ''}`}>{t('studioProfile.bookAppointment')}</h2>
            <p className={`text-sm text-ink-500 mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 ${theme ? 'justify-center' : ''}`}>
              <span>{t('studioProfile.reserveWith', { name: shown.name })}</span>
              {(studio.opening_hour != null && studio.closing_hour != null) && (
                <span className="inline-flex items-center gap-1 text-ink-400">
                  <Clock className="w-3.5 h-3.5" /> <span dir="ltr">{formatHour(studio.opening_hour)} – {formatHour(studio.closing_hour)}</span>
                </span>
              )}
            </p>
            {!isLoggedIn ? (
              <div className="bg-surface border border-brand-100 rounded-3xl shadow-card p-8 text-center">
                <span className="inline-grid place-items-center w-12 h-12 rounded-2xl bg-brand-50 text-brand-500 mx-auto mb-3">
                  <Lock className="w-5 h-5" />
                </span>
                <p className="text-ink-700 font-medium mb-4">{t('studioProfile.loginToViewSlots')}</p>
                <Link to="/login" className="inline-block bg-brand-500 text-white px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-brand-600 transition shadow-pill">
                  {t('common.login')}
                </Link>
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
          </div>
        )}

        {/* Upcoming classes */}
        {theme && <LotusDivider className="mb-4" />}
        <h2 className={`font-display font-bold text-2xl text-ink-900 mb-4 ${theme ? 'text-center text-3xl' : ''}`}>{t('studioProfile.upcomingClasses')}</h2>
        {upcomingClasses.length === 0 ? (
          <p className="text-ink-500">{t('studioProfile.noUpcoming')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {upcomingClasses.map(cls => (
              <div key={cls.id} className="bg-surface rounded-3xl shadow-card hover:-translate-y-1 hover:shadow-card-lg transition duration-300 p-6 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className={`inline-grid place-items-center w-11 h-11 rounded-2xl text-xl ${chipStyle(cls.sport_type)}`}>
                      {sportIcon(cls.sport_type)}
                    </span>
                    <h3 className="font-display font-bold text-ink-900 text-lg mt-3 leading-tight">{cls.name}</h3>
                  </div>
                  <span className="bg-brand-50 text-brand-700 text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                    {cls.credit_cost === 0 ? t('studioProfile.free') : t('studioProfile.crCost', { count: cls.credit_cost })}
                  </span>
                </div>
                <div className="text-sm text-ink-500 space-y-1.5">
                  <p className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-ink-300" />
                    {new Date(cls.datetime).toLocaleDateString(dateLocale, { timeZone: STUDIO_TZ, weekday: 'short', month: 'short', day: 'numeric' })}
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-ink-300" />
                    {new Date(cls.datetime).toLocaleTimeString(dateLocale, { timeZone: STUDIO_TZ, hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {cls.sport_type && <p className="flex items-center gap-2"><Tag className="w-4 h-4 text-ink-300" />{t(`services.${String(cls.sport_type).toLowerCase().replace(/\s+/g, '-')}`, { defaultValue: cls.sport_type })}</p>}
                  {cls.capacity && <p className="flex items-center gap-2"><Users className="w-4 h-4 text-ink-300" />{t('studioProfile.spots', { count: cls.capacity })}</p>}
                </div>
                {isLoggedIn ? (
                  <Link to="/dashboard" className="mt-auto w-full py-2.5 rounded-full bg-brand-500 text-white text-sm font-semibold text-center hover:bg-brand-600 transition shadow-pill">
                    {t('studioProfile.bookViaDashboard')}
                  </Link>
                ) : (
                  <button
                    onClick={() => showGuestNotice(t('studioProfile.guestBook'))}
                    className="mt-auto w-full py-2.5 rounded-full bg-brand-500 text-white text-sm font-semibold text-center hover:bg-brand-600 transition shadow-pill"
                  >
                    {t('studioProfile.bookThisClass')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Contact info */}
        {/* The phone is left out here when the call button above already shows it. */}
        {((studio.phone && !studio.contact?.phone) || studio.website || studio.instagram) && (
          <div className="mt-10 bg-surface rounded-3xl shadow-card p-6">
            <h2 className="font-display font-bold text-lg text-ink-900 mb-4">{t('studioProfile.contactLinks')}</h2>
            <div className="flex flex-col gap-3 text-sm text-ink-600">
              {studio.phone && !studio.contact?.phone && (
                <a href={`tel:${studio.phone}`} className="flex items-center gap-2.5 hover:text-brand-600 transition">
                  <Phone className="w-4 h-4 text-ink-300" /> <span dir="ltr">{studio.phone}</span>
                </a>
              )}
              {studio.website && (
                <a href={studio.website} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:text-brand-600 transition">
                  <Globe className="w-4 h-4 text-ink-300" /> <span className="underline">{studio.website}</span>
                </a>
              )}
              {studio.instagram && (
                <a href={`https://instagram.com/${studio.instagram.replace('@','')}`} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:text-brand-600 transition">
                  <AtSign className="w-4 h-4 text-ink-300" /> <span className="underline">{studio.instagram}</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Posts about this studio, in this page's language */}
        <StudioBlogPosts studioSlug={studio.slug} lang={urlLang} />

      </div>
    </div>
  );
}
