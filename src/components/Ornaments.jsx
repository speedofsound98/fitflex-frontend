// Line ornaments for the calm page theme, drawn to match a hand-drawn, airy style.

// A lotus in fine line, as on section dividers.
export function LotusMark({ className = 'w-10 h-6' }) {
  return (
    <svg viewBox="0 0 64 40" className={className} fill="none" stroke="currentColor" strokeWidth="1.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M32 5C27 12 26.5 23 32 31C37.5 23 37 12 32 5Z" />
      <path d="M31 31C25 28 18.5 21 17 12C24 13.5 29.5 20 31.5 28" />
      <path d="M33 31C39 28 45.5 21 47 12C40 13.5 34.5 20 32.5 28" />
      <path d="M31 32.5C23 34 12 31 5 23.5C14 21.5 24 24.5 30 31" />
      <path d="M33 32.5C41 34 52 31 59 23.5C50 21.5 40 24.5 34 31" />
      <path d="M14 36.5C24 38.5 40 38.5 50 36.5" />
    </svg>
  );
}

// A section heading divider: line · lotus · line.
export function LotusDivider({ className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-4 text-sage ${className}`} aria-hidden="true">
      <span className="h-px w-16 bg-current opacity-40" />
      <LotusMark className="w-9 h-6" />
      <span className="h-px w-16 bg-current opacity-40" />
    </div>
  );
}

// A seated figure whose body is a heart (head, heart, crossed legs), in one line.
export function HeartFigure({ className = 'w-10 h-11' }) {
  return (
    <svg viewBox="0 0 100 110" className={className} fill="none" stroke="currentColor" strokeWidth="3.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="50" cy="15" r="9" />
      <path d="M50 42C45 32 27 29 24.5 45C22.5 60 39 72 50 83C61 72 77.5 60 75.5 45C73 29 55 32 50 42Z" />
      <path d="M44 56C42 50 49 48 50 54C51 48 58 50 56 56C55 60 52 62 50 64" />
      <path d="M50 83C40 90 15 88 13 98C11 106 32 105 50 95C68 105 89 106 87 98C85 88 60 90 50 83" />
    </svg>
  );
}
