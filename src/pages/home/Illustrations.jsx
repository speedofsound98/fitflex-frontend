// Illustrations.jsx — the scroll page's worlds, one per kind of mover. Each is a backdrop drawn
// in tints of the scene's own colour, with the figure in front in full colour. Figures share one
// style: round heads, thick round strokes, flat colour. Decorative (the scene's heading says who
// it is), so hidden from screen readers. Coordinates are a 400×300 stage, ground at y≈250. The
// ground (and a few walls) run far past the stage on both sides, so the world reaches the screen edges.
import React from 'react';

function Stage({ children, className = '' }) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" className={className}
      aria-hidden="true" focusable="false" fill="none" overflow="visible" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

// One limb or torso: a thick round stroke through the points.
const Limb = ({ d, c, w = 11 }) => <path d={d} stroke={c} strokeWidth={w} />;

// The runner, used by several scenes. Origin at the hips; faces right.
function Runner({ x, y, s = 1, skin = '#1d2733', shirt = '#e8702a', className = 'art-bob' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={className}>
        <circle cx="16" cy="-74" r="13" fill={skin} />
        <Limb d="M10 -54 L0 0" c={shirt} w={15} />
        <Limb d="M7 -44 L-14 -32 L-24 -12" c={skin} />
        <Limb d="M7 -44 L28 -28 L46 -38" c={skin} />
        <Limb d="M0 0 L26 24 L18 58" c={skin} w={12} />
        <Limb d="M0 0 L-18 30 L-46 34" c={skin} w={12} />
      </g>
    </g>
  );
}

export function RunArt({ className }) {
  return (
    <Stage className={className}>
      <circle className="art-rise" cx="292" cy="150" r="58" fill="#ffd9a6" />
      {/* the city at dawn */}
      <path d="M-800 250 V190 H-300 V214 H-200 V176 H-120 V204 H-60 V184 H0 V196 H34 V170 H62 V206 H88 V150 H126 V200 H150 V182 H182 V214 H214 V160 H240 V140 H262 V160 H286 V206 H312 V176 H346 V200 H372 V168 H400 V190 H460 V208 H540 V172 H620 V200 H1200 V250 Z" fill="#e48b4f" />
      {[[100, 162], [100, 182], [112, 162], [228, 152], [228, 172], [358, 180]].map(([wx, wy], i) => <rect key={i} x={wx} y={wy} width="6" height="8" rx="1" fill="#ffd9a6" opacity="0.8" />)}
      <rect x="-800" y="246" width="2000" height="600" fill="#3a2a22" />
      {[-380, -300, -220, -140, -60, 20, 100, 180, 260, 340, 420, 500, 580, 660, 740].map(dx => <rect key={dx} className="art-road" x={dx} y="270" width="40" height="5" rx="2.5" fill="#f6d6b0" />)}
      <path d="M96 178 H130 M84 196 H120 M100 214 H126" stroke="#fff4e4" strokeWidth="5" />
      <Runner x={190} y={190} shirt="#ffffff" />
    </Stage>
  );
}

export function YogaArt({ className }) {
  return (
    <Stage className={className}>
      {/* an arched window and two plants */}
      <path d="M120 250 V128 A80 80 0 0 1 280 128 V250 Z" fill="#e8f1ea" />
      <path d="M200 50 V250 M120 150 H280" stroke="#b7cfbf" strokeWidth="5" />
      <circle cx="262" cy="96" r="16" fill="#fbe7b5" />
      {[[62, 1], [338, -1]].map(([px, f]) => (
        <g key={px} className="art-sway" style={{ transformOrigin: `${px}px 240px` }}>
          <path d={`M${px} 240 C ${px - 4 * f} 200, ${px + 16 * f} 180, ${px + 6 * f} 150`} stroke="#4f7d63" strokeWidth="5" />
          <ellipse cx={px + 14 * f} cy="190" rx="18" ry="8" fill="#6c9a7f" transform={`rotate(${-30 * f} ${px + 14 * f} 190)`} />
          <ellipse cx={px - 12 * f} cy="205" rx="16" ry="7" fill="#4f7d63" transform={`rotate(${25 * f} ${px - 12 * f} 205)`} />
          <ellipse cx={px + 10 * f} cy="160" rx="14" ry="6" fill="#6c9a7f" transform={`rotate(${-50 * f} ${px + 10 * f} 160)`} />
        </g>
      ))}
      <path d="M44 236 H80 L74 262 H50 Z M320 236 H356 L350 262 H326 Z" fill="#b5653f" />
      <rect x="-800" y="258" width="2000" height="600" fill="#a9c4b2" />
      <rect x="140" y="252" width="120" height="9" rx="4.5" fill="#7c5a7a" />
      {/* tree pose */}
      <g className="art-breathe" style={{ transformOrigin: '200px 252px' }}>
        <circle cx="200" cy="112" r="13" fill="#1f3a2e" />
        <Limb d="M200 132 L200 190" c="#e8702a" w={15} />
        <Limb d="M200 138 L182 110 L198 78" c="#1f3a2e" />
        <Limb d="M200 138 L218 110 L202 78" c="#1f3a2e" />
        <Limb d="M200 190 L200 250" c="#1f3a2e" w={12} />
        <Limb d="M200 190 L226 208 L203 222" c="#1f3a2e" w={12} />
      </g>
    </Stage>
  );
}

export function ShiatsuArt({ className }) {
  return (
    <Stage className={className}>
      {/* shoji screens */}
      {[40, 150, 260].map(sx => (
        <g key={sx}>
          <rect x={sx} y="40" width="100" height="190" fill="#f8efdc" stroke="#c9ab7d" strokeWidth="5" />
          <path d={`M${sx + 33} 40 V230 M${sx + 66} 40 V230 M${sx} 103 H${sx + 100} M${sx} 166 H${sx + 100}`} stroke="#ddc497" strokeWidth="3" />
        </g>
      ))}
      <rect x="-800" y="228" width="2000" height="600" fill="#d8bd90" />
      {/* incense, drifting */}
      <path d="M352 226 V206" stroke="#7a5a3a" strokeWidth="3" />
      <path className="art-drift" d="M352 200 C 342 188, 362 178, 352 164 S 344 140, 354 128" stroke="#a8916f" strokeWidth="3" opacity="0.8" />
      <rect x="80" y="232" width="250" height="22" rx="8" fill="#5f7a68" />
      {/* the receiver, lying face down */}
      <circle cx="104" cy="226" r="12" fill="#3b2a1e" />
      <Limb d="M122 230 L232 232" c="#efe1c6" w={17} />
      <Limb d="M232 232 L306 236" c="#3b2a1e" w={13} />
      {/* the giver, kneeling, palms on the back */}
      <g className="art-breathe" style={{ transformOrigin: '210px 250px' }}>
        <circle cx="206" cy="128" r="13" fill="#3b2a1e" />
        <Limb d="M210 148 L222 194" c="#b24c17" w={15} />
        <Limb d="M222 194 L256 204 L232 228" c="#3b2a1e" w={12} />
        <Limb d="M211 156 L192 188 L178 220" c="#3b2a1e" />
        <Limb d="M211 156 L206 190 L200 220" c="#3b2a1e" />
      </g>
      {[[70, 120], [140, 80], [300, 100]].map(([cx, cy], i) => <circle key={i} className="art-float" style={{ animationDelay: `${i * 0.8}s` }} cx={cx} cy={cy} r="4" fill="#c46a5b" opacity="0.7" />)}
    </Stage>
  );
}

export function PilatesArt({ className }) {
  return (
    <Stage className={className}>
      <circle cx="200" cy="140" r="110" fill="#f9e3e0" />
      <path d="M90 140 H310" stroke="#e8b9b4" strokeWidth="3" strokeDasharray="2 10" />
      <rect x="-800" y="262" width="2000" height="600" fill="#e4b3ae" />
      {/* the reformer */}
      <rect x="70" y="226" width="260" height="12" rx="6" fill="#8a4b5a" />
      <path d="M86 238 V262 M314 238 V262" stroke="#8a4b5a" strokeWidth="8" />
      <path d="M300 226 V170" stroke="#8a4b5a" strokeWidth="7" />
      <rect className="art-glide" x="110" y="214" width="110" height="12" rx="4" fill="#f2efe9" />
      <path d="M220 222 l8 -6 l8 12 l8 -12 l8 12 l8 -12 l8 12 l8 -6" stroke="#b07a86" strokeWidth="3" />
      {/* lying on the carriage, feet on the bar */}
      <g className="art-glide">
        <circle cx="122" cy="200" r="12" fill="#4a1f2a" />
        <Limb d="M140 206 L210 206" c="#e8702a" w={15} />
        <Limb d="M146 210 L186 212" c="#4a1f2a" w={9} />
        <Limb d="M210 206 L250 168 L296 172" c="#4a1f2a" w={12} />
      </g>
    </Stage>
  );
}

export function LiftArt({ className }) {
  return (
    <Stage className={className}>
      <defs>
        <pattern id="bricks" width="40" height="20" patternUnits="userSpaceOnUse">
          <rect width="40" height="20" fill="#232a38" />
          <path d="M0 0 H40 M0 10 H40 M20 0 V10 M0 10 V20 M40 10 V20" stroke="#2d3546" strokeWidth="2" />
        </pattern>
      </defs>
      <rect x="-800" width="2000" height="300" fill="url(#bricks)" />
      {/* a hanging light and its pool */}
      <path d="M200 0 V40" stroke="#3a4458" strokeWidth="3" />
      <path d="M176 52 H224 L212 40 H188 Z" fill="#e8702a" />
      <path className="art-flicker" d="M182 54 L110 262 H290 L218 54 Z" fill="#ffe6c4" opacity="0.08" />
      <rect x="-800" y="258" width="2000" height="600" fill="#12161f" />
      <ellipse cx="200" cy="262" rx="90" ry="8" fill="#000" opacity="0.35" />
      {/* overhead press */}
      <g className="art-press">
        <rect x="104" y="80" width="192" height="8" rx="4" fill="#d9dde5" />
        <rect x="96" y="64" width="14" height="40" rx="3" fill="#e8702a" />
        <rect x="290" y="64" width="14" height="40" rx="3" fill="#e8702a" />
        <rect x="80" y="70" width="14" height="28" rx="3" fill="#b24c17" />
        <rect x="306" y="70" width="14" height="28" rx="3" fill="#b24c17" />
        <Limb d="M172 84 L176 120 L192 150" c="#f2efe9" />
        <Limb d="M228 84 L224 120 L208 150" c="#f2efe9" />
        <circle cx="200" cy="126" r="13" fill="#f2efe9" />
      </g>
      <Limb d="M200 148 L200 196" c="#e8702a" w={17} />
      <Limb d="M200 196 L178 222 L184 256" c="#f2efe9" w={13} />
      <Limb d="M200 196 L222 222 L216 256" c="#f2efe9" w={13} />
      {[[150, 240], [252, 236], [240, 250]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="2.5" fill="#d9dde5" opacity="0.5" />)}
    </Stage>
  );
}

export function PackArt({ className }) {
  return (
    <Stage className={className}>
      <path d="M0 170 Q 100 130 200 160 T 400 150 V300 H0 Z" fill="#3a6e60" />
      <rect x="-800" y="170" width="2000" height="130" fill="#3a6e60" />
      <path d="M0 214 Q 120 188 240 210 T 400 200 V300 H0 Z" fill="#457d6e" />
      <rect x="-800" y="240" width="2000" height="600" fill="#457d6e" />
      {[[40, 150, 26], [96, 140, 20], [318, 132, 30], [364, 146, 20]].map(([tx, ty, r], i) => (
        <g key={i}>
          <path d={`M${tx} ${ty} V${ty + r + 30}`} stroke="#264a40" strokeWidth="6" />
          <circle cx={tx} cy={ty} r={r} fill="#5e9c89" />
        </g>
      ))}
      <path d="M-800 262 H-10 Q 200 236 410 262 H1200" stroke="#e9dcc4" strokeWidth="26" />
      <Runner x={120} y={196} s={0.82} skin="#1b2a26" shirt="#f6c86b" className="art-bob art-lag2" />
      <Runner x={210} y={190} s={0.9} skin="#1b2a26" shirt="#e8702a" />
      <Runner x={292} y={194} s={0.84} skin="#1b2a26" shirt="#f3d3d0" className="art-bob art-lag1" />
    </Stage>
  );
}

export function RaceArt({ className }) {
  return (
    <Stage className={className}>
      {[[30, 30], [90, 60], [150, 22], [250, 46], [330, 20], [372, 70], [200, 80]].map(([sx, sy], i) => <circle key={i} className="art-twinkle" style={{ animationDelay: `${i * 0.4}s` }} cx={sx} cy={sy} r="1.8" fill="#fff" />)}
      {/* floodlights */}
      {[[40, 1], [360, -1]].map(([fx, f]) => (
        <g key={fx}>
          <path d={`M${fx} 250 V70`} stroke="#33415a" strokeWidth="6" />
          <rect x={fx - 22} y="56" width="44" height="18" rx="3" fill="#f7f1d0" />
          <path className="art-flicker" d={`M${fx - 20} 74 L${fx + 150 * f} 250 H${fx + 40 * f} Z`} fill="#f7f1d0" opacity="0.07" />
        </g>
      ))}
      <rect x="-800" y="250" width="2000" height="600" fill="#13241d" />
      <ellipse cx="200" cy="268" rx="230" ry="44" fill="#a8461f" />
      <ellipse cx="200" cy="268" rx="190" ry="28" fill="#1d4a3a" />
      <path d="M-30 268 A230 44 0 0 1 430 268" stroke="#f0d2bf" strokeWidth="1.5" opacity="0.6" />
      <path d="M10 268 A190 32 0 0 1 390 268" stroke="#f0d2bf" strokeWidth="1.5" opacity="0.6" />
      <path d="M60 216 H130 M40 232 H118 M74 200 H136" stroke="#e8702a" strokeWidth="5" />
      <Runner x={196} y={192} skin="#f2efe9" shirt="#e8702a" className="art-bob art-fast" />
    </Stage>
  );
}

export function CreditsArt({ className }) {
  return (
    <Stage className={className}>
      {/* a week planner */}
      <rect x="70" y="60" width="200" height="170" rx="10" fill="#ffffff" stroke="#1d2733" strokeWidth="5" />
      <path d="M70 92 H270" stroke="#1d2733" strokeWidth="5" />
      {[100, 140, 180, 220].map(cx => <circle key={cx} cx={cx} cy="60" r="6" fill="#1d2733" />)}
      {[0, 1, 2].map(r => [0, 1, 2, 3].map(c => (
        <rect key={`${r}${c}`} x={86 + c * 45} y={106 + r * 40} width="36" height="30" rx="5" fill={(r + c) % 3 === 0 ? '#f6d4b6' : '#f3eee4'} />
      )))}
      <path d="M93 124 l7 7 l13 -14 M183 164 l7 7 l13 -14 M138 204 l7 7 l13 -14" stroke="#b24c17" strokeWidth="5" />
      {/* one stack of credits */}
      <g className="art-bob" style={{ animationDuration: '2.4s' }}>
        {[0, 1, 2, 3].map(i => (
          <g key={i}>
            <ellipse cx="318" cy={232 - i * 16} rx="34" ry="11" fill="#c45a1f" />
            <ellipse cx="318" cy={228 - i * 16} rx="34" ry="11" fill={i === 3 ? '#f19a4e' : '#e8702a'} />
          </g>
        ))}
      </g>
      <path d="M44 246 L104 196" stroke="#1d2733" strokeWidth="9" />
      <path d="M104 196 L112 190" stroke="#e8702a" strokeWidth="9" />
      <rect x="-800" y="250" width="2000" height="600" fill="#efe3cc" />
    </Stage>
  );
}

export function StudioArt({ className }) {
  return (
    <Stage className={className}>
      {/* a small studio front */}
      <rect x="70" y="80" width="260" height="176" fill="#f5ecf1" />
      <path d="M58 70 H342 L330 108 H70 Z" fill="#ffffff" />
      {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${70 + i * 40} 70 L${70 + i * 40 + 20} 70 L${70 + i * 40 + 16} 108 L${70 + i * 40 - 4} 108 Z`} fill="#e8702a" />)}
      <rect x="96" y="128" width="120" height="86" rx="4" fill="#4b3445" />
      {/* the schedule in the window */}
      <rect x="114" y="142" width="50" height="60" rx="3" fill="#fff" />
      <path d="M122 154 H156 M122 166 H150 M122 178 H156 M122 190 H144" stroke="#b07a9c" strokeWidth="3" />
      <rect x="240" y="136" width="66" height="120" rx="3" fill="#8c6681" />
      <circle cx="294" cy="198" r="4" fill="#f5ecf1" />
      <path d="M88 252 H96 L92 232 Z" fill="#4f7d63" />
      <circle cx="350" cy="230" r="18" fill="#5e9c89" className="art-sway" style={{ transformOrigin: '350px 250px' }} />
      <rect x="342" y="236" width="16" height="20" rx="2" fill="#b5653f" />
      <rect x="-800" y="254" width="2000" height="600" fill="#563c50" />
    </Stage>
  );
}
