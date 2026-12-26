// src/pages/WorkoutPlan.jsx — upload a training plan (.xlsx/.csv), view it as a table or as week
// cards, edit cells and export it back. Colours inside the plan come from the member's own file.
import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Maximize2, Download, X, ChevronDown, ChevronRight, Loader2,
  FileSpreadsheet, Tag as TagIcon, CalendarDays, Activity, BarChart3,
  Palette, Pencil, AlertCircle,
} from 'lucide-react';
import Navbar from '../components/NavBar';
import { PageHeader, EmptyState, Button } from '../components/ui';
import { RunArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

// ── Constants ─────────────────────────────────────────────────────────────────
const DEFAULT_COL_WIDTH = 130;
const ROW_HEIGHTS = { compact: 28, normal: 36, tall: 52 };
const PHASE_STYLE = {
  Base:  { backgroundColor: '#d6e4f0', color: '#1a3a5c' },
  Build: { backgroundColor: '#d9ead3', color: '#1a4a1a' },
  Peak:  { backgroundColor: '#fce5cd', color: '#7f3000' },
  Taper: { backgroundColor: '#e8d5f5', color: '#4a1a6a' },
};

// Token hexes for JS/inline-style use (Tailwind classes can't reach here)
const INK_900 = '#15202b';
const BRAND_500 = '#e8702a';
const BRAND_700 = '#b24c17';

// Secondary actions: outlined pill. Toggles: ink when on.
const OUTLINE = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full border-2 border-ink-900 bg-surface text-sm font-bold text-ink-900 transition-colors hover:bg-paper';
const toggleCls = on => `px-3.5 py-1.5 text-sm font-bold rounded-full transition-colors ${on ? 'bg-ink-900 text-cream' : 'text-ink-600 hover:text-ink-900'}`;

// A phase or run-type label. Its colours come from the member's file, so it can't use the
// fixed-tone Tag; it borrows Tag's sticker outline instead.
function PlanChip({ style, className = '', children }) {
  return (
    <span className={`inline-flex items-center rounded-full border-[1.5px] border-ink-900 px-2.5 py-0.5 text-xs font-bold ${className}`} style={style}>
      {children}
    </span>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function cellStyle(cell) {
  if (!cell) return {};
  const s = {};
  if (cell.bg) s.backgroundColor = cell.bg;
  if (cell.fg) s.color = cell.fg;
  if (cell.bold) s.fontWeight = 'bold';
  return s;
}

function cellText(cell) { return cell?.v ?? ''; }

function isTrainingPlan(rows) {
  const flat = rows.flatMap(r => Array.from(r, c => c?.v || '')).join(' ').toLowerCase();
  return (flat.includes('week') || flat.includes('phase')) && flat.includes('run');
}

function dedupeMergedCells(rows) {
  return rows.map(row => {
    const out = [...row];
    for (let i = 1; i < out.length; i++) {
      if (out[i]?.v && out[i].v === out[i - 1]?.v) out[i] = { ...out[i], v: '' };
    }
    return out;
  });
}

function findHeaderRowIdx(rows) {
  let best = 0, bestCount = 0;
  rows.forEach((r, i) => {
    const distinct = new Set(r.map(c => c?.v?.trim()).filter(Boolean)).size;
    if (distinct > bestCount) { bestCount = distinct; best = i; }
  });
  return best;
}

function colIdx(headers, keywords) {
  return headers.findIndex(h =>
    keywords.some(k => (h?.v || '').toLowerCase().includes(k.toLowerCase()))
  );
}

// ── Spreadsheet View (editable, resizable) ────────────────────────────────────
function SpreadsheetView({ rows, colWidths, rowHeight, onCellEdit, onColResize }) {
  const { t } = useTranslation();
  const [editingCell, setEditingCell] = useState(null); // {row, col}
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef(null);
  const dragging = useRef(null);
  const colCount = Math.max(...rows.map(r => r.length), 1);
  const rh = ROW_HEIGHTS[rowHeight] || ROW_HEIGHTS.normal;
  const headerRowIdx = findHeaderRowIdx(rows);

  // ── Column resize ──
  function startResize(e, ci) {
    e.preventDefault();
    dragging.current = { ci, startX: e.clientX, startW: colWidths[ci] || DEFAULT_COL_WIDTH };
    function onMove(me) {
      if (!dragging.current) return;
      const newW = Math.max(60, dragging.current.startW + me.clientX - dragging.current.startX);
      onColResize(dragging.current.ci, newW);
    }
    function onUp() {
      dragging.current = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Cell editing ──
  function startEdit(ri, ci) {
    setEditingCell({ row: ri, col: ci });
    setEditValue(rows[ri]?.[ci]?.v ?? '');
  }
  function commitEdit() {
    if (!editingCell) return;
    onCellEdit(editingCell.row, editingCell.col, editValue);
    setEditingCell(null);
  }
  function handleKeyDown(e) {
    if (e.key === 'Enter') { e.preventDefault(); commitEdit(); }
    if (e.key === 'Escape') setEditingCell(null);
    if (e.key === 'Tab') { e.preventDefault(); commitEdit(); }
  }
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingCell]);

  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-ink-100 bg-surface" style={{ userSelect: 'none' }}>
      <table className="border-collapse text-sm" style={{ tableLayout: 'fixed', width: 'max-content' }}>
        <colgroup>
          {Array.from({ length: colCount }, (_, ci) => (
            <col key={ci} style={{ width: colWidths[ci] || DEFAULT_COL_WIDTH }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {Array.from({ length: colCount }, (_, ci) => {
              const cell = rows[headerRowIdx]?.[ci];
              return (
                <th key={ci} style={{
                  backgroundColor: cell?.bg || INK_900,
                  color: cell?.fg || '#ffffff',
                  fontWeight: 'bold',
                  height: rh,
                  position: 'relative',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  padding: '0 10px',
                  textAlign: 'start',
                  borderRight: '1px solid rgba(255,255,255,0.15)',
                  boxSizing: 'border-box',
                }}>
                  {cellText(cell)}
                  <div onMouseDown={e => startResize(e, ci)} style={{
                    position: 'absolute', right: 0, top: 0, bottom: 0, width: 6,
                    cursor: 'col-resize', zIndex: 1,
                  }} title={t('trainingPlan.dragResize')} />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => {
            if (ri === headerRowIdx) return null;
            if (!row.some(c => c?.v?.trim())) return null;
            return (
              <tr key={ri} className="border-t border-ink-50 bg-surface">
                {Array.from({ length: colCount }, (_, ci) => {
                  const cell = row[ci];
                  const isEditing = editingCell?.row === ri && editingCell?.col === ci;
                  return (
                    <td key={ci} style={{
                      ...cellStyle(cell),
                      height: rh,
                      padding: '0 10px',
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      borderRight: '1px solid #f0f0f0',
                      cursor: 'text',
                      position: 'relative',
                      boxSizing: 'border-box',
                    }} onClick={() => !isEditing && startEdit(ri, ci)}>
                      {isEditing ? (
                        <input ref={inputRef} value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onBlur={commitEdit} onKeyDown={handleKeyDown}
                          style={{
                            position: 'absolute', inset: 0, width: '100%', height: '100%',
                            padding: '0 10px', border: `2px solid ${BRAND_500}`, outline: 'none',
                            background: '#fff', color: '#1a1a1a', fontSize: 'inherit',
                            fontFamily: 'inherit', boxSizing: 'border-box', zIndex: 2,
                          }} />
                      ) : (
                        cellText(cell)
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Run type descriptions for the legend ─────────────────────────────────────
// Short run-type labels we can explain; the words are in trainingPlan.runTypes.*
const RUN_TYPE_GUIDE = new Set([
  'easy', 'e', 'long', 'l', 'tempo', 't', 'intervals', 'int', 'fartlek', 'hills',
  'recovery', 'rec', 'mp', 'hmp', 'race', 'r', 'strides', 'cross', 'rest',
]);

function getRunTypeGuide(label) {
  if (!label) return null;
  const key = label.toLowerCase().trim();
  return RUN_TYPE_GUIDE.has(key) ? key : null;
}

// ── Card View ─────────────────────────────────────────────────────────────────
function TrainingPlanView({ rows }) {
  const { t } = useTranslation();
  const headerIdx = findHeaderRowIdx(rows);
  const headers = rows[headerIdx] || [];
  const dataRows = rows.slice(headerIdx + 1).filter(r => r.some(c => c?.v?.trim()));

  // Hooks must run unconditionally (before any early return)
  const [activePhase, setActivePhase] = useState('');
  const [legendOpen, setLegendOpen] = useState(false);

  const C = {
    wk:     colIdx(headers, ['wk', 'week #']),
    date:   colIdx(headers, ['week of', 'date']),
    phase:  colIdx(headers, ['phase']),
    focus:  colIdx(headers, ['phase focus', 'focus', 'weekly goal']),
    r1km:   colIdx(headers, ['run 1\nkm', 'run 1 km', 'run1 km']),
    r1type: colIdx(headers, ['run 1 type', 'run 1\ntype']),
    r2km:   colIdx(headers, ['run 2\nkm', 'run 2 km']),
    r2type: colIdx(headers, ['run 2 type', 'run 2\ntype']),
    r3km:   colIdx(headers, ['run 3\nkm', 'run 3 km']),
    r3type: colIdx(headers, ['run 3 type', 'run 3\ntype']),
    total:  colIdx(headers, ['total\nkm', 'total km', 'total']),
  };

  const hasRuns = C.r1km !== -1 || C.r2km !== -1;
  if (!hasRuns) return null;

  const phases = [...new Set(dataRows.map(r => cellText(r[C.phase])).filter(Boolean))];
  const visible = activePhase ? dataRows.filter(r => cellText(r[C.phase]) === activePhase) : dataRows;
  const totalKm = dataRows.reduce((s, r) => s + (parseFloat(cellText(r[C.total])) || 0), 0);

  // Collect unique run types with their colors from actual data
  const runTypeMap = new Map(); // label → {bg, fg}
  dataRows.forEach(row => {
    [[C.r1km, C.r1type], [C.r2km, C.r2type], [C.r3km, C.r3type]].forEach(([kmIdx, typeIdx]) => {
      const type = cellText(row[typeIdx]);
      if (type && !runTypeMap.has(type)) {
        runTypeMap.set(type, {
          bg: row[typeIdx]?.bg || row[kmIdx]?.bg || null,
          fg: row[typeIdx]?.fg || row[kmIdx]?.fg || null,
        });
      }
    });
  });

  const READING_GUIDE = [
    { Icon: TagIcon, key: 'phase' },
    { Icon: CalendarDays, key: 'week' },
    { Icon: Activity, key: 'runs' },
    { Icon: BarChart3, key: 'total' },
    { Icon: Palette, key: 'colors' },
    { Icon: Pencil, key: 'editing' },
  ];
  const PHASE_KEYS = ['Base', 'Build', 'Peak', 'Taper'];

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-surface rounded-2xl border-2 border-ink-100 p-4">
          <p className="text-3xl font-bold text-ink-900 tabular-nums">{dataRows.length}</p>
          <p className="text-sm text-ink-600 mt-1">{t('trainingPlan.weeks')}</p>
        </div>
        <div className="bg-surface rounded-2xl border-2 border-ink-100 p-4">
          <p className="text-3xl font-bold text-ink-900 tabular-nums">{Math.round(totalKm)}</p>
          <p className="text-sm text-ink-600 mt-1">{t('trainingPlan.totalKm')}</p>
        </div>
        {phases.slice(0, 2).map(p => {
          const km = dataRows.filter(r => cellText(r[C.phase]) === p)
            .reduce((s, r) => s + (parseFloat(cellText(r[C.total])) || 0), 0);
          // Use first row's actual cell color for this phase if available
          const firstRow = dataRows.find(r => cellText(r[C.phase]) === p);
          const style = firstRow?.[C.phase]?.bg
            ? { backgroundColor: firstRow[C.phase].bg, color: firstRow[C.phase].fg || '#1a3a5c' }
            : PHASE_STYLE[p] || { backgroundColor: '#f3f4f6', color: '#374151' };
          return (
            <div key={p} className="rounded-2xl border-2 border-ink-900 p-4" style={style}>
              <p className="text-3xl font-bold tabular-nums">{Math.round(km)}</p>
              <p dir="auto" className="text-sm font-semibold mt-1">{t('trainingPlan.phaseKm', { phase: p })}</p>
            </div>
          );
        })}
      </div>

      {/* ── Guide & Legend toggle ── */}
      <div className="mb-5">
        <button
          type="button"
          onClick={() => setLegendOpen(o => !o)}
          aria-expanded={legendOpen}
          className={OUTLINE}
        >
          {legendOpen
            ? <ChevronDown className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            : <ChevronRight className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" />}
          {t('trainingPlan.guide')}
        </button>

        {legendOpen && (
          <div className="mt-3 bg-surface rounded-2xl border-2 border-ink-100 p-5 grid sm:grid-cols-2 gap-6">

            {/* Phases */}
            {phases.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-ink-900 mb-3">{t('trainingPlan.phases')}</h3>
                <div className="flex flex-col gap-2">
                  {phases.map(p => {
                    const firstRow = dataRows.find(r => cellText(r[C.phase]) === p);
                    const style = firstRow?.[C.phase]?.bg
                      ? { backgroundColor: firstRow[C.phase].bg, color: firstRow[C.phase].fg || '#1a3a5c' }
                      : PHASE_STYLE[p] || { backgroundColor: '#f3f4f6', color: '#374151' };
                    const km = dataRows.filter(r => cellText(r[C.phase]) === p)
                      .reduce((s, r) => s + (parseFloat(cellText(r[C.total])) || 0), 0);
                    const desc = PHASE_KEYS.includes(p)
                      ? t(`trainingPlan.phaseDesc.${p}`)
                      : t('trainingPlan.kmTotal', { km: Math.round(km) });
                    return (
                      <div key={p} className="flex items-center gap-3">
                        <PlanChip style={style} className="flex-shrink-0 min-w-[64px] justify-center"><bdi>{p}</bdi></PlanChip>
                        <span className="text-sm text-ink-600 flex-1">{desc}</span>
                        <span className="text-sm text-ink-900 font-bold tabular-nums">{t('trainingPlan.km', { km: Math.round(km) })}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Run types */}
            {runTypeMap.size > 0 && (
              <div>
                <h3 className="text-sm font-bold text-ink-900 mb-3">{t('trainingPlan.runTypesTitle')}</h3>
                <div className="flex flex-col gap-2">
                  {[...runTypeMap.entries()].map(([type, colors]) => {
                    const desc = getRunTypeGuide(type);
                    return (
                      <div key={type} className="flex items-start gap-3">
                        <PlanChip className="flex-shrink-0" style={{
                          backgroundColor: colors.bg || '#f3f4f6',
                          color: colors.fg || '#374151',
                        }}>
                          <bdi>{type}</bdi>
                        </PlanChip>
                        {desc
                          ? <span className="text-sm text-ink-600">{t(`trainingPlan.runTypes.${desc}`)}</span>
                          : <span className="text-sm text-ink-500 italic">{t('trainingPlan.noDesc')}</span>
                        }
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reading the cards guide */}
            <div className="sm:col-span-2 pt-4 border-t border-ink-100">
              <h3 className="text-sm font-bold text-ink-900 mb-3">{t('trainingPlan.readingTitle')}</h3>
              <div className="grid sm:grid-cols-3 gap-3 text-sm text-ink-600">
                {READING_GUIDE.map(({ Icon, key }) => (
                  <div key={key} className="flex gap-2 items-start">
                    <Icon className="w-4 h-4 text-ink-700 mt-0.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span><strong className="text-ink-900">{t(`trainingPlan.reading.${key}.title`)}</strong>: {t(`trainingPlan.reading.${key}.desc`)}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}
      </div>

      {phases.length > 1 && (
        <div className="flex gap-2 mb-5 flex-wrap" role="group" aria-label={t('trainingPlan.phases')}>
          <button type="button" onClick={() => setActivePhase('')} aria-pressed={!activePhase}
            className={`px-4 py-1.5 rounded-full text-sm font-bold border-2 transition-colors
              ${!activePhase ? 'bg-ink-900 text-cream border-ink-900' : 'bg-surface text-ink-700 border-ink-200 hover:border-ink-900'}`}>
            {t('trainingPlan.allWeeks')}
          </button>
          {phases.map(p => (
            <button type="button" key={p} onClick={() => setActivePhase(activePhase === p ? '' : p)} aria-pressed={activePhase === p}
              style={activePhase === p ? (PHASE_STYLE[p] || {}) : {}}
              className={`px-4 py-1.5 rounded-full text-sm font-bold border-2 transition-colors
                ${activePhase === p ? 'border-ink-900' : 'bg-surface text-ink-700 border-ink-200 hover:border-ink-900'}`}>
              <bdi>{p}</bdi>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {visible.map((row, i) => {
          const phase = cellText(row[C.phase]);
          const phaseStyle = (row[C.phase]?.bg
            ? { backgroundColor: row[C.phase].bg, color: row[C.phase].fg || '#1a3a5c' }
            : PHASE_STYLE[phase]) || {};
          const runs = [
            { km: row[C.r1km], type: row[C.r1type] },
            { km: row[C.r2km], type: row[C.r2type] },
            { km: row[C.r3km], type: row[C.r3type] },
          ].filter(r => cellText(r.km) || cellText(r.type));
          const totalCell = row[C.total];
          const totalVal = cellText(totalCell);

          return (
            <div key={i} className="bg-surface rounded-2xl border-2 border-ink-100 overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-3 border-b-2 border-ink-100 flex-wrap">
                {phase && <PlanChip style={phaseStyle}><bdi>{phase}</bdi></PlanChip>}
                {C.wk !== -1 && cellText(row[C.wk]) && <span className="font-bold text-ink-900 tabular-nums">{t('trainingPlan.week', { n: cellText(row[C.wk]) })}</span>}
                {C.date !== -1 && cellText(row[C.date]) && <span className="text-sm text-ink-500 tabular-nums"><bdi>{cellText(row[C.date])}</bdi></span>}
                {totalVal && totalVal !== '0' && (
                  <span className="ms-auto rounded-full px-2.5 py-0.5 text-base font-bold tabular-nums" style={totalCell?.bg ? cellStyle(totalCell) : { color: BRAND_700 }}>
                    {t('trainingPlan.km', { km: parseFloat(totalVal) || totalVal })}
                  </span>
                )}
              </div>
              <div className="px-5 py-3 flex flex-col gap-2">
                {C.focus !== -1 && cellText(row[C.focus]) && <p dir="auto" className="text-sm text-ink-600">{cellText(row[C.focus])}</p>}
                {runs.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {runs.map((run, j) => {
                      const km = cellText(run.km);
                      const type = cellText(run.type);
                      if (!km && !type) return null;
                      return (
                        <div key={j} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium border"
                          style={{
                            backgroundColor: run.km?.bg || run.type?.bg || '#f9fafb',
                            color: run.km?.fg || run.type?.fg || '#374151',
                            borderColor: run.km?.bg || run.type?.bg || '#e5e7eb',
                          }}>
                          {km && km !== '0' && <span className="font-bold tabular-nums">{t('trainingPlan.km', { km })}</span>}
                          {type && <bdi>{type}</bdi>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Shared toolbar component ───────────────────────────────────────────────────
function PlanToolbar({ isTP, viewMode, setViewMode, rowHeight, setRowHeight, onFullscreen, onExport, exporting, inFullscreen, onClose }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {isTP && (
        <div className="flex rounded-full bg-surface border-2 border-ink-200 p-1" role="group" aria-label={t('trainingPlan.view')}>
          <button type="button" onClick={() => setViewMode('table')} aria-pressed={viewMode === 'table'} className={toggleCls(viewMode === 'table')}>
            {t('trainingPlan.table')}
          </button>
          <button type="button" onClick={() => setViewMode('cards')} aria-pressed={viewMode === 'cards'} className={toggleCls(viewMode === 'cards')}>
            {t('trainingPlan.cards')}
          </button>
        </div>
      )}
      {viewMode === 'table' && (
        <select value={rowHeight} onChange={e => setRowHeight(e.target.value)} aria-label={t('trainingPlan.rowHeight')}
          className="px-3.5 py-2 rounded-full bg-surface text-sm text-ink-700 border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors">
          <option value="compact">{t('trainingPlan.compact')}</option>
          <option value="normal">{t('trainingPlan.normal')}</option>
          <option value="tall">{t('trainingPlan.tall')}</option>
        </select>
      )}
      {!inFullscreen && (
        <button type="button" onClick={onFullscreen} className={OUTLINE} title={t('trainingPlan.fullScreenHint')}>
          <Maximize2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('trainingPlan.fullScreen')}
        </button>
      )}
      <Button size="sm" arrow={false} onClick={onExport} disabled={exporting}>
        {exporting
          ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> {t('trainingPlan.exporting')}</>
          : <><Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('trainingPlan.export')}</>}
      </Button>
      {inFullscreen && (
        <Button size="sm" tone="dark" arrow={false} onClick={onClose}>
          <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('trainingPlan.close')}
        </Button>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function WorkoutPlan() {
  usePageTitle('My Training Plan');
  const { t } = useTranslation();
  const api = import.meta.env.VITE_API_URL;
  const fileInputRef = useRef();

  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [activeSheet, setActiveSheet] = useState(0);
  const [editedSheets, setEditedSheets] = useState(null);
  const [colWidths, setColWidths] = useState({});   // { [sheetIdx]: number[] }
  const [rowHeight, setRowHeight] = useState('normal');
  const [viewMode, setViewMode] = useState('table');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') setFullscreen(false); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  async function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true); setError('');
    setFileName(file.name.replace(/\.xlsx?$/i, ''));
    const form = new FormData();
    form.append('file', file);
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${api}/workout-plan/parse`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('trainingPlan.parseFailed'));
      const processed = data.sheets.map(s => ({ ...s, rows: dedupeMergedCells(s.rows) }));
      setEditedSheets(processed);
      setActiveSheet(0);
      setColWidths({});
      setViewMode('table');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleCellEdit(sheetIdx, row, col, value) {
    setEditedSheets(prev => prev.map((s, si) => si !== sheetIdx ? s : {
      ...s,
      rows: s.rows.map((r, ri) => ri !== row ? r : r.map((c, ci) => ci !== col ? c : { ...c, v: value })),
    }));
  }

  function handleColResize(sheetIdx, ci, width) {
    setColWidths(prev => {
      const arr = [...(prev[sheetIdx] || [])];
      arr[ci] = width;
      return { ...prev, [sheetIdx]: arr };
    });
  }

  async function handleExport() {
    if (!editedSheets) return;
    setExporting(true);
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${api}/workout-plan/export`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheets: editedSheets, fileName }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || t('trainingPlan.exportFailed'));
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${fileName || 'training-plan'}.xlsx`;
      a.click(); URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }

  const sheet = editedSheets?.[activeSheet];
  const isTP = sheet ? isTrainingPlan(sheet.rows) : false;

  function renderViewer() {
    if (!sheet) return null;
    if (viewMode === 'cards' && isTP) {
      const cardResult = <TrainingPlanView rows={sheet.rows} />;
      return cardResult || (
        <SpreadsheetView rows={sheet.rows} colWidths={colWidths[activeSheet] || []}
          rowHeight={rowHeight}
          onCellEdit={(r, c, v) => handleCellEdit(activeSheet, r, c, v)}
          onColResize={(ci, w) => handleColResize(activeSheet, ci, w)} />
      );
    }
    return (
      <SpreadsheetView rows={sheet.rows} colWidths={colWidths[activeSheet] || []}
        rowHeight={rowHeight}
        onCellEdit={(r, c, v) => handleCellEdit(activeSheet, r, c, v)}
        onColResize={(ci, w) => handleColResize(activeSheet, ci, w)} />
    );
  }

  const sheetTabs = editedSheets?.length > 1 ? (
    <div className="flex gap-2 flex-wrap" role="group" aria-label={t('trainingPlan.sheets')}>
      {editedSheets.map((s, i) => (
        <button type="button" key={i} onClick={() => setActiveSheet(i)} aria-pressed={activeSheet === i}
          className={`px-4 py-1.5 rounded-full text-sm font-bold border-2 transition-colors
            ${activeSheet === i ? 'bg-ink-900 text-cream border-ink-900' : 'bg-surface text-ink-700 border-ink-200 hover:border-ink-900'}`}>
          <bdi>{s.name}</bdi>
        </button>
      ))}
    </div>
  ) : null;

  return (
    <>
      {/* ── Fullscreen overlay ── */}
      {fullscreen && editedSheets && (
        <div role="dialog" aria-label={fileName || t('trainingPlan.title')}
          style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'var(--color-paper)', overflowY: 'auto' }}>
          <div style={{ padding: '16px 20px' }}>
            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <span dir="auto" className="font-bold text-ink-900 text-sm truncate max-w-xs">
                {fileName}{editedSheets.length > 1 ? ` · ${sheet?.name}` : ''}
              </span>
              <div className="ms-auto">
                <PlanToolbar isTP={isTP} viewMode={viewMode} setViewMode={setViewMode}
                  rowHeight={rowHeight} setRowHeight={setRowHeight}
                  onExport={handleExport} exporting={exporting}
                  inFullscreen onClose={() => setFullscreen(false)} />
              </div>
            </div>
            {sheetTabs && <div className="mb-4">{sheetTabs}</div>}
            {renderViewer()}
          </div>
        </div>
      )}

      {/* ── Normal page ── */}
      <div className="min-h-screen bg-paper">
        <Navbar />
        <main className="pt-28 pb-16 px-4 max-w-5xl mx-auto">

          <PageHeader title={t('trainingPlan.title')} sub={t('trainingPlan.sub')} />

          {/* Upload zone: the whole box opens the file picker, the button is there for keyboards */}
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFile} />
          {editedSheets ? (
            <div onClick={() => fileInputRef.current?.click()}
              className="mb-8 flex items-center gap-4 flex-wrap rounded-2xl border-2 border-dashed border-ink-300 bg-surface px-5 py-4 cursor-pointer transition-colors hover:border-ink-900">
              {uploading
                ? <Loader2 className="w-6 h-6 animate-spin text-ink-700" aria-hidden="true" />
                : <FileSpreadsheet className="w-6 h-6 text-ink-700" strokeWidth={1.75} aria-hidden="true" />}
              <div className="flex-1 min-w-0">
                <p className="font-bold text-ink-900">{uploading ? t('trainingPlan.parsing') : t('trainingPlan.uploadDifferent')}</p>
                <p className="text-sm text-ink-500">{t('trainingPlan.fileHint')}</p>
              </div>
              <button type="button" disabled={uploading} className={`${OUTLINE} disabled:opacity-50`}>
                {uploading ? t('common.loading') : t('trainingPlan.chooseFile')}
              </button>
            </div>
          ) : (
            <div onClick={() => fileInputRef.current?.click()}
              className="mb-8 rounded-2xl border-2 border-dashed border-ink-300 bg-surface px-4 cursor-pointer transition-colors hover:border-ink-900">
              <EmptyState Art={RunArt}
                title={uploading ? t('trainingPlan.parsing') : t('trainingPlan.emptyTitle')}
                body={t('trainingPlan.emptyBody')}
                action={(
                  <>
                    <Button arrow={false} disabled={uploading}>
                      {uploading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                      {uploading ? t('common.loading') : t('trainingPlan.chooseFile')}
                    </Button>
                    <p className="mt-3 text-sm text-ink-500">{t('trainingPlan.fileHint')}</p>
                  </>
                )} />
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-center gap-2 bg-rose-50 text-rose-700 rounded-2xl p-4 text-sm mb-6">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> {error}
            </div>
          )}

          {editedSheets && (
            <>
              {/* Header: file name + sheet tabs + toolbar */}
              <div className="flex items-start justify-between mb-4 flex-wrap gap-3">
                <div className="flex flex-col gap-2">
                  <h2 dir="auto" className="text-lg font-bold text-ink-900 flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-ink-700 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {fileName}
                  </h2>
                  {sheetTabs}
                </div>
                <PlanToolbar isTP={isTP} viewMode={viewMode} setViewMode={setViewMode}
                  rowHeight={rowHeight} setRowHeight={setRowHeight}
                  onFullscreen={() => setFullscreen(true)}
                  onExport={handleExport} exporting={exporting}
                  inFullscreen={false} />
              </div>

              {viewMode === 'table' && (
                <p className="text-sm text-ink-500 mb-3">
                  {t('trainingPlan.tableHint')}
                </p>
              )}

              {renderViewer()}
            </>
          )}
        </main>
      </div>
    </>
  );
}
