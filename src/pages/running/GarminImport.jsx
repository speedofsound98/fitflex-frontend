// src/pages/running/GarminImport.jsx — drop zone for .fit/.gpx/.tcx files and Garmin export zips.
//
// Big exports don't fit the server's 10 MB request cap, so zips are opened here in the browser
// (fflate), including the zips Garmin nests inside its bulk export, and the track files are
// uploaded to POST /api/running/import/batch in batches of ≤ 10 MB and ≤ 50 files. The server
// re-validates and re-parses everything; nothing here is trusted. Progress shows files done /
// total, new runs, duplicates and distance in the member's unit.
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, Loader2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { unzip, unzipSync } from 'fflate';
import authFetch from '../../utils/authFetch';
import { formatDistance, browserTz } from '../../utils/runFormat';
import GarminExportHelp from './GarminExportHelp';
import { isActivityFit } from '../../utils/fitFile';
import { RUN } from '../../components/running/RunUi';

const api = import.meta.env.VITE_API_URL;
const BATCH_BYTES = 10 * 1024 * 1024 - 128 * 1024; // leave room for multipart overhead
const BATCH_FILES = 50;
const MAX_FILE = 10 * 1024 * 1024;
const READ_BYTES = 40 * 1024 * 1024;               // how much is unpacked and looked at in one go
const READ_FILES = 500;
const MAX_ENTRIES = 20000;
const TRACK_RE = /\.(fit|gpx|tcx)$/i;
const ZIP_RE = /\.zip$/i;
const ACCEPT = '.fit,.gpx,.tcx,.zip';

const baseName = (n) => String(n).split(/[\\/]/).pop().slice(0, 120) || 'activity';

// Lists the track files (and, one level deep, nested zips) in a zip without inflating anything.
function listZip(bytes) {
  const tracks = [], zips = [];
  unzipSync(bytes, {
    filter(f) {
      if (f.name.endsWith('/')) return false;
      if (TRACK_RE.test(f.name) && tracks.length < MAX_ENTRIES) tracks.push({ name: f.name, size: f.originalSize });
      else if (ZIP_RE.test(f.name)) zips.push(f.name);
      return false;
    },
  });
  return { tracks, zips };
}

// Inflates only the named entries. Async (worker-backed) with a sync fallback.
function extract(bytes, names) {
  const want = new Set(names);
  const opts = { filter: (f) => want.has(f.name) };
  return new Promise((resolve) => {
    try {
      unzip(bytes, opts, (err, out) => resolve(err ? unzipSync(bytes, opts) : out));
    } catch {
      resolve(unzipSync(bytes, opts));
    }
  });
}

const readFile = (file) => file.arrayBuffer().then((b) => new Uint8Array(b));

// Picked files → sources: { kind: 'files', items: [{ name, size, file }] } or
// { kind: 'zip', label, load: () => Promise<Uint8Array>, items: [{ name, size }] }.
async function planSources(files) {
  const loose = [];
  const sources = [];
  let unreadable = 0;
  for (const file of files) {
    if (TRACK_RE.test(file.name)) { loose.push({ name: file.name, size: file.size, file }); continue; }
    if (!ZIP_RE.test(file.name)) { unreadable++; continue; }
    try {
      const bytes = await readFile(file);
      const { tracks, zips } = listZip(bytes);
      if (tracks.length) sources.push({ kind: 'zip', label: file.name, load: () => readFile(file), items: tracks });
      // Garmin's bulk export keeps the FIT files in inner zips: open those too (one level).
      for (const inner of zips) {
        const innerBytes = (await extract(bytes, [inner]))[inner];
        if (!innerBytes) continue;
        const listed = listZip(innerBytes).tracks;
        if (listed.length) {
          sources.push({
            kind: 'zip', label: inner, items: listed,
            load: async () => (await extract(await readFile(file), [inner]))[inner],
          });
        }
      }
    } catch {
      unreadable++;
    }
  }
  if (loose.length) sources.unshift({ kind: 'files', items: loose });
  return { sources, unreadable };
}

function batchesOf(items, maxFiles = BATCH_FILES, maxBytes = BATCH_BYTES) {
  const out = [];
  let cur = [], bytes = 0;
  for (const it of items) {
    if (cur.length && (cur.length >= maxFiles || bytes + it.size > maxBytes)) { out.push(cur); cur = []; bytes = 0; }
    cur.push(it); bytes += it.size;
  }
  if (cur.length) out.push(cur);
  return out;
}

export default function GarminImport({ unit = 'km', onImported }) {
  const { t } = useTranslation();
  const input = useRef(null);
  const cancelled = useRef(false);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  async function upload(batch) {
    const fd = new FormData();
    fd.append('tz', browserTz());
    for (const it of batch) fd.append('files', new Blob([it.data]), baseName(it.name));
    const res = await authFetch(`${api}/running/import/batch`, { method: 'POST', body: fd });
    let body = {};
    try { body = await res.json(); } catch { /* not JSON */ }
    return { res, body };
  }

  // Uploads one batch and adds the server's counts to `p`. Being signed out or over the limit stops the import.
  async function send(batch, p) {
    const { res, body } = await upload(batch);
    if (res.status === 401 || res.status === 429) {
      setError(body.error || t('running.garmin.importFailed', 'Import failed.'));
      cancelled.current = true;
      return;
    }
    if (res.ok) {
      p.inserted += body.inserted || 0;
      p.duplicates += body.duplicates || 0;
      p.upgraded += body.upgraded || 0;
      p.skipped += body.skipped || 0;
      p.failed += body.failed_files || 0;
      p.distance_m += body.distance_m || 0;
    } else {
      p.failed += batch.length;
    }
    p.done += batch.length;
  }

  async function run(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length || busy) return;
    cancelled.current = false;
    setBusy(true); setError('');
    const p = { phase: 'reading', total: 0, done: 0, inserted: 0, upgraded: 0, duplicates: 0, skipped: 0, failed: 0, distance_m: 0 };
    setProgress({ ...p });
    try {
      const { sources, unreadable } = await planSources(files);
      p.failed += unreadable;
      p.total = sources.reduce((n, s) => n + s.items.length, 0) + unreadable;
      p.done = unreadable;
      p.phase = 'uploading';
      setProgress({ ...p });

      for (const src of sources) {
        if (cancelled.current) break;
        // Files over 10 MB can't be sent at all.
        const tooBig = src.items.filter((it) => it.size > MAX_FILE);
        p.failed += tooBig.length; p.done += tooBig.length;
        const ok = src.items.filter((it) => it.size <= MAX_FILE);
        const zipBytes = src.kind === 'zip' ? await src.load() : null;

        // Unpack a part, keep only recorded activities (see isActivityFit), and send those in full batches.
        let waiting = [];
        const parts = batchesOf(ok, READ_FILES, READ_BYTES);
        for (const [i, part] of parts.entries()) {
          if (cancelled.current) break;
          const data = zipBytes ? await extract(zipBytes, part.map((it) => it.name)) : null;
          for (const it of part) {
            const d = zipBytes ? data[it.name] : await readFile(it.file);
            if (!d) { p.failed++; p.done++; } else if (/\.fit$/i.test(it.name) && !isActivityFit(d)) { p.skipped++; p.done++; } else waiting.push({ ...it, data: d });
          }
          setProgress({ ...p });
          const batches = batchesOf(waiting);
          // The last batch may still have room: it waits for the next part.
          waiting = i < parts.length - 1 ? batches.pop() || [] : [];
          for (const batch of batches) {
            if (cancelled.current) break;
            await send(batch, p);
            setProgress({ ...p });
          }
        }
      }
      p.phase = cancelled.current ? 'stopped' : 'done';
      setProgress({ ...p });
      if (p.inserted || p.upgraded) onImported?.();
    } catch {
      setError(t('running.garmin.network', 'Network error. Please try again.'));
      setProgress((x) => (x ? { ...x, phase: 'stopped' } : x));
      if (p.inserted || p.upgraded) onImported?.();
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  const pct = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="space-y-3">
      <div
        role="button" tabIndex={0} aria-disabled={busy}
        onClick={() => !busy && input.current?.click()}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); run(e.dataTransfer.files); }}
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${busy ? 'cursor-wait' : 'cursor-pointer'} ${drag ? 'border-ink-900 bg-ink-50' : 'border-ink-300 hover:border-ink-900'}`}
      >
        {busy ? <Loader2 className="w-6 h-6 animate-spin text-ink-700" aria-hidden="true" /> : <Upload className="w-6 h-6 text-ink-700" strokeWidth={1.75} aria-hidden="true" />}
        <p className="font-bold text-ink-900">{t('running.garmin.dropTitle', 'Drop .FIT, .GPX, .TCX files or your Garmin export .zip')}</p>
        <p className="text-sm text-ink-600">{t('running.garmin.dropHint', 'From Garmin Connect, your full Garmin data export, or copied off your watch (GARMIN/Activity).')}</p>
        <input ref={input} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => run(e.target.files)} />
      </div>

      <GarminExportHelp />

      {progress && (
        <div className="rounded-2xl border-2 border-ink-100 p-4 space-y-2" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-bold text-ink-900 tabular-nums">
              {progress.phase === 'reading'
                ? t('running.garmin.reading', 'Reading files…')
                : t('running.garmin.progress', '{{done}} of {{total}} files', { done: progress.done, total: progress.total })}
            </span>
            {busy && (
              <button type="button" onClick={() => { cancelled.current = true; }}
                className="inline-flex items-center gap-1 font-bold text-ink-600 hover:text-ink-900">
                <X className="w-4 h-4" aria-hidden="true" /> {t('running.garmin.stop', 'Stop')}
              </button>
            )}
          </div>
          <div className="h-3 rounded-full border-2 border-ink-900 bg-surface overflow-hidden">
            <div className="h-full transition-all" style={{ width: `${pct}%`, background: RUN.bg }} />
          </div>
          <p className="text-sm text-ink-700 tabular-nums">
            {t('running.garmin.progressStats', '{{inserted}} new runs ({{distance}}) · {{upgraded}} updated with more data · {{duplicates}} already here · {{skipped}} not runs · {{failed}} unreadable', {
              inserted: progress.inserted, upgraded: progress.upgraded, duplicates: progress.duplicates, skipped: progress.skipped,
              failed: progress.failed, distance: formatDistance(progress.distance_m, unit),
            })}
          </p>
          {progress.phase === 'done' && (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> {t('running.garmin.importDone', 'Import finished.')}
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="flex items-start gap-2 rounded-2xl px-3 py-2 text-sm text-red-700 bg-red-50" role="alert">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" /> <span>{error}</span>
        </p>
      )}
    </div>
  );
}
