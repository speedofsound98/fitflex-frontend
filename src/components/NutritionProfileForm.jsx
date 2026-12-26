// src/components/NutritionProfileForm.jsx
// Private per-user body + training profile that auto-computes daily macro targets.
// Self-contained: loads the current profile, previews targets live, saves both.
// Used by /nutrition and by UserSettings; its only prop is onSaved(goal).
import authFetch from '../utils/authFetch';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { inputClass } from './AuthShell';
import { Button } from './ui';
import { computeTargets } from '../utils/nutritionCalc';

const api = import.meta.env.VITE_API_URL;

const BLANK = {
  sex: 'other', goalDir: 'maintain', age: '', weight: '', height: '',
  runsPerWeek: '', runMin: '', strengthPerWeek: '', strengthMin: '',
};

const NUM_FIELDS = [
  { key: 'age', unit: 'years' },
  { key: 'weight', unit: 'kg' },
  { key: 'height', unit: 'cm' },
  { key: 'runsPerWeek', unit: 'count' },
  { key: 'runMin', unit: 'min' },
  { key: 'strengthPerWeek', unit: 'count' },
  { key: 'strengthMin', unit: 'min' },
];

export default function NutritionProfileForm({ onSaved }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');

  useEffect(() => {
    authFetch(`${api}/nutrition`)
      .then(r => r.json())
      .then(d => { if (d.profile) setForm(f => ({ ...f, ...d.profile })); })
      .catch(() => {});
  }, []);

  const preview = computeTargets(form);

  function flash(m, type = 'success') {
    setMsg(m); setMsgType(type);
    setTimeout(() => setMsg(''), 3500);
  }

  const seg = (field, value, label) => (
    <button
      type="button"
      aria-pressed={form[field] === value}
      onClick={() => setForm(f => ({ ...f, [field]: value }))}
      className={`flex-1 py-2 rounded-full text-sm font-semibold transition-colors
        ${form[field] === value ? 'bg-ink-900 text-cream' : 'text-ink-600 hover:text-ink-900'}`}
    >
      {label}
    </button>
  );

  async function save(e) {
    e.preventDefault();
    if (!preview) { flash(t('nutrition.profile.needBasics'), 'error'); return; }
    setSaving(true);
    try {
      const profile = {
        sex: form.sex, goalDir: form.goalDir,
        age: Number(form.age) || 0, weight: Number(form.weight) || 0, height: Number(form.height) || 0,
        runsPerWeek: Number(form.runsPerWeek) || 0, runMin: Number(form.runMin) || 0,
        strengthPerWeek: Number(form.strengthPerWeek) || 0, strengthMin: Number(form.strengthMin) || 0,
      };
      const res = await authFetch(`${api}/nutrition/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, goal: preview }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('nutrition.profile.saveFailed'));
      flash(t('nutrition.profile.saved'));
      onSaved?.(data.goal);
    } catch (err) { flash(err.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <p className="flex items-center gap-1.5 text-sm text-ink-500">
        <Lock className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> {t('nutrition.profile.private')}
      </p>

      {msg && (
        <div role={msgType === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 p-3 rounded-2xl text-sm font-medium ${msgType === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
          {msgType === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
          {msg}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div role="group" aria-labelledby="nutr-sex">
          <span id="nutr-sex" className="block text-sm font-semibold text-ink-700 mb-1.5">{t('nutrition.profile.sex')}</span>
          <div className="flex gap-1 bg-surface border-2 border-ink-200 rounded-full p-1">
            {seg('sex', 'male', t('nutrition.profile.male'))}
            {seg('sex', 'female', t('nutrition.profile.female'))}
            {seg('sex', 'other', t('nutrition.profile.otherSex'))}
          </div>
        </div>
        <div role="group" aria-labelledby="nutr-goal">
          <span id="nutr-goal" className="block text-sm font-semibold text-ink-700 mb-1.5">{t('nutrition.profile.goal')}</span>
          <div className="flex gap-1 bg-surface border-2 border-ink-200 rounded-full p-1">
            {seg('goalDir', 'lose', t('nutrition.profile.lose'))}
            {seg('goalDir', 'maintain', t('nutrition.profile.maintain'))}
            {seg('goalDir', 'gain', t('nutrition.profile.gain'))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {NUM_FIELDS.map(({ key, unit }) => (
          <label key={key} className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink-700">
              {t(`nutrition.profile.fields.${key}`)} <span className="font-normal text-ink-500">({t(`nutrition.units.${unit}`)})</span>
            </span>
            <input type="number" min="0" step="any" className={`${inputClass} tabular-nums`} placeholder="0"
              value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
          </label>
        ))}
      </div>

      {/* Live preview */}
      <div className="bg-paper rounded-2xl border-2 border-ink-100 p-4" aria-live="polite">
        <p className="text-sm font-bold text-ink-900 mb-3">{t('nutrition.profile.calculated')}</p>
        {preview ? (
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['protein', `${preview.protein}`, 'g'],
              ['carbs', `${preview.carbs}`, 'g'],
              ['fat', `${preview.fat}`, 'g'],
              ['calories', `${preview.calories}`, 'kcal'],
            ].map(([k, v, u]) => (
              <div key={k}>
                <dt className="text-sm text-ink-600">{t(`nutrition.macros.${k}`)}</dt>
                <dd className="text-xl font-bold text-ink-900 tabular-nums">
                  <span dir="ltr">{v}<span className="text-sm font-semibold text-ink-500 ms-0.5">{t(`nutrition.units.${u}`)}</span></span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-ink-500">{t('nutrition.profile.enterBasics')}</p>
        )}
      </div>

      <Button type="submit" arrow={false} disabled={saving || !preview} className="w-full">
        {saving ? t('nutrition.profile.saving') : t('nutrition.profile.submit')}
      </Button>
    </form>
  );
}
