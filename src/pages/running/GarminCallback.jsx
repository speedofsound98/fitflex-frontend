// src/pages/running/GarminCallback.jsx — redirect_uri for "Connect with Garmin" (/running/devices/callback).
// Garmin sends the browser here with ?code&state. We strip them from the address bar at once (so they
// don't linger in history or leak via Referer), POST them with the Bearer token to
// /api/garmin/business/callback (the server checks the state is this user's, unexpired and unused),
// then return to /running/devices. The POST runs once even under StrictMode: the state is single use.
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, AlertCircle } from 'lucide-react';
import authFetch from '../../utils/authFetch';

const api = import.meta.env.VITE_API_URL;

export default function GarminCallback() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const denied = params.get('error');
    window.history.replaceState(null, '', window.location.pathname);

    if (denied || !code || !state) {
      setError(t('running.garmin.callbackDenied', 'Garmin sign-in was cancelled or did not complete.'));
      return;
    }
    (async () => {
      try {
        const res = await authFetch(`${api}/garmin/business/callback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, state }),
        });
        if (res.ok) { navigate('/running/devices', { replace: true }); return; }
        let body = {};
        try { body = await res.json(); } catch { /* not JSON */ }
        setError(body.error || t('running.garmin.connectFailed', 'Could not connect. Please try again.'));
      } catch {
        setError(t('running.garmin.network', 'Network error. Please try again.'));
      }
    })();
  }, [navigate, t]);

  return (
    <section className="bg-surface rounded-3xl shadow-card p-6 space-y-4">
      {error ? (
        <>
          <p className="flex items-start gap-2 rounded-2xl px-3 py-2 text-sm text-red-600 bg-red-50" role="alert">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" /> <span>{error}</span>
          </p>
          <Link to="/running/devices" className="inline-flex rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white">
            {t('running.garmin.backToDevices', 'Back to Devices')}
          </Link>
        </>
      ) : (
        <p className="flex items-center gap-2 text-ink-700">
          <Loader2 className="w-5 h-5 animate-spin text-brand-500" aria-hidden="true" />
          {t('running.garmin.finishing', 'Finishing Garmin sign-in…')}
        </p>
      )}
    </section>
  );
}
