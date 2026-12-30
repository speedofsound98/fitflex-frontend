// src/pages/Nutrition.jsx — per-user daily food & macro tracker
// Preset food names stay English: they're stored in the log entry's name as-is.
import authFetch from '../utils/authFetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft, ChevronRight, ChevronDown, Plus, Minus, Trash2, Pencil, Search,
  AlertCircle, CheckCircle2, Calculator, Droplet,
} from 'lucide-react';
import Navbar from '../components/NavBar';
import { inputClass } from '../components/AuthShell';
import NutritionProfileForm from '../components/NutritionProfileForm';
import { PageHeader, EmptyState, Button, Tag, SiteFooter } from '../components/ui';
import { CreditsArt } from './home/Illustrations';
import usePageTitle from '../hooks/usePageTitle';

const api = import.meta.env.VITE_API_URL;

// ── Date helpers (local, not UTC) ─────────────────────────────────────────────
function localISO(d) {
  const t = new Date(d);
  t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
  return t.toISOString().slice(0, 10);
}
function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return localISO(d);
}
function prettyDate(iso, t, lang) {
  const today = localISO(new Date());
  if (iso === today) return t('nutrition.today');
  if (iso === addDays(today, -1)) return t('nutrition.yesterday');
  return new Date(iso + 'T00:00:00').toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// ── Preset foods for "estimate" mode (per typical serving) ────────────────────
const PRESETS = [
  { name: 'Chicken breast', unit: '100g', p: 31, c: 0, f: 3.6, kcal: 165 },
  { name: 'Egg', unit: '1 large', p: 6, c: 0.6, f: 5, kcal: 72 },
  { name: 'Greek yogurt', unit: '170g', p: 17, c: 6, f: 0, kcal: 100 },
  { name: 'Whey protein', unit: '1 scoop', p: 24, c: 3, f: 1.5, kcal: 120 },
  { name: 'Salmon', unit: '100g', p: 20, c: 0, f: 13, kcal: 208 },
  { name: 'Cooked rice', unit: '1 cup', p: 4, c: 45, f: 0.4, kcal: 205 },
  { name: 'Oats', unit: '40g dry', p: 5, c: 27, f: 3, kcal: 150 },
  { name: 'Banana', unit: '1 medium', p: 1.3, c: 27, f: 0.3, kcal: 105 },
  { name: 'Almonds', unit: '28g', p: 6, c: 6, f: 14, kcal: 164 },
  { name: 'Tofu', unit: '100g', p: 8, c: 2, f: 4.8, kcal: 76 },
  { name: 'Lentils', unit: '1 cup', p: 18, c: 40, f: 0.8, kcal: 230 },
  { name: 'Lean beef mince', unit: '100g', p: 21, c: 0, f: 5, kcal: 137 },
  { name: 'Peanut butter', unit: '2 tbsp', p: 7, c: 7, f: 16, kcal: 190 },
  { name: 'Protein bar', unit: '1 bar', p: 20, c: 22, f: 7, kcal: 220 },
  { name: 'Milk', unit: '1 cup', p: 8, c: 12, f: 8, kcal: 149 },
  { name: 'Cottage cheese', unit: '100g', p: 11, c: 3.4, f: 4.3, kcal: 98 },
  { name: 'Canned tuna', unit: '100g', p: 26, c: 0, f: 1, kcal: 116 },
  { name: 'Sweet potato', unit: '130g', p: 2, c: 26, f: 0.1, kcal: 112 },
  { name: 'Broccoli', unit: '100g', p: 2.8, c: 7, f: 0.4, kcal: 34 },
  { name: 'Bread', unit: '1 slice', p: 4, c: 14, f: 1, kcal: 80 },
  { name: 'Carrots', unit: '100g', p: 0.9, c: 10, f: 0.2, kcal: 41 },
  { name: 'Cucumber & tomato salad', unit: '1 bowl', p: 1.5, c: 7, f: 0.4, kcal: 40 },
  // Composite plate: ~250g pasta + 250g tomato sauce + 125ml 15% cream + 25g parmesan + pesto/spinach
  { name: 'Creamy tomato pasta plate', unit: 'full plate', p: 32, c: 97, f: 39, kcal: 860 },
  { name: 'Croissant', unit: '1 pastry', p: 5, c: 26, f: 12, kcal: 272 },
  { name: 'Sushi roll', unit: '1 roll (6–8 pc)', p: 7, c: 35, f: 5, kcal: 230 },
  { name: 'Chocolate', unit: '25g', p: 2, c: 15, f: 7.5, kcal: 135 },
  { name: "Ben & Jerry's ice cream", unit: '¼ can', p: 4, c: 32, f: 15, kcal: 280 },
  { name: 'Tuna in oil', unit: '1 can (~100g)', p: 26, c: 0, f: 8, kcal: 190 },
  { name: 'Cappuccino', unit: '100ml milk', p: 3, c: 5, f: 4, kcal: 65 },
  { name: 'Date', unit: '1 pitted', p: 0.4, c: 18, f: 0, kcal: 66 },
  { name: 'Tahini', unit: '1 tbsp', p: 2.6, c: 3.2, f: 8, kcal: 89 },
  { name: 'Eggplant', unit: '100g cooked', p: 0.8, c: 9, f: 0.2, kcal: 35 },
];

const round1 = n => Math.round(n * 10) / 10;
const MACROS = [
  { key: 'protein', dot: 'bg-brand-500', unit: 'g' },
  { key: 'carbs', dot: 'bg-sky-500', unit: 'g' },
  { key: 'fat', dot: 'bg-amber-500', unit: 'g' },
  { key: 'calories', dot: 'bg-ink-700', unit: 'kcal' },
];

// Secondary actions: outlined pill.
const OUTLINE = 'inline-flex items-center justify-center gap-1.5 min-h-11 px-4 py-2 rounded-full border-2 border-ink-900 bg-surface text-sm font-bold text-ink-900 transition-colors hover:bg-paper disabled:opacity-40 disabled:cursor-not-allowed';
// The quiet container every block on the page sits in.
const BLOCK = 'bg-surface rounded-2xl border-2 border-ink-100 p-5 sm:p-6 mb-6';

// Four macro numbers in a row: bold, tabular, units small.
function MacroLine({ p, c, f, kcal, t }) {
  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {[['protein', p, 'g'], ['carbs', c, 'g'], ['fat', f, 'g'], ['calories', kcal, 'kcal']].map(([k, v, u]) => (
        <div key={k} className="flex items-baseline gap-1">
          <dt className="sr-only">{t(`nutrition.macros.${k}`)}</dt>
          <dd className="font-bold text-ink-900 tabular-nums"><span dir="ltr">{v}{t(`nutrition.units.${u}`)}</span></dd>
          <span aria-hidden="true" className="text-ink-500">{t(`nutrition.macros.${k}`)}</span>
        </div>
      ))}
    </dl>
  );
}

// ── Progress bar for a single macro/calorie goal ──────────────────────────────
function GoalBar({ label, dot, value, goal, unit, t }) {
  const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  const over = goal > 0 && value > goal;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-ink-700">
          <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full ${dot}`} /> {label}
          {over && <Tag tone="orange">{t('nutrition.overGoal')}</Tag>}
        </span>
        <span className="text-sm text-ink-500 tabular-nums" dir="ltr">
          <span className="text-lg font-bold text-ink-900">{round1(value)}</span>
          {goal > 0 && <span> / {goal} {unit}</span>}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-ink-100 overflow-hidden">
        <div className={`h-full rounded-full ${over ? 'bg-amber-500' : dot}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Nutrition() {
  usePageTitle('Nutrition');
  const { t, i18n } = useTranslation();
  const lang = i18n?.language;
  const [date, setDate] = useState(() => localISO(new Date()));
  const [entries, setEntries] = useState([]);
  const [totals, setTotals] = useState({ protein: 0, carbs: 0, fat: 0, calories: 0 });
  const [goal, setGoal] = useState({ protein: 0, carbs: 0, fat: 0, calories: 0, water: 2000 });
  const [water, setWater] = useState(0);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');

  const [mode, setMode] = useState('estimate'); // 'estimate' | 'exact'
  const [exact, setExact] = useState({ name: '', protein: '', carbs: '', fat: '', calories: '' });
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(null); // preset object
  const [servings, setServings] = useState(1);

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalForm, setGoalForm] = useState(goal);
  const [showProfile, setShowProfile] = useState(false);

  const isToday = date === localISO(new Date());
  const unitLabel = u => t(`nutrition.units.${u}`);

  function flash(m, type = 'success') {
    setMsg(m); setMsgType(type);
    setTimeout(() => setMsg(''), 3500);
  }

  const load = useCallback(() => {
    setLoading(true);
    authFetch(`${api}/nutrition?date=${date}`)
      .then(r => r.json())
      .then(d => {
        setEntries(d.entries || []);
        setTotals(d.totals || { protein: 0, carbs: 0, fat: 0, calories: 0 });
        setWater(d.water || 0);
        if (d.goal) { setGoal(d.goal); setGoalForm(d.goal); }
      })
      .catch(() => flash(t('nutrition.loadFailed'), 'error'))
      .finally(() => setLoading(false));
  }, [date, t]);

  useEffect(() => { load(); }, [load]);

  async function addEntry(payload) {
    try {
      const res = await authFetch(`${api}/nutrition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, date }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('nutrition.addFailed'));
      setEntries(prev => [...prev, data.entry]);
      setTotals(prev => ({
        protein: prev.protein + data.entry.protein,
        carbs: prev.carbs + data.entry.carbs,
        fat: prev.fat + data.entry.fat,
        calories: prev.calories + data.entry.calories,
      }));
      flash(t('nutrition.added'));
    } catch (e) { flash(e.message, 'error'); }
  }

  function submitExact(e) {
    e.preventDefault();
    if (!exact.name.trim()) return flash(t('nutrition.needName'), 'error');
    addEntry({
      name: exact.name.trim(),
      protein: Number(exact.protein) || 0,
      carbs: Number(exact.carbs) || 0,
      fat: Number(exact.fat) || 0,
      calories: Number(exact.calories) || 0,
      mode: 'exact',
    });
    setExact({ name: '', protein: '', carbs: '', fat: '', calories: '' });
  }

  function autoCalories() {
    const kcal = round1(4 * (Number(exact.protein) || 0) + 4 * (Number(exact.carbs) || 0) + 9 * (Number(exact.fat) || 0));
    setExact(f => ({ ...f, calories: String(kcal) }));
  }

  function submitEstimate() {
    if (!picked) return;
    const q = Number(servings) || 1;
    addEntry({
      name: `${picked.name} × ${q} (${picked.unit})`,
      protein: round1(picked.p * q),
      carbs: round1(picked.c * q),
      fat: round1(picked.f * q),
      calories: round1(picked.kcal * q),
      mode: 'estimate',
    });
    setPicked(null); setServings(1); setSearch('');
  }

  async function deleteEntry(id) {
    const entry = entries.find(e => e.id === id);
    try {
      const res = await authFetch(`${api}/nutrition/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(t('nutrition.deleteFailed'));
      setEntries(prev => prev.filter(e => e.id !== id));
      if (entry) setTotals(prev => ({
        protein: round1(prev.protein - entry.protein),
        carbs: round1(prev.carbs - entry.carbs),
        fat: round1(prev.fat - entry.fat),
        calories: round1(prev.calories - entry.calories),
      }));
    } catch (e) { flash(e.message, 'error'); }
  }

  async function adjustWater(delta) {
    // Optimistic; clamp to >= 0 locally to keep the UI snappy.
    const prev = water;
    setWater(w => Math.max(0, w + delta));
    try {
      const res = await authFetch(`${api}/nutrition/water`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, date }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('nutrition.genericFailed'));
      setWater(data.water);
    } catch (e) { setWater(prev); flash(e.message, 'error'); }
  }

  async function saveGoal(e) {
    e.preventDefault();
    try {
      const res = await authFetch(`${api}/nutrition/goal`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          protein: Number(goalForm.protein) || 0,
          carbs: Number(goalForm.carbs) || 0,
          fat: Number(goalForm.fat) || 0,
          calories: Number(goalForm.calories) || 0,
          water: Number(goalForm.water) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('nutrition.saveFailed'));
      setGoal(data.goal); setEditingGoal(false);
      flash(t('nutrition.goalsUpdated'));
    } catch (e) { flash(e.message, 'error'); }
  }

  const filteredPresets = PRESETS.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const q = Number(servings) || 1;
  const dayLabel = prettyDate(date, t, lang);

  const modeBtn = (value, Icon, label) => (
    <button type="button" onClick={() => setMode(value)} aria-pressed={mode === value}
      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${mode === value ? 'bg-ink-900 text-cream' : 'text-ink-600 hover:text-ink-900'}`}>
      <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {label}
    </button>
  );

  return (
    <>
    <div className="min-h-screen bg-paper">
      <Navbar />
      <main className="pt-28 pb-16 px-4 max-w-3xl mx-auto">

        <PageHeader title={t('nutrition.title')} sub={t('nutrition.sub')} />

        {msg && (
          <div role={msgType === 'error' ? 'alert' : 'status'}
            className={`mb-5 flex items-center gap-2 p-3 rounded-2xl text-sm font-medium ${msgType === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            {msgType === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
            {msg}
          </div>
        )}

        {/* Date navigation */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <button type="button" onClick={() => setDate(d => addDays(d, -1))} className={OUTLINE}>
            <ChevronLeft className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" /> {t('nutrition.prev')}
          </button>
          <div className="text-center">
            <h2 className="text-xl font-bold text-ink-900" aria-live="polite">{dayLabel}</h2>
            {!isToday && (
              <button type="button" onClick={() => setDate(localISO(new Date()))} className="text-sm text-brand-700 font-bold hover:underline">
                {t('nutrition.jumpToday')}
              </button>
            )}
          </div>
          <button type="button" onClick={() => setDate(d => addDays(d, 1))} disabled={isToday} className={OUTLINE}>
            {t('nutrition.next')} <ChevronRight className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Daily totals + goals */}
        <section className={BLOCK} aria-labelledby="nutr-totals">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 id="nutr-totals" className="text-lg font-bold text-ink-900">{t('nutrition.dailyTotals')}</h2>
            <button type="button" onClick={() => { setEditingGoal(o => !o); setGoalForm(goal); }}
              aria-expanded={editingGoal}
              className="inline-flex items-center gap-1.5 text-sm text-ink-700 font-bold hover:text-ink-900 hover:underline">
              <Pencil className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {editingGoal ? t('common.cancel') : t('nutrition.editGoals')}
            </button>
          </div>

          {editingGoal ? (
            <form onSubmit={saveGoal} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {MACROS.map(m => (
                <label key={m.key} className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-ink-700">{t('nutrition.goalFor', { macro: t(`nutrition.macros.${m.key}`), unit: unitLabel(m.unit) })}</span>
                  <input type="number" min="0" className={`${inputClass} tabular-nums`}
                    value={goalForm[m.key]} onChange={e => setGoalForm(f => ({ ...f, [m.key]: e.target.value }))} />
                </label>
              ))}
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-ink-700">{t('nutrition.waterGoal')}</span>
                <input type="number" min="0" step="250" className={`${inputClass} tabular-nums`}
                  value={goalForm.water ?? 2000} onChange={e => setGoalForm(f => ({ ...f, water: e.target.value }))} />
              </label>
              <div className="col-span-2 sm:col-span-4">
                <Button type="submit" size="sm" arrow={false}>{t('nutrition.saveGoals')}</Button>
              </div>
            </form>
          ) : (
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5">
              {MACROS.map(m => (
                <GoalBar key={m.key} label={t(`nutrition.macros.${m.key}`)} dot={m.dot} unit={unitLabel(m.unit)} t={t}
                  value={totals[m.key] || 0} goal={Number(goal[m.key]) || 0} />
              ))}
            </div>
          )}
        </section>

        {/* Auto-calculate targets from a private profile */}
        <section className={BLOCK}>
          <h2>
            <button type="button" onClick={() => setShowProfile(o => !o)} aria-expanded={showProfile}
              className="w-full flex items-center justify-between gap-3 text-start text-lg font-bold text-ink-900">
              <span className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-ink-700" strokeWidth={1.75} aria-hidden="true" /> {t('nutrition.autoTitle')}
              </span>
              {showProfile
                ? <ChevronDown className="w-5 h-5 text-ink-500" strokeWidth={1.75} aria-hidden="true" />
                : <ChevronRight className="w-5 h-5 text-ink-500 rtl:rotate-180" strokeWidth={1.75} aria-hidden="true" />}
            </button>
          </h2>
          {!showProfile && (
            <p className="text-sm text-ink-500 mt-1">{t('nutrition.autoBody')}</p>
          )}
          {showProfile && (
            <div className="mt-5">
              <NutritionProfileForm onSaved={(g) => { if (g) { setGoal(g); setGoalForm(g); } setShowProfile(false); }} />
            </div>
          )}
        </section>

        {/* Water */}
        {(() => {
          const goalMl = Number(goal.water) || 2000;
          const pct = goalMl > 0 ? Math.min(100, Math.round((water / goalMl) * 100)) : 0;
          return (
            <section className={BLOCK} aria-labelledby="nutr-water">
              <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                <h2 id="nutr-water" className="text-lg font-bold text-ink-900 flex items-center gap-2">
                  <Droplet className="w-5 h-5 text-sky-600" strokeWidth={1.75} aria-hidden="true" /> {t('nutrition.water')}
                </h2>
                <span className="text-sm text-ink-500 tabular-nums">
                  <span dir="ltr"><span className="text-lg font-bold text-ink-900">{water}</span> / {goalMl} {unitLabel('ml')}</span>
                  <span> · {t('nutrition.cups', { count: Math.round(water / 250) })}</span>
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-ink-100 overflow-hidden mb-4">
                <div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={() => adjustWater(-250)} disabled={water <= 0} className={OUTLINE}
                  aria-label={t('nutrition.waterRemove', { ml: 250 })}>
                  <Minus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span dir="ltr" className="tabular-nums">250 {unitLabel('ml')}</span>
                </button>
                <Button tone="dark" size="sm" arrow={false} onClick={() => adjustWater(250)} aria-label={t('nutrition.waterAdd', { ml: 250 })}>
                  <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span dir="ltr" className="tabular-nums">250 {unitLabel('ml')}</span>
                </Button>
                <button type="button" onClick={() => adjustWater(500)} className={OUTLINE}
                  aria-label={t('nutrition.waterAdd', { ml: 500 })}>
                  <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span dir="ltr" className="tabular-nums">500 {unitLabel('ml')}</span>
                </button>
              </div>
            </section>
          );
        })()}

        {/* Add entry */}
        <section className={BLOCK} aria-labelledby="nutr-add">
          <h2 id="nutr-add" className="text-lg font-bold text-ink-900 mb-3">{t('nutrition.addFood')}</h2>
          <div className="flex gap-1 bg-surface border-2 border-ink-200 rounded-full p-1 mb-5 w-fit" role="group" aria-label={t('nutrition.addFood')}>
            {modeBtn('estimate', Search, t('nutrition.estimate'))}
            {modeBtn('exact', Pencil, t('nutrition.exact'))}
          </div>

          {mode === 'estimate' ? (
            <div>
              <label className="block mb-3">
                <span className="sr-only">{t('nutrition.searchFoods')}</span>
                <input
                  type="search"
                  className={inputClass}
                  placeholder={t('nutrition.searchFoods')}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2 mb-4 max-h-44 overflow-y-auto p-0.5">
                {filteredPresets.map(p => {
                  const on = picked?.name === p.name;
                  return (
                    <button type="button" key={p.name} onClick={() => setPicked(p)} aria-pressed={on}
                      className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors border-2
                        ${on ? 'bg-ink-900 text-cream border-ink-900' : 'bg-surface text-ink-800 border-ink-200 hover:border-ink-900'}`}>
                      {p.name} <span className={`text-xs font-normal ${on ? 'text-cream' : 'text-ink-500'}`}>{p.unit}</span>
                    </button>
                  );
                })}
                {filteredPresets.length === 0 && (
                  <p className="text-sm text-ink-500">
                    {t('nutrition.noMatch')}{' '}
                    <button type="button" onClick={() => setMode('exact')} className="text-brand-700 font-bold underline">{t('nutrition.enterExact')}</button>
                  </p>
                )}
              </div>

              {picked && (
                <div className="bg-paper rounded-2xl border-2 border-ink-100 p-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-sm font-bold text-ink-900">{picked.name}</span>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setServings(s => Math.max(0.5, round1((Number(s) || 1) - 0.5)))}
                          aria-label={t('nutrition.lessServings')}
                          className="w-9 h-9 grid place-items-center rounded-full border-2 border-ink-900 bg-surface text-ink-900 font-bold hover:bg-paper">
                          <Minus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        </button>
                        <input type="number" step="0.5" min="0.5" value={servings}
                          aria-label={t('nutrition.servings')}
                          onChange={e => setServings(e.target.value)}
                          className="w-16 text-center bg-surface rounded-full py-1.5 text-sm font-bold tabular-nums border-2 border-ink-200 focus:outline-none focus:border-ink-900" />
                        <button type="button" onClick={() => setServings(s => round1((Number(s) || 1) + 0.5))}
                          aria-label={t('nutrition.moreServings')}
                          className="w-9 h-9 grid place-items-center rounded-full border-2 border-ink-900 bg-surface text-ink-900 font-bold hover:bg-paper">
                          <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>
                      <span aria-hidden="true" className="text-sm text-ink-500">{t('nutrition.servings')}</span>
                    </div>
                    <Button size="sm" arrow={false} onClick={submitEstimate}>
                      <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" /> {t('nutrition.add')}
                    </Button>
                  </div>
                  <div className="mt-3">
                    <MacroLine t={t} p={round1(picked.p * q)} c={round1(picked.c * q)} f={round1(picked.f * q)} kcal={round1(picked.kcal * q)} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={submitExact} className="space-y-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-ink-700">{t('nutrition.foodName')}</span>
                <input dir="auto" className={inputClass} placeholder={t('nutrition.foodNamePlaceholder')}
                  value={exact.name} onChange={e => setExact(f => ({ ...f, name: e.target.value }))} required />
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {['protein', 'carbs', 'fat', 'calories'].map(k => (
                  <label key={k} className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold text-ink-700">
                      {t(`nutrition.macros.${k}`)} <span className="font-normal text-ink-500">({unitLabel(k === 'calories' ? 'kcal' : 'g')})</span>
                    </span>
                    <input type="number" min="0" step="0.1" className={`${inputClass} tabular-nums`} placeholder="0"
                      value={exact[k]} onChange={e => setExact(f => ({ ...f, [k]: e.target.value }))} />
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <Button type="submit" arrow={false}>
                  <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" /> {t('nutrition.addEntry')}
                </Button>
                <button type="button" onClick={autoCalories}
                  className="inline-flex items-center gap-1.5 text-sm text-ink-700 font-bold hover:text-ink-900 hover:underline"
                  title={t('nutrition.calcCaloriesHint')}>
                  <Calculator className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t('nutrition.calcCalories')}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Entry list */}
        <h2 className="text-lg font-bold text-ink-900 mb-3">
          {t('nutrition.logFor', { day: dayLabel })}
          {entries.length > 0 && <span className="text-ink-500 font-normal text-base"> · {t('nutrition.items', { count: entries.length })}</span>}
        </h2>
        {loading ? (
          <p className="text-ink-500 text-sm">{t('common.loading')}</p>
        ) : entries.length === 0 ? (
          <div className="bg-surface rounded-2xl border-2 border-ink-100 px-4">
            <EmptyState Art={CreditsArt}
              title={isToday ? t('nutrition.emptyToday') : t('nutrition.emptyDay')}
              body={t('nutrition.emptyBody')} />
          </div>
        ) : (
          <ul className="bg-surface rounded-2xl border-2 border-ink-100 divide-y divide-ink-100 overflow-hidden">
            {entries.map(e => (
              <li key={e.id} className="flex items-center gap-3 ps-5 pe-2 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p dir="auto" className="font-semibold text-ink-900 truncate">{e.name}</p>
                    <Tag tone={e.mode === 'estimate' ? 'sky' : 'cream'}>
                      {e.mode === 'estimate' ? t('nutrition.estTag') : t('nutrition.exactTag')}
                    </Tag>
                  </div>
                  <div className="mt-1">
                    <MacroLine t={t} p={round1(e.protein)} c={round1(e.carbs)} f={round1(e.fat)} kcal={round1(e.calories)} />
                  </div>
                </div>
                <button type="button" onClick={() => deleteEntry(e.id)}
                  className="w-11 h-11 grid place-items-center rounded-full text-ink-500 hover:text-rose-700 hover:bg-paper transition-colors shrink-0"
                  aria-label={t('nutrition.deleteEntry', { name: e.name })} title={t('nutrition.delete')}>
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

      </main>
    </div>
    <SiteFooter />
    </>
  );
}
