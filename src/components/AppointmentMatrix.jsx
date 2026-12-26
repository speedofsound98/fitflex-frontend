// src/components/AppointmentMatrix.jsx
// Weekly appointment slot matrix — used in both StudioDashboard (manage) and StudioProfile (book).
// It also shows the studio's classes in the same grid (a studio may publish its 1:1 sessions as
// classes), bookable from here in view mode and read-only in manage mode.
import authFetch from '../utils/authFetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getTimeRows } from '../utils/timeRows';

const api = import.meta.env.VITE_API_URL;

const DAYS = [0, 1, 2, 3, 4, 5, 6]; // Monday first

function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun
  const diff = (day === 0 ? -6 : 1 - day);
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

const localeOf = (lng) => (lng === 'he' ? 'he-IL' : 'en-US');


const DURATIONS = [30, 45, 60, 90, 120];

// sessionMinutes: the studio's session lengths (settings); the first is the default for a new slot.
// lang: the page language, sent with a booking so the reminder email is in that language.
export default function AppointmentMatrix({ studioId, mode = 'view', userId, openingHour = 9, closingHour = 18, sessionMinutes, lang }) {
  // mode: 'manage' (studio creates/deletes) or 'view' (user books)
  // The manage view sits in the studio dashboard, which is English only for now, so it stays English.
  const { t: tPage, i18n } = useTranslation();
  const t = mode === 'manage' ? i18n.getFixedT('en') : tPage;
  const loc = localeOf(mode === 'manage' ? 'en' : i18n.language);
  const formatDate = (date) => date.toLocaleDateString(loc, { month: 'short', day: 'numeric' });
  const formatHour = (hour) => new Date(2000, 0, 1, hour).toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
  const formatTime = (iso) => new Date(iso).toLocaleTimeString(loc === 'en-US' ? 'en-GB' : loc, { hour: '2-digit', minute: '2-digit' });
  const cost = (n) => (n > 0 ? ` · ${t('appointments.cost', { count: n })}` : ` · ${t('appointments.free')}`);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [slots, setSlots] = useState([]);
  const [classes, setClasses] = useState([]);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('success');

  // For manage mode: new slot form
  const [newSlot, setNewSlot] = useState({ duration_minutes: sessionMinutes?.[0] || 60, capacity: 1, credit_cost: 1, notes: '' });
  const firstSession = sessionMinutes?.[0];
  useEffect(() => {
    if (firstSession) setNewSlot(f => ({ ...f, duration_minutes: firstSession }));
  }, [firstSession]);
  const durations = [...new Set([...(sessionMinutes || []), ...DURATIONS])].sort((a, b) => a - b);

  function flash(m, type = 'success') {
    setMsg(m); setMsgType(type);
    setTimeout(() => setMsg(''), 3000);
  }

  const weekEnd = addDays(weekStart, 6);
  weekEnd.setHours(23, 59, 59);

  const fetchSlots = useCallback(() => {
    const from = weekStart.toISOString();
    const to = weekEnd.toISOString();
    // "Booked by me" is worked out server-side from the session, so send credentials.
    authFetch(`${api}/studios/${studioId}/slots?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then(r => r.json())
      .then(d => setSlots(d.slots || []));
    // Classes in the same week ("my booking" also comes from the session).
    authFetch(`${api}/studios/${studioId}/classes`)
      .then(r => r.json())
      .then(d => setClasses((d.classes || []).filter(c => {
        const t = new Date(c.datetime);
        return t >= weekStart && t <= weekEnd;
      })))
      .catch(() => setClasses([]));
  }, [studioId, weekStart, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchSlots(); }, [fetchSlots]);

  // Group slots by day-of-week index (0=Mon) and hour
  const slotMap = {};
  const items = [
    ...slots.map(s => ({ ...s, kind: 'slot' })),
    ...classes.map(c => ({
      ...c, kind: 'class',
      is_full: c.capacity ? c.booked_count >= c.capacity : false,
      booked_by_user: c.my_booking_id != null,
    })),
  ].sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
  items.forEach(s => {
    const d = new Date(s.datetime);
    const dayIdx = (d.getDay() + 6) % 7; // convert Sun=0 → Mon=0
    const hour = d.getHours();
    if (!slotMap[dayIdx]) slotMap[dayIdx] = {};
    if (!slotMap[dayIdx][hour]) slotMap[dayIdx][hour] = [];
    slotMap[dayIdx][hour].push(s);
  });

  const timeRows = getTimeRows(openingHour, closingHour, items);

  async function createSlot(dayIdx, hour) {
    const day = addDays(weekStart, dayIdx);
    day.setHours(hour, 0, 0, 0);
    try {
      const res = await authFetch(`${api}/studios/${studioId}/slots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newSlot, datetime: day.toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(t('appointments.slotAdded'));
      fetchSlots();
    } catch (e) { flash(e.message, 'error'); }
  }

  async function deleteSlot(slotId) {
    if (!confirm(t('appointments.confirmDelete'))) return;
    await authFetch(`${api}/slots/${slotId}`, { method: 'DELETE' });
    flash(t('appointments.slotDeleted'));
    fetchSlots();
  }

  async function bookSlot(slotId) {
    try {
      const res = await authFetch(`${api}/slots/${slotId}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lang ? { lang } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(t('appointments.booked'));
      fetchSlots();
    } catch (e) { flash(e.message, 'error'); }
  }

  async function bookClass(classId) {
    try {
      const res = await authFetch(`${api}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: classId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(t('appointments.classBooked'));
      fetchSlots();
    } catch (e) { flash(e.message, 'error'); }
  }

  async function cancelClass(bookingId) {
    if (!confirm(t('appointments.confirmCancelClass'))) return;
    try {
      const res = await authFetch(`${api}/bookings/${bookingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t('appointments.cancelFailed'));
      flash(t('appointments.classCancelled'));
      fetchSlots();
    } catch (e) { flash(e.message, 'error'); }
  }

  async function cancelSlot(slotId) {
    if (!confirm(t('appointments.confirmCancel'))) return;
    await authFetch(`${api}/slots/${slotId}/book`, { method: 'DELETE' });
    flash(t('appointments.cancelled'));
    fetchSlots();
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className={`flex items-center gap-2 p-3 rounded-xl text-sm font-medium ${msgType === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
          {msgType === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {msg}
        </div>
      )}

      {/* Week navigation */}
      <div className="flex items-center justify-between">
        <button onClick={() => setWeekStart(d => addDays(d, -7))}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-full border-2 border-ink-900 bg-surface text-sm font-bold text-ink-900 hover:bg-ink-50 transition-colors">
          <ChevronLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" /> {t('appointments.prevWeek')}
        </button>
        <span className="text-sm font-bold text-ink-900 tabular-nums" dir={loc === 'he-IL' ? 'rtl' : 'ltr'}>
          {formatDate(weekStart)} – {formatDate(weekEnd)}
        </span>
        <button onClick={() => setWeekStart(d => addDays(d, 7))}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-full border-2 border-ink-900 bg-surface text-sm font-bold text-ink-900 hover:bg-ink-50 transition-colors">
          {t('appointments.nextWeek')} <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
        </button>
      </div>

      {/* Slot settings (manage mode) */}
      {mode === 'manage' && (
        <div className="bg-surface rounded-2xl border-2 border-ink-100 p-4">
          <p className="text-sm font-bold text-ink-900 mb-3">{t('appointments.newSlot')}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ink-600">{t('appointments.duration')}</span>
              <select className="bg-surface rounded-xl p-2 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
                value={newSlot.duration_minutes} onChange={e => setNewSlot(f => ({...f, duration_minutes: Number(e.target.value)}))}>
                {durations.map(m => <option key={m} value={m}>{t('appointments.minutes', { count: m })}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ink-600">{t('appointments.capacity')}</span>
              <input type="number" min="1" max="20" className="bg-surface rounded-xl p-2 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
                value={newSlot.capacity} onChange={e => setNewSlot(f => ({...f, capacity: Number(e.target.value)}))} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ink-600">{t('appointments.credits')}</span>
              <input type="number" min="0" className="bg-surface rounded-xl p-2 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
                value={newSlot.credit_cost} onChange={e => setNewSlot(f => ({...f, credit_cost: Number(e.target.value)}))} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-ink-600">{t('appointments.note')}</span>
              <input className="bg-surface rounded-xl p-2 text-sm border-2 border-ink-200 focus:outline-none focus:border-ink-900 transition-colors"
                placeholder={t('appointments.notePlaceholder')}
                value={newSlot.notes} onChange={e => setNewSlot(f => ({...f, notes: e.target.value}))} />
            </label>
          </div>
        </div>
      )}

      {/* Matrix */}
      <div className="bg-surface rounded-2xl border-2 border-ink-100 overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm border-collapse">
          <thead>
            <tr className="border-b border-ink-100">
              <th className="px-3 py-3 text-start text-xs text-ink-500 font-medium w-14">{t('appointments.time')}</th>
              {DAYS.map((day, i) => (
                <th key={day} className="px-2 py-3 text-center text-xs font-bold text-ink-800">
                  <div>{addDays(weekStart, i).toLocaleDateString(loc, { weekday: 'short' })}</div>
                  <div className="text-ink-500 font-normal">{formatDate(addDays(weekStart, i))}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timeRows.map(hour => (
              <tr key={hour} className="border-b border-ink-50">
                <td className="px-3 py-2 text-xs text-ink-500 font-medium whitespace-nowrap" dir="ltr">
                  {formatHour(hour)}
                </td>
                {DAYS.map((_, dayIdx) => {
                  const daySlots = slotMap[dayIdx]?.[hour] || [];
                  const isPastDay = addDays(weekStart, dayIdx) < new Date(new Date().setHours(0,0,0,0));

                  return (
                    <td key={dayIdx} className="px-1 py-1 align-top"
                      onClick={() => mode === 'manage' && !isPastDay && createSlot(dayIdx, hour)}
                    >
                      {daySlots.length > 0 ? (
                        <div className="space-y-1">
                          {daySlots.map(slot => {
                            const isFull = slot.is_full;
                            const bookedByUser = slot.booked_by_user;

                            // brand-700 for white text (4.5:1); the calm theme's dark mode makes 700 light, so 500 there.
                            let bg = 'bg-brand-700 hover:bg-brand-800 dark:in-[.theme-calm]:bg-brand-500 cursor-pointer text-white';
                            if (isFull && !bookedByUser) bg = 'bg-ink-100 cursor-not-allowed text-ink-500';
                            if (bookedByUser) bg = 'bg-emerald-700 text-white cursor-pointer';

                            if (slot.kind === 'class') {
                              const past = new Date(slot.datetime) <= new Date();
                              const cbg = mode === 'manage' ? 'bg-brand-100 text-brand-800 cursor-default'
                                : past ? 'bg-ink-100 text-ink-500 cursor-default' : bg;
                              return (
                                <div key={`class-${slot.id}`} data-testid={`class-${slot.id}`}
                                  className={`rounded-xl px-2 py-1.5 text-xs transition select-none ${cbg}`}
                                  onClick={e => {
                                    e.stopPropagation();
                                    if (mode !== 'view' || past) return;
                                    if (bookedByUser) cancelClass(slot.my_booking_id);
                                    else if (!isFull) bookClass(slot.id);
                                  }}
                                >
                                  <div className="font-semibold truncate" dir="auto">{slot.name}</div>
                                  <div className="opacity-80">
                                    {formatTime(slot.datetime)}
                                    {slot.capacity ? ` · ${slot.booked_count}/${slot.capacity}` : ''}
                                    {cost(slot.credit_cost)}
                                  </div>
                                  {mode === 'manage' && <div className="opacity-60 text-xs mt-0.5">{t('appointments.classInManage')}</div>}
                                  {mode === 'view' && !past && bookedByUser && <div className="text-xs mt-0.5">✓ {t('appointments.bookedCancel')}</div>}
                                  {mode === 'view' && !past && isFull && !bookedByUser && <div className="text-xs mt-0.5">{t('appointments.full')}</div>}
                                </div>
                              );
                            }

                            return (
                              <div key={slot.id}
                                className={`rounded-xl px-2 py-1.5 text-xs transition select-none ${bg}`}
                                onClick={e => {
                                  e.stopPropagation();
                                  if (mode === 'manage') { deleteSlot(slot.id); }
                                  else if (mode === 'view' && bookedByUser) { cancelSlot(slot.id); }
                                  else if (mode === 'view' && !isFull) { bookSlot(slot.id); }
                                }}
                              >
                                <div className="font-semibold">
                                  {slot.booked_count}/{slot.capacity}
                                  {cost(slot.credit_cost)}
                                </div>
                                {slot.notes && <div className="truncate opacity-80">{slot.notes}</div>}
                                {slot.duration_minutes !== 60 && <div className="opacity-70">{t('appointments.minutes', { count: slot.duration_minutes })}</div>}
                                {mode === 'manage' && <div className="opacity-60 text-xs mt-0.5">✕ {t('appointments.delete')}</div>}
                                {mode === 'view' && bookedByUser && <div className="text-xs mt-0.5">✓ {t('appointments.bookedCancel')}</div>}
                                {mode === 'view' && isFull && !bookedByUser && <div className="text-xs mt-0.5">{t('appointments.full')}</div>}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        mode === 'manage' && !isPastDay ? (
                          <div className="h-10 rounded-xl border-2 border-dashed border-ink-100 hover:border-brand-300 hover:bg-brand-50 transition cursor-pointer" />
                        ) : null
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {mode === 'manage' && slots.length === 0 && (
          <div className="px-6 py-4 text-center text-ink-500 text-xs">
            {t('appointments.emptyManage')}
          </div>
        )}
      </div>

      {mode === 'view' && (
        <div className="flex flex-wrap gap-4 text-xs text-ink-600">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded border border-ink-900/40 bg-brand-700 dark:in-[.theme-calm]:bg-brand-500 inline-block" /> {t('appointments.available')}</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded border border-ink-900/40 bg-emerald-700 inline-block" /> {t('appointments.yours')}</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded border border-ink-900/40 bg-ink-100 inline-block" /> {t('appointments.full')}</span>
        </div>
      )}
    </div>
  );
}
