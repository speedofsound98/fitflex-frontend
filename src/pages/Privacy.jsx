// src/pages/Privacy.jsx — /privacy and /he/privacy. The words are in privacyText.js.
import React from 'react';
import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import Navbar from '../components/NavBar';
import { PageHeader, SiteFooter } from '../components/ui';
import { useBlogListLanguage } from '../hooks/useBlogLanguage';
import { CONTACT_EMAIL } from '../utils/contact';
import { listPage } from '../utils/listPages';
import { SITE_URL } from '../utils/studioPage';
import { PRIVACY, UPDATED } from './privacyText';

const pathOf = (lang) => listPage('privacy', lang).path;

export default function Privacy() {
  const lang = useLocation().pathname.startsWith('/he/') ? 'he' : 'en';
  useBlogListLanguage(lang, pathOf);
  const text = PRIVACY[lang], page = listPage('privacy', lang);
  const date = new Date(`${UPDATED}T00:00:00`).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <Helmet>
        <html lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'} />
        <title>{page.title}</title>
        <meta name="description" content={page.description} />
        <link rel="canonical" href={`${SITE_URL}${page.path}`} />
        <link rel="alternate" hrefLang="en" href={`${SITE_URL}${pathOf('en')}`} />
        <link rel="alternate" hrefLang="he" href={`${SITE_URL}${pathOf('he')}`} />
        <link rel="alternate" hrefLang="x-default" href={`${SITE_URL}${pathOf('en')}`} />
      </Helmet>
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-28 text-ink-700">
        <PageHeader title={text.title} sub={text.intro}><p className="mt-2 text-sm text-ink-600">{text.updated}: {date}</p></PageHeader>
        {text.sections.map(s => (
          <section key={s.title} className="mt-8">
            <h2 className="text-xl font-bold text-ink-900">{s.title}</h2>
            {s.body?.map(p => <p key={p} className="mt-2 max-w-prose">{p}</p>)}
            {s.list && <ul className="mt-2 max-w-prose list-disc space-y-1.5 ps-5">{s.list.map(x => <li key={x}>{x}</li>)}</ul>}
          </section>
        ))}
        <section className="mt-8">
          <h2 className="text-xl font-bold text-ink-900">{text.contact}</h2>
          <p className="mt-2">{text.contactBody} <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="font-bold text-brand-700 hover:underline dark:text-brand-300">{CONTACT_EMAIL}</a></p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
