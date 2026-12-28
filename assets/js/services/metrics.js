// Read-only selectors. Every screen gets its numbers here, so a figure has one definition.
// `null` always means "nothing recorded" and is never turned into a zero for averages.
import { openItems } from '../core/pause.js';
import { state, PRAYERS } from '../core/store.js';
import { addDays, todayKey, weekday, daysInMonth, keyOf, parseKey } from '../core/time.js';
import { t, num } from '../core/i18n.js';

// ---- Spiritual ----
export const prayersOn = (k) => PRAYERS.map((p) => state.prayers[k]?.[p]?.s || null);
export const prayedOn = (k) => prayersOn(k).filter((s) => s === 'done' || s === 'late').length;
export function prayerStats(days) {
  let done = 0, late = 0, missed = 0, untracked = 0;
  for (const k of days) for (const s of prayersOn(k)) { if (s === 'done') done++; else if (s === 'late') late++; else if (s === 'missed') missed++; else untracked++; }
  const tracked = done + late + missed;
  return { done, late, missed, untracked, tracked, rate: tracked ? (done + late) / tracked : null };
}
/** Consecutive days with all five prayed. Today only counts once complete, and never breaks the run. */
export function prayerStreak() {
  let k = todayKey(), n = 0;
  if (prayedOn(k) < 5) k = addDays(k, -1);
  while (prayedOn(k) === 5) { n++; k = addDays(k, -1); }
  return n;
}
export function bestPrayerStreak() {
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(state.prayers).sort()) {
    if (prayedOn(k) === 5) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; prev = k; best = Math.max(best, run); }
  }
  return best;
}
export const quranOn = (k) => state.quran.log[k] || 0;
export const dhikrOn = (k) => state.dhikr.log[k] || 0;

// ---- Wellness ----
export const waterOn = (k) => state.water.reduce((a, w) => a + (w.day === k ? w.ml : 0), 0);
export const exerciseOn = (k) => state.exercise.reduce((a, e) => a + (e.day === k ? e.min : 0), 0);
export const stepsOn = (k) => state.steps[k]?.steps || 0;
export const sleepMin = (e) => Math.round((Date.parse(e.wake + ':00Z') - Date.parse(e.bed + ':00Z')) / 60000);
export const sleepOn = (k) => { const l = state.sleep.filter((e) => e.day === k); return l.length ? l.reduce((a, e) => a + sleepMin(e), 0) : null; };
export const moodOn = (k) => { const l = state.mood.filter((e) => e.day === k); return l.length ? l.reduce((a, e) => a + e.mood, 0) / l.length : null; };
export const journalOn = (k, kind) => state.journal.filter((e) => e.day === k && (!kind || e.kind === kind)).length;
export function weekDays(k = todayKey()) { const start = addDays(k, -weekday(k)); return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }

const OZ = 29.5735;
export function fmtWater(ml, unit = state.prefs.waterUnit) {
  if (unit === 'l') return `${num(ml / 1000, { maximumFractionDigits: 2 })} ${t('unit.l')}`;
  if (unit === 'oz') return `${num(ml / OZ, { maximumFractionDigits: 1 })} ${t('unit.oz')}`;
  return `${num(Math.round(ml))} ${t('unit.ml')}`;
}
export const toMl = (v, unit = state.prefs.waterUnit) => Math.round(unit === 'l' ? v * 1000 : unit === 'oz' ? v * OZ : v);
export const fromMl = (ml, unit = state.prefs.waterUnit) => (unit === 'l' ? +(ml / 1000).toFixed(2) : unit === 'oz' ? +(ml / OZ).toFixed(1) : ml);
export function fmtDur(min) {
  if (min == null) return '—';
  const hh = Math.floor(min / 60), mm = Math.round(min % 60);
  return hh ? (mm ? t('unit.hm', { h: hh, m: mm }) : t('unit.h', { h: hh })) : t('unit.m', { m: mm });
}

// ---- Growth ----
/** 'daily' and 'days' habits are due on set days; 'weekly' ones any day until the weekly count is met. */
export function habitDue(hb, k) {
  if (hb.archived || k < hb.created) return false;
  if (hb.freq.type === 'days') return hb.freq.days.includes(weekday(k));
  if (hb.freq.type === 'weekly') return !!hb.done[k] || habitWeekCount(hb, k) < hb.freq.times;
  return true;
}
export const habitWeekCount = (hb, k = todayKey()) => weekDays(k).filter((d) => hb.done[d]).length;
export function habitsOn(k) { const due = openItems(state.habits).filter((x) => habitDue(x, k)); return { due, done: due.filter((x) => x.done[k]).length }; }
/** Completion over the last n days, counted only from the day the habit was created. */
export function habitRate(hb, n = 30) {
  const today = todayKey(), days = Array.from({ length: n }, (_, i) => addDays(today, -i)).filter((k) => k >= hb.created);
  if (!days.length) return null;
  const done = days.filter((k) => hb.done[k]).length;
  const expected = hb.freq.type === 'weekly' ? Math.max(1, Math.round((days.length / 7) * hb.freq.times)) : hb.freq.type === 'days' ? days.filter((k) => hb.freq.days.includes(weekday(k))).length : days.length;
  return expected ? Math.min(1, done / expected) : null;
}
export function habitStreak(hb) {
  if (hb.freq.type === 'weekly') return null;
  let k = todayKey(), n = 0;
  if (!hb.done[k]) k = addDays(k, -1);
  while (k >= hb.created) {
    if (hb.done[k]) n++;
    else if (hb.freq.type === 'daily' || hb.freq.days.includes(weekday(k))) break;
    k = addDays(k, -1);
  }
  return n;
}
export const tasksDoneOn = (k) => state.tasks.filter((x) => x.done && x.doneDay === k).length;
export const tasksFor = (k) => state.tasks.filter((x) => !x.done && x.due && x.due <= k);
export const sessionsOn = (k, kind) => state.sessions.reduce((a, s) => a + (s.day === k && s.kind === kind ? s.min : 0), 0);
export const pagesOn = (k) => state.sessions.reduce((a, s) => a + (s.day === k ? s.pages || 0 : 0), 0);

export const avg = (list) => { const v = list.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export const sum = (list) => list.reduce((a, b) => a + (b || 0), 0);
export function monthDays(k = todayKey()) { const { y, m } = parseKey(k); return Array.from({ length: daysInMonth(y, m) }, (_, i) => keyOf(y, m, i + 1)); }

// ---- Goals ---- a goal can follow a tracker, so its progress is never typed in twice.
export const GOAL_LINKS = { exercise: exerciseOn, steps: stepsOn, water: waterOn, quran: quranOn, dhikr: dhikrOn, reading: (k) => sessionsOn(k, 'reading'), pages: pagesOn, study: (k) => sessionsOn(k, 'study'), tasks: tasksDoneOn };
export function goalProgress(g) {
  if (!g.link || !GOAL_LINKS[g.link]) return g.progress || 0;
  const last = g.end && g.end < todayKey() ? g.end : todayKey();
  let total = 0;
  for (let k = g.start, i = 0; k <= last && i < 3700; k = addDays(k, 1), i++) total += GOAL_LINKS[g.link](k);
  return total;
}
