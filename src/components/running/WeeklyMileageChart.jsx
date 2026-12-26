// src/components/running/WeeklyMileageChart.jsx
// Strava-style weekly distance bars. One series, so no legend box: past weeks are
// neutral context and the current week is the brand accent + a direct label.
// Colours were checked with the dataviz validator (light #fff / dark #1a222c surfaces).
import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Table2, BarChart3 } from 'lucide-react';
import { toUnit, formatDistance, formatDuration, weekLabel } from '../../utils/runFormat';

const PAST = '#8494a4';     // neutral context bars (same hex reads on both surfaces)
const CURRENT = '#e8702a';  // brand-500
const H = 220;
const PAD = { top: 26, right: 8, bottom: 26, left: 36 };

// A Monday-start week belongs to the month holding most of its days, i.e. its Thursday's
// month (the ISO-8601 rule): the week of Nov 30 to Dec 6 counts as December.
function weekMonth(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + 3);
  return { key: `${d.getFullYear()}-${d.getMonth()}`, date: d };
}

// Consecutive weeks of the same month → one axis label centered under them.
function monthGroups(weekly, locale) {
  const groups = [];
  weekly.forEach((w, i) => {
    const { key, date } = weekMonth(w.week_start);
    const g = groups[groups.length - 1];
    if (g && g.key === key) g.end = i;
    else groups.push({ key, start: i, end: i, label: date.toLocaleDateString(locale, { month: 'short' }).toLocaleUpperCase(locale) });
  });
  return groups;
}

// Round the axis max up to a "nice" number so gridlines land on whole values.
function niceMax(v) {
  if (v <= 0) return 10;
  const mag = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find(s => s * mag >= v / 1) * mag;
  return step;
}

// A bar with 4px rounded top corners, square at the baseline.
function barPath(x, y, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export default function WeeklyMileageChart({ weekly = [], unit = 'km', goalKm = null }) {
  const { t, i18n } = useTranslation();
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0); // measured; nothing renders until known
  const [hover, setHover] = useState(null);
  const [showTable, setShowTable] = useState(false);
  const locale = i18n.language === 'he' ? 'he-IL' : 'en-US';

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    setWidth(Math.max(280, el.clientWidth));
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [showTable]); // the chart div remounts when toggling back from the table

  const values = weekly.map(w => toUnit(w.distance_m, unit));
  const goal = goalKm ? toUnit(goalKm * 1000, unit) : null;
  const yMax = niceMax(Math.max(...values, goal || 0, 0.001) * 1.1);
  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const n = Math.max(weekly.length, 1);
  const slot = plotW / n;
  const barW = Math.max(4, Math.min(36, slot - 2 * Math.max(2, slot * 0.18)));
  const y = v => PAD.top + plotH - (v / yMax) * plotH;
  const ticks = [0, yMax / 2, yMax];
  const months = monthGroups(weekly, locale);
  const maxIdx = values.indexOf(Math.max(...values));
  const last = weekly.length - 1;

  if (!weekly.length) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold text-lg text-ink-900">
          {t('running.weeklyDistance', { unit })}
        </h2>
        <button
          type="button"
          onClick={() => setShowTable(s => !s)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-700 hover:text-ink-900 px-3 py-1.5 rounded-full border-2 border-ink-200 hover:border-ink-900 transition-colors"
        >
          {showTable ? <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" /> : <Table2 className="w-3.5 h-3.5" aria-hidden="true" />}
          {showTable ? t('running.showChart') : t('running.showTable')}
        </button>
      </div>

      {showTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-ink-600 border-b-2 border-ink-100">
                <th className="py-2 font-semibold text-start">{t('running.weekOf')}</th>
                <th className="py-2 font-semibold text-end">{t('running.distance')}</th>
                <th className="py-2 font-semibold text-end">{t('running.time')}</th>
                <th className="py-2 font-semibold text-end">{t('running.runs')}</th>
              </tr>
            </thead>
            <tbody>
              {[...weekly].reverse().map(w => (
                <tr key={w.week_start} className="border-b border-ink-100 text-ink-800">
                  <td className="py-2">{weekLabel(w.week_start, locale)}</td>
                  <td className="py-2 text-end font-semibold tabular-nums">{formatDistance(w.distance_m, unit)}</td>
                  <td className="py-2 text-end font-semibold tabular-nums">{formatDuration(w.duration_s)}</td>
                  <td className="py-2 text-end font-semibold tabular-nums">{w.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrapRef} className="relative w-full min-w-0" style={{ height: H }} onMouseLeave={() => setHover(null)}>
          {/* direction: ltr: the time axis runs left→right in every language; in an RTL page the inherited
              direction would flip text anchors and clip labels. Hebrew glyphs still render RTL. */}
          {width > 0 && <svg style={{ direction: 'ltr' }} width={width} height={H} role="img" aria-label={t('running.chartAria', { weeks: weekly.length, unit })} className="block">
            {/* recessive grid + y labels */}
            {ticks.map(v => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className="stroke-ink-100" strokeWidth="1" />
                <text x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-ink-400 text-[11px] tabular-nums">
                  {Number.isInteger(v) ? v : v.toFixed(1)}
                </text>
              </g>
            ))}

            {/* weekly goal reference line */}
            {goal ? (
              <g>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(goal)} y2={y(goal)} className="stroke-ink-400" strokeWidth="1" strokeDasharray="4 4" />
                <text x={PAD.left + 4} y={y(goal) - 5} className="fill-ink-500 text-[11px] font-semibold">
                  {t('running.goal')} {goal.toFixed(goal >= 100 ? 0 : 1)}
                </text>
              </g>
            ) : null}

            {weekly.map((w, i) => {
              const v = values[i];
              const cx = PAD.left + slot * i + slot / 2;
              const top = y(v);
              const h = PAD.top + plotH - top;
              const isCur = i === last;
              const showVal = isCur || (i === maxIdx && v > 0);
              return (
                <g key={w.week_start}>
                  {h > 0.5 && (
                    <path
                      d={barPath(cx - barW / 2, top, barW, h)}
                      fill={isCur ? CURRENT : PAST}
                      opacity={hover === null || hover === i ? 1 : 0.55}
                    />
                  )}
                  {showVal && (
                    <text x={cx} y={top - 7} textAnchor="middle" className="fill-ink-800 text-[11px] font-semibold tabular-nums">
                      {v.toFixed(v >= 100 ? 0 : 1)}
                    </text>
                  )}
                  {/* hit target: the whole column, bigger than the bar */}
                  <rect
                    x={PAD.left + slot * i} y={PAD.top} width={slot} height={plotH}
                    fill="transparent" tabIndex={0}
                    aria-label={`${weekLabel(w.week_start, locale)}: ${formatDistance(w.distance_m, unit)}, ${w.runs} ${t('running.runs')}`}
                    onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                    className="outline-none"
                  />
                </g>
              );
            })}
            {/* month axis: a name under each month's weeks, a tick where months change */}
            {months.map((g, gi) => {
              const x0 = PAD.left + slot * g.start;
              const x1 = PAD.left + slot * (g.end + 1);
              const base = PAD.top + plotH;
              return (
                <g key={g.key}>
                  {gi > 0 && <line x1={x0} x2={x0} y1={base} y2={base + 6} className="stroke-ink-200" strokeWidth="1" />}
                  {/* skip a label that wouldn't fit (e.g. a single partial month at the left edge) */}
                  {x1 - x0 >= 28 && (
                    <text x={(x0 + x1) / 2} y={H - 8} textAnchor="middle" data-month-label
                      className="fill-ink-400 text-[11px] font-semibold tracking-wide">
                      {g.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>}

          {hover !== null && weekly[hover] && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 bg-surface shadow-card rounded-xl px-3 py-2 text-xs whitespace-nowrap border-2 border-ink-900"
              style={{
                left: Math.min(Math.max(PAD.left + slot * hover + slot / 2, 70), width - 70),
                top: Math.max(0, y(values[hover]) - 78),
              }}
            >
              <div className="font-semibold text-ink-900">
                {t('running.weekOf')} {weekLabel(weekly[hover].week_start, locale)}
              </div>
              <div className="text-ink-700 tabular-nums mt-0.5">
                <span className="font-bold">{formatDistance(weekly[hover].distance_m, unit)}</span>
                {' · '}{formatDuration(weekly[hover].duration_s)}
                {' · '}{weekly[hover].runs} {t('running.runs')}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
