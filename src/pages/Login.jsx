// src/pages/Login.jsx
import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthShell, { AuthNotice, inputClass } from '../components/AuthShell';
import { Button } from '../components/ui';
import { RunArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';
import { safeNext } from '../utils/authFetch';
import { saveUserKinds } from '../utils/userKinds';

export default function Login() {
  const { t } = useTranslation();
  usePageTitle('Log in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const expired = params.get('expired') === '1';
  const next = safeNext(params.get('next'));

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('auth.loginFailed'));
      localStorage.setItem('userName', data.user.name || 'User');
      localStorage.setItem('userRole', data.user.role || 'user');
      localStorage.setItem('userId', data.user.id);
      if (data.token) localStorage.setItem('authToken', data.token);
      // the member's kinds of mover (private; an older server sends none)
      saveUserKinds(data.user.role !== 'studio' && Array.isArray(data.user.kinds) ? data.user.kinds : []);
      const dest = data.user.role === 'studio' ? '/studio' : '/dashboard';
      navigate(next || dest); // back to where a stale login sent them from
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      kicker={t('auth.welcomeBack')}
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      Art={RunArt}
      footer={<>{t('auth.newHere')} <Link to="/signup" className="text-brand-700 dark:text-brand-400 font-bold hover:underline">{t('auth.createAccount')}</Link></>}
    >
      {expired && !error && <AuthNotice tone="info">{t('auth.sessionExpired')}</AuthNotice>}
      {error && <AuthNotice>{error}</AuthNotice>}
      <form className="flex flex-col gap-4" onSubmit={handleLogin}>
        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold text-ink-700 mb-1.5">{t('auth.email')}</label>
          <input id="login-email" type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-semibold text-ink-700">{t('auth.password')}</label>
            <Link to="/forgot" className="text-sm text-brand-700 dark:text-brand-400 font-bold hover:underline">{t('auth.forgot')}</Link>
          </div>
          <input id="login-password" type="password" autoComplete="current-password" placeholder="••••••••" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <Button type="submit" disabled={loading} className="w-full mt-2">
          {loading ? t('auth.loggingIn') : t('auth.login')}
        </Button>
      </form>
    </AuthShell>
  );
}
