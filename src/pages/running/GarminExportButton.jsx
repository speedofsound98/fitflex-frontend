// src/pages/running/GarminExportButton.jsx — "Export GPX for watch" on a saved route.
// Downloads GET /api/running/routes/:id/export.gpx (owner-scoped). The user then imports it in
// Garmin Connect → Courses → Import, which syncs it to the watch. Once the business Courses API
// is on, a "Send to watch" button driven by capabilities.courses can sit next to this one.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Loader2 } from 'lucide-react';
import authFetch from '../../utils/authFetch';

const api = import.meta.env.VITE_API_URL;

export default function GarminExportButton({ routeId, routeName, className = '' }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    const id = Number(routeId);
    if (!Number.isInteger(id) || id <= 0) return;
    setBusy(true); setError('');
    try {
      const res = await authFetch(`${api}/running/routes/${id}/export.gpx`);
      if (!res.ok) { setError(t('running.garmin.exportFailed', 'Could not export this route.')); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${String(routeName || `route-${id}`).replace(/[^\w.-]+/g, '_').slice(0, 60) || `route-${id}`}.gpx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(t('running.garmin.network', 'Network error. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={download} disabled={busy}
        title={t('running.garmin.exportHint', 'Then in Garmin Connect: Courses → Import')}
        className={`inline-flex items-center gap-2 rounded-full border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 hover:border-brand-500 disabled:opacity-50 ${className}`}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
        {t('running.garmin.exportGpx', 'Export GPX for watch')}
      </button>
      {error && <span className="text-xs text-red-600" role="alert">{error}</span>}
    </span>
  );
}
