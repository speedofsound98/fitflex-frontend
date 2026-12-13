// src/components/running/StreamChart.jsx — one metric over distance (pace, heart rate, elevation…).
// Single series, so no legend: the title names it. Charts on a page share one hover index, so the
// crosshair moves together across them and the map marker follows (the parent owns `hover`).
import React, { useLayoutEffect, useRef, useState } from 'react';

const H = 132;
const PAD = { top: 22, right: 8, bottom: 20, left: 44 };

// minSpan: the smallest y range drawn, so a metric that barely moves (cadence 172–174) reads as flat
// instead of being stretched into a wall of noise.
export default function StreamChart({ title, x, y, format, invert = false, hover, onHover, xLabel, color = '#e8702a', summary, minSpan = 0 }) {
  const wrap = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    setWidth(Math.round(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);

  const idx = [];
  for (let i = 0; i < y.length; i++) if (y[i] !== null && x[i] !== null) idx.push(i);
  if (idx.length < 2) return null;

  // y range from the 2nd–98th percentile so one GPS spike doesn't flatten the whole line
  const sorted = idx.map(i => y[i]).sort((a, b) => a - b);
  let lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.ceil(sorted.length * 0.98) - 1];
  if (hi - lo < Math.max(minSpan, 1e-9)) { const mid = (lo + hi) / 2, half = Math.max(minSpan, 2) / 2; lo = mid - half; hi = mid + half; }
  const padY = (hi - lo) * 0.08; lo -= padY; hi += padY;
  const xMax = x[idx[idx.length - 1]] || 1;
  const plotW = Math.max(10, width - PAD.left - PAD.right), plotH = H - PAD.top - PAD.bottom;
  const sx = v => PAD.left + (v / xMax) * plotW;
  const sy = v => {
    const c = Math.min(hi, Math.max(lo, v));
    const f = (c - lo) / (hi - lo);
    return PAD.top + (invert ? f : 1 - f) * plotH;
  };
  const line = idx.map((i, k) => `${k ? 'L' : 'M'}${sx(x[i]).toFixed(1)},${sy(y[i]).toFixed(1)}`).join('');
  const base = PAD.top + plotH;
  const area = `${line}L${sx(x[idx[idx.length - 1]]).toFixed(1)},${base}L${sx(x[idx[0]]).toFixed(1)},${base}Z`;
  const ticks = [lo + padY, (lo + hi) / 2, hi - padY];

  const pick = (clientX) => {
    const r = wrap.current.getBoundingClientRect();
    const v = ((clientX - r.left - PAD.left) / plotW) * xMax;
    let best = idx[0];
    for (const i of idx) if (Math.abs(x[i] - v) < Math.abs(x[best] - v)) best = i;
    onHover?.(best);
  };
  const h = hover != null && y[hover] !== null && x[hover] !== null ? hover : null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <h3 className="text-sm font-semibold text-ink-800">{title}</h3>
        <span className="text-xs text-ink-500 tabular-nums">{h !== null ? `${format(y[h])} · ${x[h].toFixed(2)} ${xLabel}` : summary}</span>
      </div>
      <div ref={wrap} className="relative touch-none"
        onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => onHover?.(null)}>
        {width > 0 && (
          <svg width={width} height={H} style={{ direction: 'ltr' }} className="block" aria-hidden="true">
            {ticks.map((v, i) => (
              <g key={i}>
                <line x1={PAD.left} x2={width - PAD.right} y1={sy(v)} y2={sy(v)} className="stroke-ink-100" strokeWidth="1" />
                <text x={PAD.left - 6} y={sy(v) + 4} textAnchor="end" className="fill-ink-400 text-[10px] tabular-nums">{format(v)}</text>
              </g>
            ))}
            <path d={area} fill={color} opacity="0.12" />
            <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
            <text x={PAD.left} y={H - 4} className="fill-ink-400 text-[10px]">0</text>
            <text x={width - PAD.right} y={H - 4} textAnchor="end" className="fill-ink-400 text-[10px] tabular-nums">{xMax.toFixed(1)} {xLabel}</text>
            {h !== null && (
              <g>
                <line x1={sx(x[h])} x2={sx(x[h])} y1={PAD.top} y2={base} className="stroke-ink-400" strokeWidth="1" />
                <circle cx={sx(x[h])} cy={sy(y[h])} r="4.5" fill={color} stroke="white" strokeWidth="2" />
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}
