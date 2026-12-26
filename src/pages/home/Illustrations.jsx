// Illustrations.jsx — the scroll page's pictures: pictogram figures drawn with thick round strokes,
// one per way of moving. Flat, two or three colours each, coloured by the scene they sit in.
// Decorative (the scene's heading says what it is), so they're hidden from screen readers.
import React from 'react';

const Fig = ({ children, label = '', className = '' }) => (
  <svg viewBox="0 0 240 240" className={className} aria-hidden="true" focusable="false" fill="none"
    strokeLinecap="round" strokeLinejoin="round" data-label={label}>
    {children}
  </svg>
);

export function RunnerArt({ ink = '#f7f4ee', accent = '#f1a878', className }) {
  return (
    <Fig className={className} label="runner">
      {[0, 1, 2].map(i => (
        <path key={i} d={`M-10 ${214 + i * 12} Q 120 ${188 + i * 12} 250 ${214 + i * 12}`} stroke={accent} strokeWidth="3" opacity={0.7 - i * 0.18} />
      ))}
      <g className="art-bob">
        <circle cx="140" cy="44" r="17" fill={ink} />
        <path d="M130 70 L110 128" stroke={ink} strokeWidth="15" />
        <path d="M126 82 L98 96 L84 122" stroke={ink} strokeWidth="12" />
        <path d="M126 82 L152 102 L176 92" stroke={ink} strokeWidth="12" />
        <path d="M110 128 L142 156 L134 198" stroke={ink} strokeWidth="14" />
        <path d="M110 128 L90 162 L58 170" stroke={ink} strokeWidth="14" />
      </g>
      <path d="M30 120 L62 120 M20 140 L50 140 M36 100 L60 100" stroke={accent} strokeWidth="5" />
    </Fig>
  );
}

export function StretchArt({ ink = '#2c3e50', accent = '#6f8f88', mat = '#7e5c75', className }) {
  return (
    <Fig className={className} label="tree pose">
      <rect x="40" y="206" width="160" height="12" rx="6" fill={mat} />
      <g className="art-breathe">
        <circle cx="120" cy="56" r="16" fill={ink} />
        <path d="M120 80 L120 138" stroke={ink} strokeWidth="15" />
        <path d="M120 88 L94 60 L114 16" stroke={ink} strokeWidth="11" />
        <path d="M120 88 L146 60 L126 16" stroke={ink} strokeWidth="11" />
        <path d="M120 138 L120 204" stroke={ink} strokeWidth="14" />
        <path d="M120 138 L152 158 L124 172" stroke={ink} strokeWidth="13" />
      </g>
      <circle cx="58" cy="70" r="10" fill={accent} opacity="0.7" />
      <circle cx="186" cy="110" r="7" fill={accent} opacity="0.5" />
    </Fig>
  );
}

export function LiftArt({ ink = '#f7f4ee', accent = '#e8702a', className }) {
  return (
    <Fig className={className} label="overhead lift">
      <g className="art-press">
        <path d="M34 40 L206 40" stroke={ink} strokeWidth="7" />
        <rect x="26" y="20" width="16" height="40" rx="4" fill={accent} />
        <rect x="198" y="20" width="16" height="40" rx="4" fill={accent} />
        <path d="M120 98 L92 74 L86 42" stroke={ink} strokeWidth="12" />
        <path d="M120 98 L148 74 L154 42" stroke={ink} strokeWidth="12" />
        <circle cx="120" cy="68" r="16" fill={ink} />
      </g>
      <path d="M120 92 L120 146" stroke={ink} strokeWidth="16" />
      <path d="M120 146 L92 172 L98 208" stroke={ink} strokeWidth="14" />
      <path d="M120 146 L148 172 L142 208" stroke={ink} strokeWidth="14" />
      <path d="M60 214 L180 214" stroke={accent} strokeWidth="5" opacity="0.6" />
    </Fig>
  );
}

export function TogetherArt({ colors = ['#b24c17', '#2c3e50', '#6b4b63'], className }) {
  const person = (x, c, k) => (
    <g key={x} transform={`translate(${x} ${k ? 8 : 0})`}>
      <circle cx="0" cy="70" r="13" fill={c} />
      <path d="M-4 90 L-14 138" stroke={c} strokeWidth="12" />
      <path d="M-6 100 L-26 112 M-6 100 L12 116" stroke={c} strokeWidth="9" />
      <path d="M-14 138 L6 164 L0 196 M-14 138 L-30 166 L-52 170" stroke={c} strokeWidth="11" />
    </g>
  );
  return (
    <Fig className={className} label="running together">
      <path d="M10 206 L230 206" stroke={colors[1]} strokeWidth="4" opacity="0.4" />
      {[70, 130, 190].map((x, i) => person(x, colors[i], i % 2))}
    </Fig>
  );
}
