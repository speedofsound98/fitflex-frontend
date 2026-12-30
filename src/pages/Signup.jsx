// src/pages/Signup.jsx
import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { User, Building2 } from 'lucide-react';
import AuthShell, { AuthNotice, inputClass } from '../components/AuthShell';
import KindChips from '../components/KindChips';
import { Button } from '../components/ui';
import { RunArt, YogaArt, ShiatsuArt, PilatesArt, LiftArt, PackArt, StudioArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';
import { saveUserKinds } from '../utils/userKinds';

// The scene beside the form: a studio front for studios, the member's first kind once they pick one.
const KIND_ART = { run: RunArt, yoga: YogaArt, shiatsu: ShiatsuArt, pilates: PilatesArt, lift: LiftArt };

export default function Signup() {
  const { t, i18n } = useTranslation();
  usePageTitle('Sign up');
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(searchParams.get('role') === 'studio' ? 'studio' : 'user');
  const [formData, setFormData] = useState({ name: '', email: '', password: '', location: '' });
  // "What kind of mover are you?" (members, optional)
  const [kinds, setKinds] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const isValidPassword = (password) => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidPassword(formData.password)) {
      setError(t('auth.pwInvalid'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const endpoint = role === 'user' ? '/signup/user' : '/signup/studio';
      const payload = role === 'user'
        ? { name: formData.name, email: formData.email, password: formData.password, ...(kinds.length ? { kinds } : {}) }
        : { name: formData.name, location: formData.location, email: formData.email, password: formData.password };
      const res = await fetch(`${import.meta.env.VITE_API_URL}${endpoint}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('auth.signupFailed'));
      localStorage.setItem('userName', data.user?.name || formData.name);
      localStorage.setItem('userRole', data.user?.role || role);
      localStorage.setItem('userId', data.user?.id);
      if (data.token) localStorage.setItem('authToken', data.token);
      // The server's copy if it has one; an older server ignores kinds, so keep the picks locally.
      saveUserKinds(role === 'user' ? (Array.isArray(data.user?.kinds) ? data.user.kinds : kinds) : []);
      navigate(role === 'studio' ? '/studio' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const roleTab = (value, label, Icon) => {
    const active = role === value;
    return (
      <button
        type="button"
        onClick={() => setRole(value)}
        aria-pressed={active}
        className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-bold transition-colors
          ${active ? 'bg-ink-900 text-cream border-ink-900' : 'bg-surface text-ink-700 border-ink-200 hover:border-ink-900'}`}
      >
        <Icon className="w-4 h-4" strokeWidth={2} aria-hidden="true" /> {label}
      </button>
    );
  };

  const Art = role === 'studio' ? StudioArt : (KIND_ART[kinds[0]] || PackArt);
  const label = 'block text-sm font-semibold text-ink-700 mb-1.5';

  return (
    <AuthShell
      kicker={t('auth.getStartedEyebrow')}
      title={t('auth.signupTitle')}
      subtitle={t('auth.signupSubtitle')}
      Art={Art}
      footer={<>{t('auth.haveAccount')} <Link to="/login" className="text-brand-700 dark:text-brand-400 font-bold hover:underline">{t('auth.login')}</Link></>}
    >
      {/* Role toggle */}
      <div className="flex gap-2 mb-6">
        {roleTab('user', t('auth.imMember'), User)}
        {roleTab('studio', t('auth.imStudio'), Building2)}
      </div>

      {error && <AuthNotice>{error}</AuthNotice>}

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="signup-name" className={label}>{role === 'user' ? t('auth.name') : t('auth.studioName')}</label>
          <input id="signup-name" type="text" autoComplete={role === 'user' ? 'name' : 'organization'} placeholder={role === 'user' ? t('auth.namePlaceholderUser') : t('auth.namePlaceholderStudio')} className={inputClass} value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
        </div>
        {role === 'studio' && (
          <div>
            <label htmlFor="signup-location" className={label}>{t('auth.location')}</label>
            <input id="signup-location" type="text" placeholder={t('auth.locationPlaceholder')} className={inputClass} value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
          </div>
        )}
        <div>
          <label htmlFor="signup-email" className={label}>{t('auth.email')}</label>
          <input id="signup-email" type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} className={inputClass} value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required />
        </div>
        <div>
          <label htmlFor="signup-password" className={label}>{t('auth.password')}</label>
          <input id="signup-password" type="password" autoComplete="new-password" aria-describedby="signup-password-hint" placeholder="••••••••" className={inputClass} value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} required />
          <p id="signup-password-hint" className="text-xs text-ink-500 mt-1.5">{t('auth.passwordHint')}</p>
        </div>
        {role === 'user' && (
          <section aria-labelledby="signup-kinds" className="border-t-2 border-ink-100 pt-5 mt-1">
            <h2 id="signup-kinds" className="text-base font-bold text-ink-900">{t('auth.kinds.question')}</h2>
            <p className="text-sm text-ink-600 mt-1 mb-3">{t('auth.kinds.signupHint')}</p>
            <KindChips value={kinds} onChange={setKinds} labelledBy="signup-kinds" />
          </section>
        )}
        <Button type="submit" disabled={loading} className="w-full mt-2">
          {loading ? t('auth.creatingAccount') : (role === 'user' ? t('auth.signupAsMember') : t('auth.signupAsStudio'))}
        </Button>
        <p className="text-center text-xs text-ink-600">{t('auth.privacyNote')} <Link to={i18n?.language?.startsWith('he') ? '/he/privacy' : '/privacy'} className="font-bold text-brand-700 hover:underline dark:text-brand-400">{t('footer.privacy')}</Link></p>
      </form>
    </AuthShell>
  );
}
