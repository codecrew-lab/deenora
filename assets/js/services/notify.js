// Reminders: the plan for a day, and the messages shown while DEENORA is open.
// Delivery while it is closed is in push.js.
import { state, PRAYERS } from '../core/store.js';
import { t } from '../core/i18n.js';
import { toast } from '../core/ui.js';
import { zoned, todayKey, weekday, hijri } from '../core/time.js';
import { getDay } from './prayer.js';
import { paused, routePaused, itemPaused, openItems, PAUSES } from '../core/pause.js';
import { habitDue } from './metrics.js';

const FK = 'deenora:fired';
export const supported = () => 'Notification' in window;
export const permission = () => (supported() ? Notification.permission : 'unsupported');
export async function askPermission() { if (!supported()) return 'unsupported'; return Notification.permission === 'default' ? Notification.requestPermission() : Notification.permission; }
const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

/** Everything scheduled for a day: [{ id, min, title, body, route }] in the chosen city's time. */
export async function planFor(k) {
  const r = state.reminders, dow = weekday(k), out = [];
  for (const it of r.items) {
    if (!it.on || !it.time || !it.days.includes(dow)) continue;
    const title = it.label || t('rem.' + it.id), body = it.label ? '' : t('rem.' + it.id + '.body');
    const route = it.route || { morning: 'dhikr', evening: 'dhikr', dua: 'duas' }[it.id] || it.id;
    if (routePaused(route) || itemPaused(it)) continue; // spiritual reminders wait while menstruation mode is on
    const start = toMin(it.time), end = it.every && it.until ? toMin(it.until) : start;
    for (let m = start, n = 0; m <= end && n < 24; m += Math.max(30, it.every || 1440), n++) out.push({ id: `${it.id}@${m}`, min: m, title, body, route });
  }
  for (const hb of openItems(state.habits)) if (hb.remind && habitDue(hb, k) && !hb.done[k]) out.push({ id: 'h' + hb.id, min: toMin(hb.remind), title: hb.name, body: t('rem.habit'), route: 'habits' });
  for (const x of state.tasks) if (x.remind && !x.done && x.due === k && x.dueTime) out.push({ id: 't' + x.id, min: toMin(x.dueTime), title: x.title, body: t('rem.task'), route: 'tasks' });
  const fast = r.ramadan && hijri(k).m === 9;
  if (state.location && (r.prayer || fast) && !(paused() && PAUSES.prayerReminders)) {
    try {
      const { times } = await getDay(k); if (!times) throw 0;
      if (r.prayer) for (const p of PRAYERS) if (times[p]) out.push({ id: 'p' + p, min: toMin(times[p]) - (r.prayerLead || 0), title: t('prayer.' + p), body: r.prayerLead ? t('rem.prayerSoon', { n: r.prayerLead }) : t('rem.prayerNow'), route: 'salah' });
      if (fast) out.push({ id: 'suhoor', min: toMin(times.fajr) - 45, title: t('ram.suhoor'), body: t('rem.suhoor'), route: 'ramadan' }, { id: 'iftar', min: toMin(times.maghrib), title: t('ram.iftar'), body: t('rem.iftar'), route: 'ramadan' });
    } catch { /* times unavailable: nothing is guessed */ }
  }
  return out.filter((x) => x.min >= 0 && x.min < 1440).sort((a, b) => a.min - b.min);
}

// While the Quran is open only prayer, suhoor and iftar messages appear; the rest wait until the reader leaves.
const held = [];
export function releaseHeld() { held.splice(0).slice(-3).forEach(show); }
export async function show(r) {
  if (document.body.classList.contains('reading') && !['salah', 'ramadan'].includes(r.route)) { held.push(r); return; }
  toast(`${r.title}${r.body ? ' — ' + r.body : ''}`, { ms: 8000 });
  if (permission() !== 'granted' || (await import('./push.js')).pushLive()) return; // push delivers it
  const opt = { body: r.body, icon: 'assets/img/icon-192.png', tag: 'deenora-' + r.id, data: { route: r.route } };
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg?.active) await reg.showNotification(r.title, opt); else new Notification(r.title, opt); } catch { /* the in-app message was shown */ }
}
let plan = null, planKey = '';
export function resetPlan() { plan = null; }
export async function check() {
  const k = todayKey(), z = zoned(), now = z.h * 60 + z.mi;
  const r = state.reminders;
  if (!r.prayer && !r.ramadan && !r.items.some((x) => x.on) && !state.habits.some((x) => x.remind) && !state.tasks.some((x) => x.remind)) return;
  if (!plan || planKey !== k + state.updatedAt) { plan = await planFor(k); planKey = k + state.updatedAt; }
  let fired; try { fired = JSON.parse(localStorage.getItem(FK)) || {}; } catch { fired = {}; }
  if (fired.day !== k) fired = { day: k, ids: [] };
  // Anything more than 3 minutes late (tab asleep, app closed) is skipped rather than sent as a burst.
  for (const x of plan) if (x.min <= now && now - x.min <= 3 && !fired.ids.includes(x.id)) { fired.ids.push(x.id); show(x); }
  localStorage.setItem(FK, JSON.stringify(fired));
}
/** Looks right as each minute begins, so a reminder shows on time rather than at the next half-minute look */
export function startReminderEngine() {
  const next = () => setTimeout(() => { next(); check(); }, 60000 - (Date.now() % 60000) + 40);
  check(); next();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
}
