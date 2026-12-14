// src/pages/StudioSettings.jsx
import authFetch from '../utils/authFetch';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Building2, Settings, Lock, AlertCircle, CheckCircle2, Camera, Loader2, Clock, Circle, ExternalLink } from 'lucide-react';
import Navbar from '../components/NavBar';
import Toggle from '../components/Toggle';
import { inputClass } from '../components/AuthShell';
import usePageTitle from '../hooks/usePageTitle';
import {
  SITE_URL, SERVICES, SERVICE_LABELS, SLUG_RULE, HE_FIELDS, validateProfileForm, studioPath, pageChecklist,
} from '../utils/studioPage';
import { validateProfileExtras, profileExtrasBody, profileExtrasForm, hasHours } from '../utils/studioProfile';
import { PAGE_THEMES } from '../utils/pageThemes';
import {
  Panel, OpeningHoursEditor, SessionLengthsEditor, ServiceDetailsEditor, LanguagesEditor, AccessEditor, BringEditor, ContactEditor, ProgramsEditor,
} from '../components/StudioProfileEditors';

function ServiceChips({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="What you offer">
      {SERVICES.map(s => {
        const on = value.includes(s);
        return (
          <button key={s} type="button" aria-pressed={on}
            onClick={() => onChange(on ? value.filter(x => x !== s) : [...value, s])}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition
              ${on ? 'bg-brand-500 border-brand-500 text-white' : 'bg-surface border-ink-100 text-ink-600 hover:border-brand-300'}`}>
            {SERVICE_LABELS.en[s]} <span className="opacity-70" lang="he" dir="rtl">· {SERVICE_LABELS.he[s]}</span>
          </button>
        );
      })}
    </div>
  );
}

function CoverPhotoUpload({ studioId, api, current, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(current);
  const inputRef = React.useRef();

  async function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true); setError('');
    const form = new FormData();
    form.append('photo', file);
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${api}/studios/${studioId}/cover-photo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setPreview(data.url);
      onUploaded(data.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="p-4 bg-paper rounded-2xl">
      <p className="text-sm font-medium text-ink-800 mb-1">Cover Photo</p>
      <p className="text-xs text-ink-400 mb-3">Upload a photo — appears at the top of your public studio page (max 5 MB, JPG/PNG/WebP)</p>
      {preview && (
        <img src={preview} alt="Current cover"
          className="w-full h-36 object-cover rounded-2xl mb-3"
          onError={e => { e.target.style.display = 'none'; }} />
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={handleFile}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current && inputRef.current.click()}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full border-2 border-dashed border-brand-300 text-brand-600 text-sm font-medium hover:bg-brand-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {uploading
          ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</>
          : <><Camera className="w-4 h-4" /> {preview ? 'Change photo' : 'Upload photo'}</>}
      </button>
      {error && <p className="text-rose-500 text-xs mt-2">{error}</p>}
    </div>
  );
}

const TABS = [
  { key: 'profile', label: 'Public Profile', icon: Building2 },
  { key: 'account', label: 'Account', icon: Settings },
  { key: 'password', label: 'Password', icon: Lock },
];

export default function StudioSettings() {
  const navigate = useNavigate();
  const studioId = localStorage.getItem('userId');
  const userRole = localStorage.getItem('userRole');
  const api = import.meta.env.VITE_API_URL;

  usePageTitle('Studio Settings');
  const [studio, setStudio] = useState(null);
  const [profileForm, setProfileForm] = useState({
    about: '', phone: '', website: '', instagram: '', city: '', neighbourhood: '', location: '', accepts_enquiries: false,
    opening_hour: 9, closing_hour: 18, tagline: '', cover_color: 'blue', cover_photo: '',
    services: [], name_he: '', tagline_he: '', about_he: '', location_he: '', city_he: '', gender_he: '', page_theme: 'classic', slug: '',
    ...profileExtrasForm(null),
  });
  const [slugError, setSlugError] = useState('');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [activeTab, setActiveTab] = useState('profile');
  const [success, setSuccess] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (userRole !== 'studio' || !studioId) navigate('/login');
  }, [userRole, studioId, navigate]);

  useEffect(() => {
    if (!studioId) return;
    authFetch(`${api}/studios/${studioId}`)
      .then(r => r.json())
      .then(d => {
        if (d.studio) {
          setStudio(d.studio);
          setProfileForm({
            about: d.studio.about || '',
            phone: d.studio.phone || '',
            website: d.studio.website || '',
            instagram: d.studio.instagram || '',
            city: d.studio.city || '',
            neighbourhood: d.studio.neighbourhood || '',
            location: d.studio.location || '',
            accepts_enquiries: d.studio.accepts_enquiries || false,
            opening_hour: d.studio.opening_hour ?? 9,
            closing_hour: d.studio.closing_hour ?? 18,
            tagline: d.studio.tagline || '',
            cover_color: d.studio.cover_color || 'blue',
            cover_photo: d.studio.cover_photo || '',
            services: Array.isArray(d.studio.services) ? d.studio.services : [],
            name_he: d.studio.name_he || '',
            tagline_he: d.studio.tagline_he || '',
            about_he: d.studio.about_he || '',
            location_he: d.studio.location_he || '',
            city_he: d.studio.city_he || '',
            gender_he: d.studio.gender_he || '',
            page_theme: d.studio.page_theme || 'classic',
            slug: d.studio.slug || '',
            ...profileExtrasForm(d.studio),
          });
        }
      })
      .catch(() => {});
  }, [api, studioId]);

  function flash(msg, type = 'success') {
    if (type === 'success') { setSuccess(msg); setErr(''); }
    else { setErr(msg); setSuccess(''); }
    setTimeout(() => { setSuccess(''); setErr(''); }, 4000);
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSlugError('');
    const problem = validateProfileForm(profileForm, studio?.slug) || validateProfileExtras(profileForm);
    if (problem) {
      if (problem === SLUG_RULE) setSlugError(problem);
      flash(problem, 'error');
      return;
    }
    // The address is only sent when it changed (changing it keeps the old one as a redirect).
    const { slug, ...rest } = profileForm;
    const body = { ...rest, ...profileExtrasBody(profileForm) };
    const newSlug = slug.trim().toLowerCase();
    if (newSlug !== (studio?.slug || '')) body.slug = newSlug;
    try {
      const res = await authFetch(`${api}/studios/${studioId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || 'Failed to save';
        if (res.status === 409 || /page address/i.test(msg)) setSlugError(msg);
        throw new Error(msg);
      }
      setStudio(data.studio);
      if (data.studio?.slug) setProfileForm(f => ({ ...f, slug: data.studio.slug }));
      flash('Profile saved!');
    } catch (e) { flash(e.message, 'error'); }
  }

  async function changePassword(e) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirm) { flash('New passwords do not match', 'error'); return; }
    if (pwForm.newPassword.length < 8) { flash('New password must be at least 8 characters', 'error'); return; }
    try {
      const res = await authFetch(`${api}/studios/${studioId}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update password');
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
      flash('Password updated!');
    } catch (e) { flash(e.message, 'error'); }
  }

  const PROFILE_FIELDS = [
    { key: 'tagline', label: 'Tagline', type: 'text', placeholder: 'e.g. "Where strength meets serenity"' },
    { key: 'about', label: 'About', type: 'textarea', placeholder: 'Tell people what makes your studio special...' },
    { key: 'location', label: 'Street address', type: 'text', placeholder: 'e.g. Efraim 2' },
    { key: 'city', label: 'City', type: 'text', placeholder: 'e.g. Tel Aviv' },
    { key: 'neighbourhood', label: 'Neighbourhood', type: 'text', placeholder: 'e.g. Florentin' },
    { key: 'phone', label: 'Phone', type: 'text', placeholder: '+1 234 567 8900' },
    { key: 'website', label: 'Website', type: 'text', placeholder: 'https://yourstudio.com' },
    { key: 'instagram', label: 'Instagram', type: 'text', placeholder: '@yourstudio' },
  ];

  // Swatches mirror the gradients rendered on the public StudioProfile header.
  const COVER_COLORS = [
    { key: 'blue',   label: 'Ink',    from: 'from-ink-800 dark:from-ink-100',    to: 'to-ink-600 dark:to-ink-300' },
    { key: 'purple', label: 'Violet', from: 'from-purple-700', to: 'to-purple-500' },
    { key: 'green',  label: 'Forest', from: 'from-emerald-700', to: 'to-emerald-500' },
    { key: 'orange', label: 'Ember',  from: 'from-brand-600',  to: 'to-brand-400' },
    { key: 'rose',   label: 'Rose',   from: 'from-rose-600',   to: 'to-pink-500' },
    { key: 'teal',   label: 'Teal',   from: 'from-teal-700',   to: 'to-cyan-500' },
    { key: 'slate',  label: 'Slate',  from: 'from-ink-900 dark:from-ink-50',    to: 'to-ink-700 dark:to-ink-200' },
  ];

  return (
    <div className="min-h-screen bg-paper">
      <Navbar />
      {/* English-only page: keep it left-to-right even when the app is in Hebrew. */}
      <div className="pt-24 pb-16 px-4 max-w-2xl mx-auto" dir="ltr" lang="en">

        <div className="mb-6">
          <h1 className="font-display font-bold text-3xl text-ink-900">Studio Settings</h1>
          <p className="text-ink-500 mt-1 flex items-center gap-2">
            {studio?.name}
            {studio?.verified && (
              <span className="inline-flex items-center gap-1 text-brand-600 text-sm font-medium">
                <CheckCircle2 className="w-4 h-4" /> Verified
              </span>
            )}
          </p>
        </div>

        {err && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-rose-50 text-rose-700 rounded-2xl text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" /> {err}
          </div>
        )}
        {success && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-emerald-50 text-emerald-700 rounded-2xl text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {success}
          </div>
        )}

        <div className="flex gap-1 mb-8 bg-surface rounded-full shadow-card p-1 w-fit">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-full transition
                ${activeTab === key ? 'bg-brand-500 text-white shadow-pill' : 'text-ink-500 hover:text-ink-800'}`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {/* ── Public Profile tab ── */}
        {activeTab === 'profile' && (
          <div className="bg-surface rounded-3xl shadow-card p-6">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h2 className="font-display font-bold text-lg text-ink-900">Public Profile</h2>
              <span className="text-xs bg-brand-50 text-brand-600 font-medium px-2.5 py-0.5 rounded-full">Visible to everyone</span>
            </div>
            <p className="text-sm text-ink-400 mb-5">This information appears on your public studio page.</p>
            {studio && (
              <section aria-labelledby="checklist-title" className="mb-6 p-4 rounded-2xl border border-ink-100">
                <h3 id="checklist-title" className="text-sm font-semibold text-ink-800 mb-1">Search visibility checklist</h3>
                <p className="text-xs text-ink-400 mb-3">What helps people find your page on Google and AI search. Updates when you save.</p>
                <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                  {pageChecklist(studio).map(item => (
                    <li key={item.key} className={`flex items-center gap-2 ${item.done ? 'text-ink-700' : 'text-ink-400'}`}>
                      {item.done
                        ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        : <Circle className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      <span>{item.label}<span className="sr-only">{item.done ? ' (done)' : ' (missing)'}</span></span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <form onSubmit={saveProfile} className="space-y-4">
              {PROFILE_FIELDS.map(field => (
                <label key={field.key} className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-ink-700">{field.label}</span>
                  {field.type === 'textarea' ? (
                    <textarea rows={3}
                      className={inputClass}
                      placeholder={field.placeholder}
                      value={profileForm[field.key]}
                      onChange={e => setProfileForm(f => ({ ...f, [field.key]: e.target.value }))} />
                  ) : (
                    <input type="text"
                      className={inputClass}
                      placeholder={field.placeholder}
                      value={profileForm[field.key]}
                      onChange={e => setProfileForm(f => ({ ...f, [field.key]: e.target.value }))} />
                  )}
                </label>
              ))}
              {/* What you offer */}
              <div className="p-4 bg-paper rounded-2xl">
                <p className="text-sm font-medium text-ink-800 mb-1">What you offer</p>
                <p className="text-xs text-ink-400 mb-3">Shown on your page and in its title, so people searching for these find you.</p>
                <ServiceChips value={profileForm.services}
                  onChange={services => setProfileForm(f => ({ ...f, services }))} />
              </div>

              <Panel title="Treatment styles" hint="A short line under each service on your page (max 120 characters), e.g. how you work.">
                <ServiceDetailsEditor services={profileForm.services} value={profileForm.service_details}
                  onChange={service_details => setProfileForm(f => ({ ...f, service_details }))} />
              </Panel>

              <Panel title="Hours" hint="Shown on your page as a weekly table and given to Google. Up to two ranges a day; days without hours show as closed.">
                <OpeningHoursEditor value={profileForm.opening_hours}
                  onChange={opening_hours => setProfileForm(f => ({ ...f, opening_hours }))} />
              </Panel>

              <Panel title="Session lengths" hint="Shown on your page. The starred one is the default length of a new appointment slot.">
                <SessionLengthsEditor value={profileForm.session_minutes}
                  onChange={session_minutes => setProfileForm(f => ({ ...f, session_minutes }))} />
              </Panel>

              <Panel title="Languages you speak" hint="Shown on your page, so people searching in their language find you.">
                <LanguagesEditor value={profileForm.languages}
                  onChange={languages => setProfileForm(f => ({ ...f, languages }))} />
              </Panel>

              <Panel title="Also available through" hint="Programs clients can also come to you through, e.g. Shikum.Me or a health fund. Shown on your page and to Google.">
                <ProgramsEditor form={profileForm} set={(k, v) => setProfileForm(f => ({ ...f, [k]: v }))} />
              </Panel>

              <Panel title="What to bring and wear">
                <BringEditor form={profileForm} set={(k, v) => setProfileForm(f => ({ ...f, [k]: v }))} />
              </Panel>

              <Panel title="Accessibility and getting there" hint="Your page also gets Google Maps and Waze buttons for your street address.">
                <AccessEditor form={profileForm} set={(k, v) => setProfileForm(f => ({ ...f, [k]: v }))} />
              </Panel>

              <Panel title="Contact buttons" hint="Anything you switch on here is shown publicly on your page, to anyone. Nothing shows unless you switch it on.">
                <ContactEditor value={profileForm.contact} phone={profileForm.phone.trim()}
                  onChange={contact => setProfileForm(f => ({ ...f, contact }))} />
              </Panel>

              {/* Hebrew page */}
              <div className="p-4 bg-paper rounded-2xl">
                <p className="text-sm font-medium text-ink-800 mb-1">Hebrew page <span lang="he">(עברית)</span></p>
                <p className="text-xs text-ink-400 mb-3">Shown on your Hebrew page. Leave empty to show the English text.</p>
                <div className="space-y-3">
                  {HE_FIELDS.map(f => (
                    <label key={f.key} className="flex flex-col gap-1.5">
                      <span className="text-xs text-ink-500">{f.label} (Hebrew)</span>
                      {f.type === 'textarea' ? (
                        <textarea rows={4} dir="rtl" lang="he" maxLength={f.max} className={`${inputClass} !bg-surface`}
                          placeholder={f.placeholder} value={profileForm[f.key]}
                          onChange={e => setProfileForm(p => ({ ...p, [f.key]: e.target.value }))} />
                      ) : (
                        <input type="text" dir="rtl" lang="he" maxLength={f.max} className={`${inputClass} !bg-surface`}
                          placeholder={f.placeholder} value={profileForm[f.key]}
                          onChange={e => setProfileForm(p => ({ ...p, [f.key]: e.target.value }))} />
                      )}
                    </label>
                  ))}
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-ink-500">In Hebrew, words about you are written as</span>
                    <select className={`${inputClass} !bg-surface`} value={profileForm.gender_he}
                      onChange={e => setProfileForm(p => ({ ...p, gender_he: e.target.value }))}>
                      <option value="">Masculine (e.g. מאומת)</option>
                      <option value="f">Feminine (e.g. מאומתת)</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Blog */}
              <div className="p-4 bg-paper rounded-2xl flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-sm font-medium text-ink-800">Blog</p>
                  <p className="text-xs text-ink-400 mt-0.5">Write articles in English and Hebrew. They appear on your page and in search.</p>
                </div>
                <Link to="/studio/blog" className="px-4 py-2 rounded-full text-sm font-semibold bg-brand-100 text-brand-700 hover:bg-brand-200 transition">
                  My blog
                </Link>
              </div>

              {/* Page address */}
              <div className="p-4 bg-paper rounded-2xl">
                <p className="text-sm font-medium text-ink-800 mb-1">Page address</p>
                <p className="text-xs text-ink-400 mb-3">If you change it, the old address keeps working and forwards to the new one.</p>
                <label className="flex flex-wrap items-center gap-1 text-sm">
                  <span className="text-ink-500 break-all" dir="ltr">{SITE_URL.replace(/^https?:\/\//, '')}/studios/</span>
                  <input type="text" dir="ltr" aria-label="Page address" spellCheck={false} autoCapitalize="none"
                    className={`${inputClass} !bg-surface flex-1 min-w-[10rem] !py-2`}
                    value={profileForm.slug} aria-invalid={!!slugError}
                    onChange={e => { setSlugError(''); setProfileForm(f => ({ ...f, slug: e.target.value })); }} />
                </label>
                {slugError && <p role="alert" className="text-rose-600 text-xs mt-2">{slugError}</p>}
                {studio?.slug && (
                  <p className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm">
                    <Link to={studioPath(studio, 'en')} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline">
                      View page <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <Link to={studioPath(studio, 'he')} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline">
                      View Hebrew page <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </p>
                )}
              </div>

              {/* Enquiry toggle */}
              <div className="flex items-center justify-between p-4 bg-paper rounded-2xl">
                <div className="pr-4">
                  <p className="text-sm font-medium text-ink-800">Accept custom time enquiries</p>
                  <p className="text-xs text-ink-400 mt-0.5">
                    {profileForm.accepts_enquiries
                      ? 'Users can send you enquiry messages from your studio page'
                      : 'Enquiry button is hidden on your public page'}
                  </p>
                </div>
                <Toggle
                  checked={profileForm.accepts_enquiries}
                  onChange={() => setProfileForm(f => ({ ...f, accepts_enquiries: !f.accepts_enquiries }))}
                />
              </div>

              {/* Page theme */}
              <div className="p-4 bg-paper rounded-2xl">
                <p className="text-sm font-medium text-ink-800 mb-1">Page Theme</p>
                <p className="text-xs text-ink-400 mb-3">The look of your public studio page</p>
                <div className="flex flex-wrap gap-2 mb-4" role="radiogroup" aria-label="Page style">
                  {[{ key: 'classic', label: 'FitFlex classic', swatch: 'bg-gradient-to-br from-brand-600 to-brand-400' },
                    { key: 'calm', label: PAGE_THEMES.calm.label.en, swatch: 'bg-gradient-to-br from-[#7e5c75] to-[#6f8f88]' }].map(o => (
                    <button key={o.key} type="button" role="radio" aria-checked={profileForm.page_theme === o.key}
                      onClick={() => setProfileForm(f => ({ ...f, page_theme: o.key }))}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition bg-surface
                        ${profileForm.page_theme === o.key ? 'border-ink-800' : 'border-transparent'}`}>
                      <span className={`w-4 h-4 rounded-full ${o.swatch}`} />
                      {o.label}
                    </button>
                  ))}
                </div>
                {profileForm.page_theme === 'calm' && (
                  <p className="text-xs text-ink-400">Your cover photo shows beside your name; the header colour below is only for the classic style.</p>
                )}
                {profileForm.page_theme !== 'calm' && <p className="text-xs text-ink-400 mb-2">Header colour</p>}
                <div className={`flex flex-wrap gap-2 ${profileForm.page_theme === 'calm' ? 'hidden' : ''}`}>
                  {COVER_COLORS.map(c => (
                    <button key={c.key} type="button"
                      onClick={() => setProfileForm(f => ({ ...f, cover_color: c.key }))}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition bg-surface
                        ${profileForm.cover_color === c.key ? 'border-ink-800' : 'border-transparent'}`}>
                      <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${c.from} ${c.to}`} />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cover photo */}
              <CoverPhotoUpload
                studioId={studioId}
                api={api}
                current={profileForm.cover_photo}
                onUploaded={url => setProfileForm(f => ({ ...f, cover_photo: url }))}
              />

              {/* Business hours */}
              <div className="p-4 bg-paper rounded-2xl">
                <p className="text-sm font-medium text-ink-800 mb-1 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-ink-400" /> Business Hours
                </p>
                <p className="text-xs text-ink-400 mb-3">Sets the time range shown on your appointment calendar</p>
                {hasHours(profileForm.opening_hours) ? (
                  <p className="text-sm text-ink-600">Set from your opening hours above (earliest opening to latest closing).</p>
                ) : (
                <div className="flex items-center gap-3">
                  <label className="flex flex-col gap-1 flex-1">
                    <span className="text-xs text-ink-500">Opens at</span>
                    <select className={`${inputClass} !bg-surface`}
                      value={profileForm.opening_hour}
                      onChange={e => setProfileForm(f => ({ ...f, opening_hour: Number(e.target.value) }))}>
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>{i === 0 ? '12:00 AM' : i < 12 ? `${i}:00 AM` : i === 12 ? '12:00 PM' : `${i - 12}:00 PM`}</option>
                      ))}
                    </select>
                  </label>
                  <span className="text-ink-400 mt-4">–</span>
                  <label className="flex flex-col gap-1 flex-1">
                    <span className="text-xs text-ink-500">Closes at</span>
                    <select className={`${inputClass} !bg-surface`}
                      value={profileForm.closing_hour}
                      onChange={e => setProfileForm(f => ({ ...f, closing_hour: Number(e.target.value) }))}>
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>{i === 0 ? '12:00 AM' : i < 12 ? `${i}:00 AM` : i === 12 ? '12:00 PM' : `${i - 12}:00 PM`}</option>
                      ))}
                    </select>
                  </label>
                </div>
                )}
              </div>

              <button type="submit" className="w-full bg-brand-500 text-white py-3 rounded-full font-semibold hover:bg-brand-600 transition shadow-pill">
                Save Profile
              </button>
            </form>
          </div>
        )}

        {/* ── Account tab ── */}
        {activeTab === 'account' && (
          <div className="bg-surface rounded-3xl shadow-card p-6">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h2 className="font-display font-bold text-lg text-ink-900">Account Info</h2>
              <span className="text-xs bg-ink-100 text-ink-500 font-medium px-2.5 py-0.5 rounded-full">Private</span>
            </div>
            <p className="text-sm text-ink-400 mb-5">This information is only visible to you.</p>
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-ink-500 mb-0.5">Studio name</p>
                <p className="font-medium text-ink-800">{studio?.name}</p>
              </div>
              <div>
                <p className="text-ink-500 mb-0.5">Email</p>
                <p className="font-medium text-ink-800">{studio?.email || '—'}</p>
                <p className="text-xs text-ink-400 mt-0.5">Email cannot be changed.</p>
              </div>
              <div>
                <p className="text-ink-500 mb-0.5">Verification status</p>
                <p className="font-medium text-ink-800">{studio?.verified ? 'Verified' : 'Not yet verified — contact admin'}</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Password tab ── */}
        {activeTab === 'password' && (
          <div className="bg-surface rounded-3xl shadow-card p-6">
            <h2 className="font-display font-bold text-lg text-ink-900 mb-5">Change Password</h2>
            <form onSubmit={changePassword} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">Current password</span>
                <input type="password" className={inputClass}
                  value={pwForm.currentPassword} onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">New password</span>
                <input type="password" className={inputClass}
                  value={pwForm.newPassword} onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink-700">Confirm new password</span>
                <input type="password" className={inputClass}
                  value={pwForm.confirm} onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))} />
              </label>
              <button type="submit" className="w-full bg-brand-500 text-white py-3 rounded-full font-semibold hover:bg-brand-600 transition shadow-pill">
                Update Password
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
