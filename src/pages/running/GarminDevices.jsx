// src/pages/running/GarminDevices.jsx — "Devices" card for /running.
// Driven entirely by GET /api/garmin/status capabilities, so the business provider can be
// switched on later with no UI rewrite:
//   connectMethod 'api_key'  → paste-a-key form (Personal API)
//   connectMethod 'redirect' → "Connect with Garmin" (OAuth, business)
//   capabilities.pull        → "Sync now"
// Also holds the FIT/GPX/TCX/zip drop zone, which every member can use (no Garmin account needed).
//
// Security: the API key lives only in this component's state until it is POSTed, the field is
// cleared right after, and it is never put in localStorage. All server text renders as React text.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Watch, RefreshCw, Upload, Link2, Unlink, KeyRound, AlertCircle, CheckCircle2, ChevronDown, ExternalLink, Loader2,
} from 'lucide-react';
import authFetch from '../../utils/authFetch';

const api = import.meta.env.VITE_API_URL;
const MAX_UPLOAD = 10 * 1024 * 1024;
const ACCEPT = '.fit,.gpx,.tcx,.zip';

async function readJson(res) {
  try { return await res.json(); } catch { return {}; }
}

function fmtDate(v, lng) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(lng, { year: 'numeric', month: 'short', day: 'numeric' });
}

function Notice({ kind, children }) {
  const Icon = kind === 'error' ? AlertCircle : CheckCircle2;
  const cls = kind === 'error' ? 'text-red-600 bg-red-50' : 'text-emerald-700 bg-emerald-50';
  return (
    <p className={`flex items-start gap-2 rounded-2xl px-3 py-2 text-sm ${cls}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

// ── Personal API key form + "how to create a key" helper ──────────────────────
function ApiKeyForm({ onConnected }) {
  const { t } = useTranslation();
  const [apiKey, setApiKey] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await authFetch(`${api}/garmin/personal/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim(), expiresAt: expiresAt || undefined }),
      });
      const body = await readJson(res);
      if (!res.ok) { setError(body.error || t('running.garmin.connectFailed', 'Could not connect. Please try again.')); return; }
      setApiKey(''); setExpiresAt('');
      onConnected();
    } catch {
      setError(t('running.garmin.network', 'Network error. Please try again.'));
    } finally {
      setApiKey(''); // never keep the key around after a submit, success or not
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <button type="button" onClick={() => setHelp(h => !h)}
        className="flex items-center gap-1 text-sm font-medium text-brand-500 hover:underline" aria-expanded={help}>
        <ChevronDown className={`w-4 h-4 transition-transform ${help ? 'rotate-180' : ''}`} aria-hidden="true" />
        {t('running.garmin.howToKey', 'How do I get an API key?')}
      </button>
      {help && (
        <ol className="list-decimal ps-5 space-y-1 text-sm text-ink-600">
          <li>
            {t('running.garmin.keyStep1', 'Open Garmin Connect on the web and sign in.')}{' '}
            <a href="https://connect.garmin.com/" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-brand-500 hover:underline">
              connect.garmin.com <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </li>
          <li>{t('running.garmin.keyStep2', 'Go to Settings → Personal API Token → Create Key.')}</li>
          <li>{t('running.garmin.keyStep3', 'Pick a lifetime (30, 90, 180 or 365 days). Garmin shows the key only once, so copy it now.')}</li>
          <li>{t('running.garmin.keyStep4', 'Paste it below with its expiry date. We store it encrypted and never show it again.')}</li>
        </ol>
      )}
      <label className="block">
        <span className="text-sm font-medium text-ink-700">{t('running.garmin.apiKey', 'Personal API key')}</span>
        <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} required
          autoComplete="off" spellCheck={false} maxLength={2048}
          className="mt-1 w-full rounded-2xl border border-ink-200 bg-surface px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-ink-700">{t('running.garmin.keyExpires', 'Key expires on (optional)')}</span>
        <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)}
          className="mt-1 w-full rounded-2xl border border-ink-200 bg-surface px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
      </label>
      {error && <Notice kind="error">{error}</Notice>}
      <button type="submit" disabled={busy || !apiKey.trim()}
        className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <KeyRound className="w-4 h-4" aria-hidden="true" />}
        {t('running.garmin.connect', 'Connect')}
      </button>
    </form>
  );
}

// ── One provider row ──────────────────────────────────────────────────────────
function ProviderRow({ p, onChange }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);

  const title = p.kind === 'personal'
    ? t('running.garmin.personalTitle', 'Garmin (Personal API)')
    : t('running.garmin.businessTitle', 'Garmin Connect');

  async function sync() {
    setBusy('sync'); setMsg(null);
    try {
      const res = await authFetch(`${api}/garmin/sync`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: p.kind }),
      });
      const body = await readJson(res);
      const r = body.results?.[0];
      if (!res.ok || r?.error) setMsg({ kind: 'error', text: r?.message || body.error || t('running.garmin.syncFailed', 'Sync failed.') });
      else setMsg({ kind: 'ok', text: t('running.garmin.synced', 'Synced: {{n}} new runs.', { n: r?.inserted ?? 0 }) });
    } catch {
      setMsg({ kind: 'error', text: t('running.garmin.network', 'Network error. Please try again.') });
    } finally {
      setBusy(''); onChange();
    }
  }

  async function disconnect() {
    if (!window.confirm(t('running.garmin.confirmDisconnect', 'Disconnect Garmin? Runs already imported stay.'))) return;
    setBusy('disconnect'); setMsg(null);
    try {
      const res = await authFetch(`${api}/garmin/${p.kind}/connect`, { method: 'DELETE' });
      if (!res.ok) setMsg({ kind: 'error', text: (await readJson(res)).error || t('running.garmin.disconnectFailed', 'Could not disconnect.') });
    } catch {
      setMsg({ kind: 'error', text: t('running.garmin.network', 'Network error. Please try again.') });
    } finally {
      setBusy(''); onChange();
    }
  }

  async function oauth() {
    setBusy('oauth'); setMsg(null);
    try {
      const res = await authFetch(`${api}/garmin/business/authorize`);
      const body = await readJson(res);
      // Only ever navigate to Garmin's own sign-in page over https.
      const url = typeof body.url === 'string' ? new URL(body.url) : null;
      if (res.ok && url && url.protocol === 'https:' && /(^|\.)garmin\.com$/.test(url.hostname)) {
        window.location.assign(url.toString());
        return;
      }
      setMsg({ kind: 'error', text: body.error || t('running.garmin.connectFailed', 'Could not connect. Please try again.') });
    } catch {
      setMsg({ kind: 'error', text: t('running.garmin.network', 'Network error. Please try again.') });
    }
    setBusy('');
  }

  const expires = fmtDate(p.expiresAt, i18n.language);
  const lastSync = fmtDate(p.lastSyncAt, i18n.language);

  return (
    <div className="rounded-2xl border border-ink-100 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-ink-900">{title}</p>
          <p className="text-sm text-ink-500">
            {p.connected
              ? [t('running.garmin.connected', 'Connected'),
                 expires && t('running.garmin.expires', 'expires {{date}}', { date: expires }),
                 lastSync && t('running.garmin.lastSync', 'last sync {{date}}', { date: lastSync })].filter(Boolean).join(' · ')
              : t('running.garmin.notConnected', 'Not connected')}
          </p>
        </div>
        {p.connected && (
          <div className="flex flex-wrap gap-2">
            {p.capabilities?.pull && (
              <button type="button" onClick={sync} disabled={!!busy || p.syncing}
                className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                <RefreshCw className={`w-4 h-4 ${busy === 'sync' || p.syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                {t('running.garmin.syncNow', 'Sync now')}
              </button>
            )}
            <button type="button" onClick={disconnect} disabled={!!busy}
              className="inline-flex items-center gap-2 rounded-full border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 disabled:opacity-50">
              <Unlink className="w-4 h-4" aria-hidden="true" />
              {t('running.garmin.disconnect', 'Disconnect')}
            </button>
          </div>
        )}
      </div>

      {p.lastError && <Notice kind="error">{p.lastError}</Notice>}
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {!p.connected && p.connectMethod === 'api_key' && <ApiKeyForm onConnected={onChange} />}
      {!p.connected && p.connectMethod === 'redirect' && (
        <button type="button" onClick={oauth} disabled={!!busy}
          className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          <Link2 className="w-4 h-4" aria-hidden="true" />
          {t('running.garmin.connectWithGarmin', 'Connect with Garmin')}
        </button>
      )}
    </div>
  );
}

// ── File / zip drop zone (all members) ────────────────────────────────────────
export function GarminImport({ onImported }) {
  const { t } = useTranslation();
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function send(file) {
    if (!file) return;
    setMsg(null);
    const ext = (file.name.match(/\.[^.]+$/)?.[0] || '').toLowerCase();
    if (!ACCEPT.split(',').includes(ext)) {
      setMsg({ kind: 'error', text: t('running.garmin.badType', 'Upload a .fit, .gpx, .tcx or .zip file.') }); return;
    }
    if (file.size > MAX_UPLOAD) {
      setMsg({ kind: 'error', text: t('running.garmin.tooBig', 'Files must be 10 MB or smaller.') }); return;
    }
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      const res = await authFetch(`${api}/running/import`, { method: 'POST', body: fd });
      const body = await readJson(res);
      if (!res.ok) { setMsg({ kind: 'error', text: body.error || t('running.garmin.importFailed', 'Import failed.') }); return; }
      setMsg({
        kind: 'ok',
        text: t('running.garmin.imported', 'Imported {{inserted}} runs ({{duplicates}} already here, {{skipped}} not runs).', {
          inserted: body.inserted ?? 0, duplicates: body.duplicates ?? 0, skipped: body.skipped ?? 0,
        }),
      });
      onImported?.(body);
    } catch {
      setMsg({ kind: 'error', text: t('running.garmin.network', 'Network error. Please try again.') });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="space-y-3">
      <div
        role="button" tabIndex={0}
        onClick={() => !busy && input.current?.click()}
        onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); input.current?.click(); } }}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); if (!busy) send(e.dataTransfer.files?.[0]); }}
        className={`flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed px-6 py-8 text-center cursor-pointer transition-colors ${drag ? 'border-brand-500 bg-brand-500/5' : 'border-ink-200 hover:border-brand-500'}`}
      >
        {busy ? <Loader2 className="w-6 h-6 animate-spin text-brand-500" aria-hidden="true" /> : <Upload className="w-6 h-6 text-brand-500" aria-hidden="true" />}
        <p className="font-medium text-ink-800">{t('running.garmin.dropTitle', 'Drop a .FIT, .GPX, .TCX or Garmin export .zip')}</p>
        <p className="text-sm text-ink-500">{t('running.garmin.dropHint', 'From Garmin Connect, or copied off your watch (GARMIN/Activity). Max 10 MB.')}</p>
        <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={e => send(e.target.files?.[0])} />
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
    </div>
  );
}

// ── The card ─────────────────────────────────────────────────────────────────
export default function GarminDevices({ onImported }) {
  const { t } = useTranslation();
  const [providers, setProviders] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`${api}/garmin/status`);
      const body = await readJson(res);
      if (res.ok) { setProviders(Array.isArray(body.providers) ? body.providers : []); setError(''); }
      else { setProviders([]); setError(res.status === 503 ? body.error || '' : ''); }
    } catch {
      setProviders([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <section className="bg-surface rounded-3xl shadow-card p-6 space-y-5">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink-900">
        <Watch className="w-5 h-5 text-brand-500" aria-hidden="true" />
        {t('running.garmin.devices', 'Devices')}
      </h2>

      {error && <Notice kind="error">{error}</Notice>}
      {providers === null && <Loader2 className="w-5 h-5 animate-spin text-ink-400" aria-label={t('running.garmin.loading', 'Loading')} />}
      {providers?.map(p => <ProviderRow key={p.kind} p={p} onChange={load} />)}

      <GarminImport onImported={onImported} />
    </section>
  );
}
