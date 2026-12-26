// KindChips.jsx — choose any of the kinds of mover (src/utils/kinds.js): toggle chips like the
// studio list's, in each kind's colours when chosen. Used by sign-up and settings.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { KINDS } from '../utils/kinds';

export default function KindChips({ value, onChange, labelledBy, disabled = false }) {
  const { t } = useTranslation();
  const toggle = (id) => onChange(value.includes(id) ? value.filter(k => k !== id) : [...value, id]);
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {KINDS.map(k => {
        const on = value.includes(k.id);
        return (
          <button key={k.id} type="button" onClick={() => toggle(k.id)} aria-pressed={on} disabled={disabled}
            className="inline-flex items-center gap-2 rounded-full border-2 border-ink-200 bg-surface px-4 py-2 text-sm font-semibold text-ink-800 transition-colors hover:border-ink-900 disabled:opacity-60"
            style={on ? { background: k.bg, color: k.fg, borderColor: 'var(--color-ink-900)' } : undefined}>
            <span aria-hidden="true" className="h-3 w-3 rounded-full border border-ink-900/30" style={{ background: k.bg }} />
            {t(`studios.kinds.${k.id}`)}
            {on && <span aria-hidden="true">✓</span>}
          </button>
        );
      })}
    </div>
  );
}
