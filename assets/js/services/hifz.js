// Hifz: what is memorised, how well, and what to revise. Everything is counted in real ayah numbers (services/quran.js),
// so a page, juz or surah is always the true one. All of it stays on this device unless the user turns sync on.
import { state, update } from '../core/store.js';
import { uid } from '../core/dom.js';
import { todayKey, addDays, weekday } from '../core/time.js';
import * as Q from './quran.js';

export const LEVELS = [1, 2, 3]; // weak, needs revision, strong
export const mark = (g) => { const { s, a } = Q.ref(g); return +(state.hifz.marks[s]?.[a - 1] || 0); };
const setIn = (h, from, to, v) => { for (let n = Q.ref(from).s; n <= Q.ref(to).s; n++) { const [a, b] = Q.surahSpan(n), x = [...(h.marks[n] || '').padEnd(b - a + 1, '0')]; for (let g = Math.max(a, from); g <= Math.min(b, to); g++) x[g - a] = typeof v === 'function' ? v(+x[g - a]) : v; const s = x.join(''); if (/[1-3]/.test(s)) h.marks[n] = s; else delete h.marks[n]; } };
export const setMarks = (from, to, v) => update((s) => setIn(s.hifz, from, to, v));
/** Counts per level in a range */
export function tally(from = 1, to = Q.AYAHS) { const c = [0, 0, 0, 0]; for (let n = Q.ref(from).s; n <= Q.ref(to).s; n++) { const [a, b] = Q.surahSpan(n), x = state.hifz.marks[n]; const lo = Math.max(a, from), hi = Math.min(b, to); if (!x) { c[0] += hi - lo + 1; continue; } for (let g = lo; g <= hi; g++) c[+x[g - a] || 0]++; } return c; }
/** Unbroken stretches of ayahs that pass the test, split at page ends */
export function stretches(test, max = 400) { const out = []; let from = 0; for (let g = 1; g <= Q.AYAHS + 1 && out.length < max; g++) { const ok = g <= Q.AYAHS && test(mark(g)); if (ok && from && Q.pageAt(g) !== Q.pageAt(from)) { out.push([from, g - 1]); from = g; } else if (ok && !from) from = g; else if (!ok && from) { out.push([from, g - 1]); from = 0; } } return out; }
export const memorised = () => { const out = []; for (const [s, x] of Object.entries(state.hifz.marks)) { const a = Q.surahSpan(+s)[0]; for (let i = 0; i < x.length; i++) if (x[i] !== '0') out.push(a + i); } return out; };

// ---- Sessions ----
/** kind: 'learn' | 'revise' | 'test' | 'listen'; level 1–3 updates the marks for that range */
export function record({ kind, from, to, level, min = null, plan = null }) { const x = { id: uid(), day: todayKey(), at: Date.now(), kind, from, to, level: level || null, min, plan }; update((s) => { s.hifz.sessions.unshift(x); s.hifz.sessions.length = Math.min(s.hifz.sessions.length, 1500); if (level) setIn(s.hifz, from, to, level); }); return x; }
export const sessionsOn = (k) => state.hifz.sessions.filter((x) => x.day === k);

// ---- Plans ---- { id, name, from, to, unit: 'page'|'juz'|'surah'|'ayah', amount, days: [0–6], pos, lastDay, lastFrom, rounds, on }
const unitEnd = { page: (g) => Q.pageSpan(Q.pageAt(g))[1], juz: (g) => Q.juzSpan(Q.juzAt(g))[1], surah: (g) => Q.surahSpan(Q.ref(g).s)[1], ayah: (g) => g };
/** The portion that starts at g */
export function portion(p, g = p.pos) { let e = g - 1; for (let i = 0; i < p.amount && e < p.to; i++) e = unitEnd[p.unit](e + 1); return [g, Math.min(e, p.to)]; }
const after = (p, [, e]) => (e >= p.to ? p.from : e + 1);
export const dueOn = (p, k) => p.on && p.days.includes(weekday(k));
export const doneOn = (p, k) => p.lastDay === k;
/** Today's work: what is due, and whether it is done */
export const today = (k = todayKey()) => state.hifz.plans.filter((p) => dueOn(p, k)).map((p) => ({ plan: p, done: doneOn(p, k), span: doneOn(p, k) ? [p.lastFrom, p.lastTo] : portion(p) }));
export function upcoming(n = 7) { const out = [], pos = new Map(state.hifz.plans.map((p) => [p.id, p.pos])); for (let i = 0; i < n; i++) { const k = addDays(todayKey(), i); for (const p of state.hifz.plans) { if (!dueOn(p, k) || (!i && doneOn(p, k))) continue; const s = portion(p, pos.get(p.id)); pos.set(p.id, after(p, s)); if (i) out.push({ day: k, plan: p, span: s }); } } return out; }
export function complete(id, level, min) { const p = state.hifz.plans.find((x) => x.id === id); if (!p) return; const sp = portion(p); record({ kind: 'revise', from: sp[0], to: sp[1], level, min, plan: id }); update((s) => { const q = s.hifz.plans.find((x) => x.id === id); q.pos = after(q, sp); if (sp[1] >= q.to) q.rounds = (q.rounds || 0) + 1; q.lastDay = todayKey(); [q.lastFrom, q.lastTo] = sp; }); }
export const addPlan = (p) => update((s) => s.hifz.plans.push({ id: uid(), rounds: 0, lastDay: null, on: true, pos: p.from, ...p }));
/** Pages a day needed to revise the whole Quran in so many days */
export const pagesFor = (days) => Math.max(1, Math.ceil(Q.PAGES / days));
export function lengthOf([a, b]) { const n = b - a + 1, pages = Q.pageAt(b) - Q.pageAt(a) + 1; return { ayahs: n, pages }; }
