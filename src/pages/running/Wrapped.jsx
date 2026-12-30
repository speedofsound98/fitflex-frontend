// src/pages/running/Wrapped.jsx — /running/wrapped/:year: the member's year as a story video. Watch it, choose
// colours and scenes, let your own Claude write the lines, then make the file. All of it happens in the browser.
// What's in a video and how to change it: src/wrapped/README.md.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Copy, Download, ExternalLink, Pause, Play, Share2, Volume2, VolumeX } from 'lucide-react';
import authFetch from '../../utils/authFetch';
import { browserTz } from '../../utils/runFormat';
import { Button, EmptyState } from '../../components/ui';
import { BackLink, Panel, outlineBtn } from '../../components/running/RunUi';
import { RunArt } from '../home/Illustrations';
import { H, W, loadFonts, makeFilm } from '../../wrapped/engine';
import { renderMusic } from '../../wrapped/music';
import { LATEST, YEARS } from '../../wrapped/years';
import { buildPrompt, claudeLink, readStory } from '../../wrapped/story';
import running from '../../wrapped/sports/running';
import { runningFacts, runningWords } from '../../wrapped/sports/runningWords';

const SPORT = 'running';
const POSTER = 2;            // the still shown before it plays

function useSaved(key) {
  const [value, setValue] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } });
  const save = (patch) => setValue((v) => {
    const next = { ...v, ...patch };
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* full or blocked: it lasts for this visit */ }
    return next;
  });
  return [value, save];
}

// The preview starts silent, as browsers require; with the sound on, the picture follows the music's clock.
function Player({ film, tune, video, label }) {
  const { t } = useTranslation();
  const canvas = useRef(null), at = useRef(POSTER), bar = useRef(null);
  const [playing, setPlaying] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [sound, setSound] = useState(false);
  const [music, setMusic] = useState(null);         // { film, tune, buffer }
  const speaker = useRef(null);
  const toggleSound = () => {
    // Made inside the tap: phones allow sound only then.
    try { speaker.current ??= new AudioContext(); speaker.current.resume(); } catch { return; }
    setSound(s => !s);
  };
  useEffect(() => () => { speaker.current?.close(); speaker.current = null; }, []);
  useEffect(() => {
    if (!sound || !tune) return undefined;
    let live = true;
    renderMusic(film, tune).then(buffer => { if (live) setMusic({ film, tune, buffer }); }).catch(() => { if (live) setSound(false); });
    return () => { live = false; };
  }, [sound, film, tune]);
  const buffer = sound && tune && music?.film === film && music.tune === tune ? music.buffer : null;
  useEffect(() => {
    const ctx = canvas.current?.getContext?.('2d', { alpha: false });
    if (!ctx) return undefined;
    let id, last, source, clock;
    const show = () => { film.draw(ctx, at.current); if (bar.current) bar.current.value = String(at.current); };
    const frame = (now) => {
      if (source) at.current = (clock.from + Math.max(0, speaker.current.currentTime - clock.since)) % film.duration;
      else if (last !== undefined) at.current = (at.current + Math.min(0.1, (now - last) / 1000)) % film.duration;
      last = now;
      show();
      id = requestAnimationFrame(frame);
    };
    if (at.current >= film.duration) at.current = 0;
    if (playing && buffer && speaker.current) {
      source = speaker.current.createBufferSource();
      source.buffer = buffer; source.loop = true;
      source.connect(speaker.current.destination);
      source.start(0, at.current);
      clock = { from: at.current, since: speaker.current.currentTime };
    }
    if (playing) id = requestAnimationFrame(frame); else show();
    return () => { cancelAnimationFrame(id); source?.stop(); };
  }, [film, playing, buffer]);
  return (
    <div className="mx-auto w-full max-w-[20rem]">
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={label} onClick={() => setPlaying(p => !p)}
        className="block aspect-[9/16] w-full cursor-pointer rounded-2xl border-2 border-ink-900" />
      <div dir="ltr" className="mt-2 flex items-center gap-2">
        <button type="button" onClick={() => setPlaying(p => !p)} aria-label={t(playing ? 'running.wrapped.pause' : 'running.wrapped.play')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-900 hover:bg-ink-100">
          {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
        </button>
        <input ref={bar} type="range" min="0" max={film.duration - 0.01} step="0.01" defaultValue={POSTER} aria-label={t('running.wrapped.position')} className="min-w-0 flex-1 accent-ink-900"
          onChange={(e) => { at.current = Number(e.target.value); setPlaying(false); const ctx = canvas.current?.getContext?.('2d', { alpha: false }); if (ctx) film.draw(ctx, at.current); }} />
        {tune && (
          <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={t('running.wrapped.sound')} title={t('running.wrapped.sound')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-900 hover:bg-ink-100">
            {sound ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
          </button>
        )}
        <button type="button" onClick={video.download} disabled={video.state === 'making'} aria-label={t('running.wrapped.downloadVideo')} title={t('running.wrapped.downloadVideo')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-900 hover:bg-ink-100">
          {video.state === 'making'
            ? <span className="text-xs font-bold tabular-nums" aria-hidden="true">{Math.round(video.progress * 100)}%</span>
            : <Download className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

// The file, made once and shared by the preview's download button and the panel's "Make the video".
function useVideo({ film, tune, name }) {
  const [state, setState] = useState('idle');       // idle | making | ready | unsupported | failed
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState(null);           // { file, url, silent }
  const stop = useRef(null);
  // A change to the film makes the finished file old.
  useEffect(() => { setState('idle'); setFile(null); return () => stop.current?.abort(); }, [film, tune]);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  const save = (url) => {
    const link = document.createElement('a');
    link.href = url; link.download = name;
    document.body.append(link); link.click(); link.remove();
  };
  const make = async ({ andSave = false } = {}) => {
    setState('making'); setProgress(0);
    const control = new AbortController();
    stop.current = control;
    try {
      const { canExport, exportVideo } = await import('../../wrapped/exportVideo');
      if (!(await canExport())) { if (!control.signal.aborted) setState('unsupported'); return; }
      const { blob, silent } = await exportVideo(film, { tune, onProgress: p => { if (!control.signal.aborted) setProgress(p); }, signal: control.signal });
      if (control.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      setFile({ file: new File([blob], name, { type: 'video/mp4' }), url, silent });
      setState('ready');
      if (andSave) save(url);
    } catch (e) { if (e.name !== 'AbortError' && !control.signal.aborted) setState('failed'); }
  };
  const download = () => (file ? save(file.url) : make({ andSave: true }));
  const cancel = () => { stop.current?.abort(); setState('idle'); };
  return { state, progress, file, make, download, cancel };
}

// Making the file and getting it out: the phone's share sheet where there is one, a download everywhere.
function MakeVideo({ video, tune, name }) {
  const { t } = useTranslation();
  const { state, progress, file, make, cancel } = video;
  const share = () => navigator.share({ files: [file.file] }).catch(() => {});
  if (state === 'making') {
    return (
      <div className="space-y-2">
        <p role="status" className="text-sm font-semibold text-ink-900">{t('running.wrapped.making', { pct: Math.round(progress * 100) })}</p>
        <progress value={progress} max="1" className="h-3 w-full accent-ink-900" aria-label={t('running.wrapped.make')} />
        <button type="button" onClick={cancel} className={`${outlineBtn} min-h-11`}>{t('common.cancel')}</button>
      </div>
    );
  }
  if (state === 'ready') {
    const canShare = !!navigator.canShare?.({ files: [file.file] });
    return (
      <div className="space-y-3">
        <p role="status" className="text-sm font-semibold text-ink-900">{t('running.wrapped.ready')}</p>
        <div className="flex flex-wrap gap-3">
          {canShare && <Button onClick={share}><Share2 className="h-4 w-4" aria-hidden="true" /> {t('running.wrapped.share')}</Button>}
          <a href={file.url} download={name} className={`${outlineBtn} min-h-11`}><Download className="h-4 w-4" aria-hidden="true" /> {t('running.wrapped.download')}</a>
        </div>
        {(file.silent || !tune) && <p className="text-sm text-ink-600">{t(file.silent ? 'running.wrapped.noMusic' : 'running.wrapped.silent')}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Button onClick={() => make()}>{t('running.wrapped.make')}</Button>
      {state === 'unsupported' && <p role="alert" className="text-sm text-red-700">{t('running.wrapped.unsupported')}</p>}
      {state === 'failed' && <p role="alert" className="text-sm text-red-700">{t('running.wrapped.failed')}</p>}
    </div>
  );
}

function ClaudePart({ prompt, allowed, hasStory, onStory, onReset }) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState('');
  const [note, setNote] = useState(null);           // { bad, text }
  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setNote({ text: t('running.wrapped.claude.copied') }); } catch { setNote({ bad: true, text: t('running.wrapped.claude.copyFailed') }); }
  };
  const use = () => {
    const got = readStory(answer, allowed);
    if (!got) { setNote({ bad: true, text: t('running.wrapped.claude.unreadable') }); return; }
    onStory(got.story);
    setAnswer('');
    setNote({ text: got.dropped ? t('running.wrapped.claude.someDropped', { count: got.dropped }) : t('running.wrapped.claude.used') });
  };
  return (
    <Panel>
      <h3 className="text-lg font-bold text-ink-900">{t('running.wrapped.claude.title')}</h3>
      <p className="mt-1 max-w-prose text-sm text-ink-600">{t('running.wrapped.claude.body')}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <a href={claudeLink(prompt)} target="_blank" rel="noopener noreferrer" className={`${outlineBtn} min-h-11`}><ExternalLink className="h-4 w-4" aria-hidden="true" /> {t('running.wrapped.claude.open')}</a>
        <button type="button" onClick={copy} className={`${outlineBtn} min-h-11`}><Copy className="h-4 w-4" aria-hidden="true" /> {t('running.wrapped.claude.copy')}</button>
      </div>
      <details className="mt-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-ink-700">{t('running.wrapped.claude.see')}</summary>
        <pre dir="auto" className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-ink-50 p-3 text-xs text-ink-800">{prompt}</pre>
      </details>
      <label className="mt-2 block text-sm font-semibold text-ink-700">{t('running.wrapped.claude.paste')}
        <textarea dir="auto" rows={3} maxLength={10000} value={answer} onChange={e => setAnswer(e.target.value)}
          className="mt-1 w-full rounded-2xl border-2 border-ink-200 bg-surface px-4 py-2.5 text-base font-normal text-ink-900 focus:border-ink-900 focus:outline-none" />
      </label>
      {note && <p role={note.bad ? 'alert' : 'status'} className={`text-sm ${note.bad ? 'text-red-700' : 'text-ink-700'}`}>{note.text}</p>}
      <div className="mt-2 flex flex-wrap gap-3">
        <button type="button" onClick={use} disabled={!answer.trim()} className={`${outlineBtn} min-h-11`}>{t('running.wrapped.claude.use')}</button>
        {hasStory && <button type="button" onClick={() => { onReset(); setNote(null); }} className="min-h-11 text-sm font-bold text-ink-600 hover:underline">{t('running.wrapped.claude.reset')}</button>}
      </div>
    </Panel>
  );
}

export default function Wrapped() {
  const { t, i18n } = useTranslation();
  const { prefs } = useOutletContext();
  const params = useParams();
  const year = Number(params.year) || LATEST;
  const config = YEARS[year]?.sports[SPORT];
  const lang = i18n.language === 'he' ? 'he' : 'en', locale = lang === 'he' ? 'he-IL' : 'en-GB';
  const unit = prefs.unit;
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [fonts, setFonts] = useState('');
  const [saved, save] = useSaved(`wrapped:${year}:${SPORT}:${localStorage.getItem('userId') || ''}`);

  useEffect(() => {
    if (!config) { setState('missing'); return undefined; }
    let live = true;
    setState('loading');
    authFetch(`${import.meta.env.VITE_API_URL}/running/wrapped/${year}?tz=${encodeURIComponent(browserTz())}`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => { if (live) { setData(d); setState('ok'); } })
      .catch(() => { if (live) setState('error'); });
    return () => { live = false; };
  }, [year, config]);
  useEffect(() => { let live = true; loadFonts(lang).then(() => live && setFonts(lang)); return () => { live = false; }; }, [lang]);

  // Saved choices are checked against what exists now, so an old or edited value can't break the page.
  const look = config?.looks.includes(saved.look) ? saved.look : config?.looks[0];
  const hidden = useMemo(() => (Array.isArray(saved.hidden) ? saved.hidden : []), [saved.hidden]);
  const story = saved.story?.lang === lang ? saved.story : null;
  const possible = useMemo(() => (data?.runs && config ? config.scenes.filter(([id]) => running.scenes[id].when?.(data) ?? true) : []), [data, config]);
  const film = useMemo(() => {
    if (!possible.length || fonts !== lang) return null;
    const order = Array.isArray(story?.order) ? story.order : possible.map(([id]) => id);
    const rank = (id) => (id === 'open' ? -1 : id === 'close' ? 99 : order.includes(id) ? order.indexOf(id) : 50);
    const scenes = possible.filter(([id]) => !hidden.includes(id)).sort((a, b) => rank(a[0]) - rank(b[0]));
    return makeFilm({ sport: running, look, scenes, data, lang, words: runningWords(data, { t, locale, unit, lines: story?.lines || {} }) });
  }, [possible, hidden, story, look, data, lang, locale, unit, t, fonts]);

  const tune = saved.music === false ? null : running.music[look];
  const name = `fitflex-${SPORT}-${year}.mp4`;
  const video = useVideo({ film, tune, name });

  const back = <BackLink to="/running">{t('running.run.back')}</BackLink>;
  if (state === 'missing' || state === 'error' || (state === 'ok' && !data.runs)) {
    const key = state === 'ok' ? 'empty' : state;
    return (
      <div className="space-y-4">{back}
        <Panel><EmptyState Art={RunArt} title={t(`running.wrapped.${key}`, { year })} action={key === 'empty' ? <Button to="/running/log">{t('running.logFirst')}</Button> : null} /></Panel>
      </div>
    );
  }
  if (!film) return <div className="space-y-4">{back}<Panel className="h-96 animate-pulse" aria-busy="true" /></div>;

  const ids = possible.map(([id]) => id);
  const allowed = { scenes: ids, looks: config.looks };
  const prompt = buildPrompt({ facts: runningFacts(data, { unit }), ...allowed, lang, year, sport: SPORT });
  const useStory = (s) => save({
    story: { lang, lines: s.lines, order: s.order },
    ...(s.look ? { look: s.look } : {}),
    ...(s.order ? { hidden: ids.filter(id => !s.order.includes(id)) } : {}),
  });
  const toggle = (id) => save({ hidden: hidden.includes(id) ? hidden.filter(x => x !== id) : [...hidden, id] });

  return (
    <div className="space-y-5">
      {back}
      <h2 className="text-2xl font-bold text-ink-900">{t('running.wrapped.title', { year })}</h2>
      {!data.complete && <p className="!mt-1 text-sm text-ink-600">{t('running.wrapped.soFar', { year })}</p>}
      <div className="grid items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)]">
        <Player film={film} tune={tune} video={video} label={t('running.wrapped.aria', { year, count: data.runs })} />
        <div className="min-w-0 space-y-5">
          <Panel className="space-y-5">
            <MakeVideo video={video} tune={tune} name={name} />
            <fieldset>
              <legend className="text-sm font-semibold text-ink-700">{t('running.wrapped.colours')}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {config.looks.map(id => (
                  <button key={id} type="button" aria-pressed={look === id} onClick={() => save({ look: id })}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-3.5 text-sm font-bold text-ink-900 ${look === id ? 'border-ink-900' : 'border-ink-200 hover:border-ink-400'}`}>
                    <span className="flex overflow-hidden rounded-full border border-ink-900" aria-hidden="true">{running.looks[id].map((c, i) => <span key={i} className="h-4 w-2.5" style={{ background: c.bg }} />)}</span>
                    {t(`running.wrapped.looks.${id}`)}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="flex min-h-11 items-center gap-2.5 text-sm font-semibold text-ink-900">
              <input type="checkbox" checked={!!tune} onChange={() => save({ music: !tune })} className="h-5 w-5 accent-ink-900" /> {t('running.wrapped.withMusic')}
            </label>
            <fieldset>
              <legend className="text-sm font-semibold text-ink-700">{t('running.wrapped.scenesTitle')}</legend>
              <div className="mt-1 grid gap-x-4 sm:grid-cols-2">
                {ids.filter(id => id !== 'open' && id !== 'close').map(id => (
                  <label key={id} className="flex min-h-11 items-center gap-2.5 text-sm text-ink-900">
                    <input type="checkbox" checked={!hidden.includes(id)} onChange={() => toggle(id)} className="h-5 w-5 accent-ink-900" /> {t(`running.wrapped.scenes.${id}`)}
                  </label>
                ))}
              </div>
            </fieldset>
          </Panel>
          <ClaudePart prompt={prompt} allowed={allowed} hasStory={!!story} onStory={useStory} onReset={() => save({ story: null, hidden: [] })} />
        </div>
      </div>
    </div>
  );
}
