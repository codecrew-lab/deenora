// Optional account + cross-device sync. The app is complete without it.
// Each device keeps the last copy it agreed with the server ("base") and does a three-way merge,
// so entries added on two offline devices are both kept and deletions are respected.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { state, subscribe, replaceAll, update, flush } from '../core/store.js';

const SK = 'deenora:session', BK = 'deenora:base', UK = 'deenora:lastuser';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

export const status = { state: 'off', at: null, error: null }; // off | syncing | ok | error
const watchers = new Set();
export const onStatus = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
const setStatus = (s, error = null) => { status.state = s; status.error = error; if (s === 'ok') status.at = Date.now(); watchers.forEach((f) => f(status)); };
export const session = () => read(SK);

async function api(path, { method = 'GET', body, token, headers = {} } = {}) {
  const res = await fetch(SUPABASE_URL + path, { method, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  if (!res.ok) { const e = new Error(json?.msg || json?.message || json?.error_description || 'request failed'); e.code = json?.error_code || json?.code; e.status = res.status; throw e; }
  return json;
}
const keep = (j) => write(SK, { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000, id: j.user.id, email: j.user.email });

let refreshing = null;
async function token() {
  const s = session();
  if (!s) throw new Error('signed-out');
  if (s.exp - Date.now() > 60000) return s.access;
  refreshing ||= api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })
    .then((j) => { keep(j); return j.access_token; })
    .catch((e) => { if (e.status === 400 || e.status === 401 || e.status === 403) { write(SK, null); setStatus('off'); } throw e; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

const redirect = () => encodeURIComponent(location.origin + location.pathname);
/** Returns 'confirm' when the person must open the emailed link first, or 'in'. */
export async function signUp(email, password) {
  const j = await api('/auth/v1/signup?redirect_to=' + redirect(), { method: 'POST', body: { email, password } });
  if (!j.access_token) return 'confirm';
  keep(j); return 'in';
}
export async function signIn(email, password) { keep(await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); }
export const sendReset = (email) => api('/auth/v1/recover?redirect_to=' + redirect(), { method: 'POST', body: { email } });
export async function setPassword(password) { return api('/auth/v1/user', { method: 'PUT', token: await token(), body: { password } }); }
export async function signOut() { const s = session(); write(SK, null); setStatus('off'); if (s) { try { await api('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }); } catch { /* already gone */ } } }
export async function deleteAccount() { await api('/rest/v1/rpc/delete_my_account', { method: 'POST', token: await token(), body: {} }); write(SK, null); write(BK, null); write(UK, null); setStatus('off'); }
/** True when this device last synced with a different account. */
export const otherAccount = () => { const u = read(UK), s = session(); return !!(u && s && u !== s.id); };
export function adoptAccount() { write(BK, null); replaceAll({}); write(UK, session()?.id); }

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const keyed = (a) => Array.isArray(a) && a.every((x) => isObj(x) && x.id != null);
const COUNTERS = /^(dhikr\.counts|dhikr\.log|quran\.log)\./;
export function merge3(base, mine, theirs, path = '') {
  if (same(mine, theirs)) return mine;
  if (base !== undefined && same(base, mine)) return theirs;
  if (base !== undefined && same(base, theirs)) return mine;
  if (COUNTERS.test(path) && [mine, theirs].every((v) => typeof v === 'number')) return Math.max(0, mine + theirs - (typeof base === 'number' ? base : Math.min(mine, theirs)));
  if (isObj(mine) && isObj(theirs)) {
    const out = {}, b = isObj(base) ? base : {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge3(b[k], mine[k], theirs[k], path ? `${path}.${k}` : k); if (v !== undefined) out[k] = v; }
    return out;
  }
  if (keyed(mine) && keyed(theirs) && (mine.length || theirs.length)) {
    const m = new Map(mine.map((x) => [x.id, x])), th = new Map(theirs.map((x) => [x.id, x])), b = new Map((keyed(base) ? base : []).map((x) => [x.id, x]));
    return [...new Set([...mine.map((x) => x.id), ...theirs.map((x) => x.id)])].map((id) => merge3(b.get(id), m.get(id), th.get(id), path + '[]')).filter((x) => x !== undefined);
  }
  // Edited on one side, deleted on the other: keep the edit. First sync: the account's value wins.
  if (mine === undefined) return theirs;
  if (theirs === undefined) return mine;
  return base === undefined ? theirs : mine;
}

let running = false, again = false, timer, applying = false;
export async function syncNow() {
  const s = session();
  if (!s) return;
  if (running) { again = true; return; }
  running = true; setStatus('syncing');
  try {
    if (otherAccount()) throw new Error('other-account');
    for (let i = 0; i < 4; i++) {
      const tk = await token();
      const [row] = await api('/rest/v1/user_state?select=data,revision', { token: tk });
      const local = JSON.parse(JSON.stringify(state));
      const saved = read(BK), base = saved?.uid === s.id ? saved.data : undefined;
      let merged = local, rev;
      if (row) { merged = merge3(base, local, row.data); merged.updatedAt = Math.max(local.updatedAt || 0, row.data.updatedAt || 0); rev = row.revision; }
      if (!row) {
        try { await api('/rest/v1/user_state', { method: 'POST', token: tk, body: { user_id: s.id, data: merged } }); } catch (e) { if (e.status === 409) continue; throw e; }
      } else if (!same(merged, row.data)) {
        const done = await api(`/rest/v1/user_state?user_id=eq.${s.id}&revision=eq.${rev}`, { method: 'PATCH', token: tk, body: { data: merged }, headers: { Prefer: 'return=representation' } });
        if (!done?.length) continue; // another device saved first: fetch and merge again
      }
      if (session()?.id !== s.id) return;
      // Changes made while the request was in flight are merged on top, never overwritten.
      const now = JSON.parse(JSON.stringify(state)), next = merge3(local, now, merged);
      if (!same(next, now)) {
        applying = true; replaceAll(next); applying = false;
        if (!document.querySelector('.overlay, .focus-mode, .reader, .book-page') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) window.DEENORA?.refreshAll();
      }
      flush(); // this device's own copy is stored before the agreed copy, so a sudden close can never bring a deletion back
      write(BK, { uid: s.id, data: merged }); write(UK, s.id);
      setStatus('ok'); return;
    }
    throw new Error('busy');
  } catch (e) { if (session()) setStatus('error', e.message); }
  finally { running = false; if (again) { again = false; schedule(); } }
}
function schedule(ms = 4000) { if (!session()) return; clearTimeout(timer); timer = setTimeout(syncNow, ms); }

/** Handles the link in confirmation / reset emails. Runs before routing. Returns 'recovery' | 'confirmed' | 'error' | null */
export async function consumeAuthLink() {
  const p = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
  if (p.get('error_code')) { history.replaceState(null, '', location.pathname + '#/settings'); return 'error'; }
  if (!p.get('access_token')) return null;
  history.replaceState(null, '', location.pathname + '#/settings');
  try {
    const user = await api('/auth/v1/user', { token: p.get('access_token') });
    keep({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600, user });
    return p.get('type') === 'recovery' ? 'recovery' : 'confirmed';
  } catch { return 'error'; }
}

export function initSync() {
  subscribe(() => { if (!applying) schedule(); });
  window.addEventListener('online', () => schedule(500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(800); });
  if (session()) syncNow();
}
