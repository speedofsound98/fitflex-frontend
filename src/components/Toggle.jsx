// src/components/Toggle.jsx — reusable on/off switch: an ink-outlined pill, filled when on.
// The knob moves to the end side, so it mirrors in Hebrew.
import React from 'react';

export default function Toggle({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full border-2 border-ink-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed
        ${checked ? 'bg-brand-700' : 'bg-ink-100'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full border-2 border-ink-900 bg-surface transition-transform
        ${checked ? 'translate-x-[22px] rtl:-translate-x-[22px]' : 'translate-x-0.5 rtl:-translate-x-0.5'}`} />
    </button>
  );
}
