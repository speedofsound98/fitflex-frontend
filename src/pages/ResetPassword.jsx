// src/pages/ResetPassword.jsx
import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthShell, { AuthNotice, inputClass } from '../components/AuthShell';
import { Button } from '../components/ui';
import { YogaArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

export default function ResetPassword() {
  const { t } = useTranslation();
  usePageTitle('Reset password');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const isValidPassword = (p) => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(p);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setMessage('');
    if (password !== confirm) return setError(t('auth.pwNoMatch'));
    if (!isValidPassword(password)) return setError(t('auth.pwWeak'));
    setLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL.replace(/\/api$/, '');
      const res = await fetch(`${base}/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');
      setMessage(t('auth.resetSuccess'));
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      kicker={t('auth.passwordHelp')}
      title={t('auth.setNewTitle')}
      subtitle={t('auth.setNewSubtitle')}
      Art={YogaArt}
      footer={<><Link to="/login" className="text-brand-700 dark:text-brand-400 font-bold hover:underline">{t('auth.backToLogin')}</Link></>}
    >
      {message && <AuthNotice tone="success">{message}</AuthNotice>}
      {error && <AuthNotice>{error}</AuthNotice>}
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="reset-password" className="block text-sm font-semibold text-ink-700 mb-1.5">{t('auth.newPassword')}</label>
          <input id="reset-password" type="password" autoComplete="new-password" placeholder="••••••••" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="reset-confirm" className="block text-sm font-semibold text-ink-700 mb-1.5">{t('auth.confirmPassword')}</label>
          <input id="reset-confirm" type="password" autoComplete="new-password" placeholder="••••••••" className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </div>
        <Button type="submit" disabled={loading} className="w-full mt-2">
          {loading ? t('auth.resetting') : t('auth.resetPassword')}
        </Button>
      </form>
    </AuthShell>
  );
}
