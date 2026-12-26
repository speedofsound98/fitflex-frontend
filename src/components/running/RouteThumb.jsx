// src/components/running/RouteThumb.jsx — tiny SVG polyline of a route/run (no map tiles).
// Uses an equirectangular projection scaled by cos(lat), which is accurate enough at city scale.
import React from 'react';
import { Footprints } from 'lucide-react';

export default function RouteThumb({ geometry, className = '' }) {
  const box = `rounded-xl border-2 border-ink-100 bg-ink-50 grid place-items-center overflow-hidden ${className}`;
  if (!Array.isArray(geometry) || geometry.length < 2) {
    return <div className={box}><Footprints className="w-5 h-5 text-ink-400" strokeWidth={1.75} aria-hidden="true" /></div>;
  }
  const k = Math.cos((geometry[0][0] * Math.PI) / 180);
  const pts = geometry.map(([lat, lng]) => [lng * k, -lat]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1e-6;
  const S = 100, pad = 12, scale = (S - 2 * pad) / span;
  const offX = (S - (Math.max(...xs) - minX) * scale) / 2;
  const offY = (S - (Math.max(...ys) - minY) * scale) / 2;
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${((x - minX) * scale + offX).toFixed(1)},${((y - minY) * scale + offY).toFixed(1)}`).join('');
  const [sx, sy] = d.slice(1).split('L')[0].split(',').map(Number);
  return (
    <div className={box}>
      <svg viewBox={`0 0 ${S} ${S}`} className="w-full h-full" aria-hidden="true">
        <path d={d} fill="none" stroke="#e8702a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={sx} cy={sy} r="5" className="fill-surface" stroke="#e8702a" strokeWidth="2.5" />
      </svg>
    </div>
  );
}
