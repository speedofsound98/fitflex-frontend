// The practical part of a studio page: opening hours, session lengths, languages, what to
// bring, accessibility with directions, and the contact buttons the studio switched on.
// Wording comes from utils/studioProfile.js (shared with the crawler HTML), in the page's
// language. Renders nothing for a studio that hasn't set any of it.
import React, { useEffect, useState } from 'react';
import { Clock, Timer, Languages, Shirt, Accessibility, Navigation, MessageCircle, Phone, Mail, HeartHandshake } from 'lucide-react';
import {
  TEXT, hoursRows, isOpenNow, jerusalemNow, sessionsText, languagesText, bringText, accessLines, programsText, programsLabel,
  directionsLinks, contactButtons,
} from '../utils/studioProfile';

const ICONS = { whatsapp: MessageCircle, call: Phone, email: Mail };

function Section({ icon: Icon, title, children }) {
  return (
    <section className="py-4 first:pt-0 last:pb-0">
      <h3 className="flex items-center gap-2 text-sm font-bold text-ink-900 mb-2">
        <Icon className="w-4 h-4 text-ink-500 shrink-0" aria-hidden="true" /> {title}
      </h3>
      {children}
    </section>
  );
}

// Re-checked every minute while the page is open.
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function StudioDetails({ studio, lang }) {
  const tx = TEXT[lang === 'he' ? 'he' : 'en'];
  const now = useNow();
  const rows = hoursRows(studio, lang);
  const open = isOpenNow(studio.opening_hours, now);
  const today = jerusalemNow(now).day;
  const sessions = sessionsText(studio, lang);
  const languages = languagesText(studio, lang);
  const bring = bringText(studio, lang);
  const access = accessLines(studio, lang);
  const programs = programsText(studio, lang);
  const directions = directionsLinks(studio, lang);
  const buttons = contactButtons(studio, lang);

  if (!rows.length && !sessions && !languages && !bring && !access.length && !directions && !buttons.length && !programs) return null;

  return (
    <div className="mb-8 bg-surface rounded-2xl border-2 border-ink-100 p-6 divide-y divide-ink-100" data-testid="studio-details">
      {buttons.length > 0 && (
        <Section icon={MessageCircle} title={tx.contact}>
          <div className="flex flex-wrap gap-2">
            {buttons.map(b => {
              const Icon = ICONS[b.kind];
              return (
                <a key={b.kind} href={b.href} data-kind={b.kind}
                  {...(b.kind === 'whatsapp' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full border-2 border-ink-900 text-sm font-bold transition-colors
                    ${b.kind === 'whatsapp' ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-surface text-ink-900 hover:bg-ink-50'}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" /> {b.label}
                </a>
              );
            })}
          </div>
        </Section>
      )}

      {rows.length > 0 && (
        <Section icon={Clock} title={tx.hours}>
          {open !== null && (
            <p className={`text-sm font-semibold mb-2 ${open ? 'text-emerald-700' : 'text-ink-500'}`} data-testid="open-now">
              {open ? tx.openNow : tx.closedNow}
            </p>
          )}
          <table className="text-sm w-full max-w-sm">
            <tbody>
              {rows.map(r => (
                <tr key={r.day} className={r.day === today ? 'font-semibold text-ink-900' : 'text-ink-600'}>
                  <th scope="row" className="text-start font-normal py-0.5 pe-4">{r.label}</th>
                  <td className={`py-0.5 ${r.closed ? 'text-ink-500' : ''}`}>
                    {r.closed ? r.text : <span dir="ltr">{r.text}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {sessions && (
        <Section icon={Timer} title={tx.sessions}>
          <p className="text-sm text-ink-600"><bdi>{sessions}</bdi></p>
        </Section>
      )}

      {languages && (
        <Section icon={Languages} title={tx.languages}>
          <p className="text-sm text-ink-600">{languages}</p>
        </Section>
      )}

      {programs && (
        <Section icon={HeartHandshake} title={programsLabel(studio, lang)}>
          <p className="text-sm text-ink-600">{programs}</p>
        </Section>
      )}

      {bring && (
        <Section icon={Shirt} title={tx.bring}>
          <p className="text-sm text-ink-600 whitespace-pre-line">{bring}</p>
        </Section>
      )}

      {(access.length > 0 || directions) && (
        <Section icon={Accessibility} title={tx.access}>
          {access.length > 0 && (
            <ul className="text-sm text-ink-600 space-y-1 mb-3">
              {access.map(line => <li key={line}>{line}</li>)}
            </ul>
          )}
          {directions && (
            <div className="flex flex-wrap items-center gap-2" aria-label={tx.directions} role="group">
              <span className="text-sm font-medium text-ink-700 inline-flex items-center gap-1.5">
                <Navigation className="w-4 h-4 text-ink-500" aria-hidden="true" /> {tx.directions}:
              </span>
              <a href={directions.google} target="_blank" rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-full border-2 border-ink-900 bg-surface text-sm font-bold text-ink-900 hover:bg-ink-50 transition-colors">Google Maps</a>
              <a href={directions.waze} target="_blank" rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-full border-2 border-ink-900 bg-surface text-sm font-bold text-ink-900 hover:bg-ink-50 transition-colors">Waze</a>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
