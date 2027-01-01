// Read-only selectors: one definition for each number. `null` means "nothing recorded" and is never counted as zero.
import { state, PRAYERS } from '../core/store.js';
import { todayKey, daysInMonth, keyOf, parseKey } from '../core/time.js';

export const prayersOn = (k) => PRAYERS.map((p) => state.prayers[k]?.[p]?.s || null);
export const prayedOn = (k) => prayersOn(k).filter((s) => s === 'done' || s === 'late').length;
export function prayerStats(days) {
  const c = { done: 0, late: 0, missed: 0, untracked: 0, jam: 0 };
  for (const k of days) for (const p of PRAYERS) { const e = state.prayers[k]?.[p]; c[e?.s || 'untracked']++; if (e?.j && e.s && e.s !== 'missed') c.jam++; }
  return c;
}
export const quranOn = (k) => state.quran.log[k] || 0;
export const dhikrOn = (k) => state.dhikr.log[k] || 0;
export const sum = (list) => list.reduce((a, b) => a + (b || 0), 0);
export function monthDays(k = todayKey()) { const { y, m } = parseKey(k); return Array.from({ length: daysInMonth(y, m) }, (_, i) => keyOf(y, m, i + 1)).filter((d) => d <= todayKey()); }
