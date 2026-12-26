// src/pages/ForgotPassword.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthShell, { AuthNotice, inputClass } from '../components/AuthShell';
import { Button } from '../components/ui';
import { YogaArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

export default function ForgotPassword() {
  const { t } = useTranslation();
  usePageTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setMessage(''); setLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL.replace(/\/api$/, '');
      const res = await fetch(`${base}/auth/request-password-reset`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      setMessage(t('auth.resetSent'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      kicker={t('auth.passwordHelp')}
      title={t('auth.forgotTitle')}
      subtitle={t('auth.forgotSubtitle')}
      Art={YogaArt}
      footer={<><Link to="/login" className="text-brand-700 dark:text-brand-400 font-bold hover:underline">{t('auth.backToLogin')}</Link></>}
    >
      {message && <AuthNotice tone="success">{message}</AuthNotice>}
      {error && <AuthNotice>{error}</AuthNotice>}
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="forgot-email" className="block text-sm font-semibold text-ink-700 mb-1.5">{t('auth.email')}</label>
          <input id="forgot-email" type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <Button type="submit" disabled={loading} className="w-full mt-2">
          {loading ? t('auth.sending') : t('auth.sendResetLink')}
        </Button>
      </form>
    </AuthShell>
  );
}
