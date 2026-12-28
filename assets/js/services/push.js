// Reminders that arrive when DEENORA is closed (Web Push).
// The server receives this browser's delivery address and a list of times. Nothing else: the words of each
// reminder stay on this device and sw.js looks them up when the signal arrives.
import { SUPABASE_URL, SUPABASE_KEY, PUSH_KEY } from './config.js';
import { subscribe } from '../core/store.js';
import { t } from '../core/i18n.js';
import { todayKey, addDays, parseKey, wallToInstant } from '../core/time.js';
import { planFor, askPermission, permission } from './notify.js';

const FK = 'deenora:push', DAYS = 14, MAX = 500;
const read = () => { try { return JSON.parse(localStorage.getItem(FK)) || {}; } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(FK, JSON.stringify(o)); } catch { /* full */ } };
export const pushReady = () => !!PUSH_KEY;
export const pushSupported = () => pushReady() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushOn = () => pushReady() && read().on === true && permission() === 'granted';
/** True while the server holds the current plan, so the page must not show the same reminder twice */
export const pushLive = () => pushOn() && read().ok === true;
const watchers = new Set();
export const onPush = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
const set = (o) => { write({ ...read(), ...o }); watchers.forEach((f) => f()); };

async function rpc(name, body) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('push ' + r.status);
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function subscription() {
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(PUSH_KEY) });
}

let testAt = 0;
async function build() {
  const now = Date.now(), plan = {};
  const add = (at, x) => { const m = Math.round(at / 60000); if (m * 60000 > now) (plan[m] ||= []).push(x); };
  for (let i = 0; i < DAYS; i++) {
    const k = addDays(todayKey(), i), { y, m, d } = parseKey(k);
    for (const x of await planFor(k)) add(+wallToInstant(y, m, d, Math.floor(x.min / 60), x.min % 60), { title: x.title, body: x.body, route: x.route });
  }
  if (testAt > now) add(testAt, { test: true, route: 'reminders' });
  return Object.fromEntries(Object.entries(plan).sort((a, b) => a[0] - b[0]).slice(0, MAX));
}

let running = null, again = false;
export function syncPush(force = false) {
  if (!pushOn()) return Promise.resolve(false);
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      const plan = await build(), minutes = Object.keys(plan).map(Number), text = JSON.stringify(plan), s = await subscription();
      if (!pushOn()) return false;
      await (await caches.open('deenora-plan')).put('plan', new Response(text));
      const sig = s.endpoint + minutes.join(), o = read();
      if (force || !o.ok || o.sig !== sig || Date.now() - (o.at || 0) > 432e5) {
        const j = s.toJSON();
        await rpc('push_save', { p_endpoint: s.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_minutes: minutes });
        set({ ok: true, sig, at: Date.now() });
      }
      return true;
    } catch { set({ ok: false }); return false; } finally { running = null; if (again) { again = false; later(); } }
  })();
  return running;
}
let timer; const later = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(syncPush, ms); };

/** Returns 'on' | 'denied' | 'default' | 'unsupported' | 'failed' */
export async function enablePush() {
  if (!pushSupported()) return 'unsupported';
  const p = await askPermission(); if (p !== 'granted') return p;
  set({ on: true });
  return (await syncPush(true)) ? 'on' : 'failed';
}
export async function disablePush() {
  if (!read().on) return;
  set({ on: false, ok: false, sig: null });
  try { const reg = await navigator.serviceWorker.getRegistration(), s = await reg?.pushManager.getSubscription(); if (s) { await s.unsubscribe(); await rpc('push_remove', { p_endpoint: s.endpoint }); } } catch { /* an ended subscription is also removed by the server */ }
  try { await caches.delete('deenora-plan'); } catch { /* nothing saved */ }
}
/** One notification straight away from this device, then one through the server to prove the closed-app route */
export async function testPush() {
  try { await (await navigator.serviceWorker.ready).showNotification(t('rem.testNow'), { body: t('rem.testNowBody'), icon: 'assets/img/icon-192.png', badge: 'assets/img/badge-96.png', tag: 'deenora-test', data: { route: 'reminders' } }); } catch { /* the second one still comes */ }
  testAt = (Math.floor(Date.now() / 60000) + 1) * 60000; if (testAt - Date.now() < 8000) testAt += 60000; if (running) await running;
  return syncPush(true);
}
export function startPush() {
  subscribe(() => later()); window.addEventListener('online', () => later(800));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') later(800); });
  later(1500);
}
