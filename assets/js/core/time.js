// Time-zone and calendar helpers. All prayer logic runs in the chosen city's time zone,
// so the app behaves correctly even if the device is set to another zone.
import { state, cache } from './store.js';
import { lang } from './i18n.js';

export const deviceTZ = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const activeTZ = () => state.location?.tz || deviceTZ();

const partsCache = new Map();
function fmtParts(tz) {
  if (!partsCache.has(tz)) {
    partsCache.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }
  return partsCache.get(tz);
}

/** Wall-clock fields for an instant in a zone */
export function zoned(date = new Date(), tz = activeTZ()) {
  const p = {};
  for (const { type, value } of fmtParts(tz).formatToParts(date)) p[type] = value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
}

/** Offset of tz from UTC in minutes at an instant */
export function tzOffsetMin(tz, date = new Date()) {
  const z = zoned(date, tz);
  const asUTC = Date.UTC(z.y, z.m - 1, z.d, z.h, z.mi, z.s);
  return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** Instant (ms) for a wall-clock time in a zone */
export function wallToInstant(y, m, d, h, mi, tz = activeTZ()) {
  let guess = Date.UTC(y, m - 1, d, h, mi);
  const off1 = tzOffsetMin(tz, new Date(guess));
  let t = guess - off1 * 60000;
  const off2 = tzOffsetMin(tz, new Date(t));
  if (off2 !== off1) t = guess - off2 * 60000;
  return t;
}

export const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export function todayKey(tz = activeTZ(), now = new Date()) { const z = zoned(now, tz); return keyOf(z.y, z.m, z.d); }
export function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return { y, m, d }; }
/** Shift a date key by n days (calendar arithmetic, zone-independent) */
export function addDays(k, n) {
  const { y, m, d } = parseKey(k);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return keyOf(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
export function weekday(k) { const { y, m, d } = parseKey(k); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
export function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
export function diffDays(a, b) { const A = parseKey(a), B = parseKey(b); return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 86400000); }
const utcNoon = (k) => { const { y, m, d } = parseKey(k); return new Date(Date.UTC(y, m - 1, d, 12)); };

const locale = () => (lang() === 'ar' ? 'ar' : 'en-GB');

export function fmtDate(k, opts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat(locale(), { ...opts, timeZone: 'UTC' }).format(utcNoon(k));
}

/** Format an "HH:MM" (24h) string in the user's clock preference */
export function fmtHM(hm) {
  if (!hm) return '—';
  const [h, mi] = hm.split(':').map(Number);
  if (state.prefs.clock === '24') return `${pad(h)}:${pad(mi)}`;
  const suffix = lang() === 'ar' ? (h < 12 ? 'ص' : 'م') : (h < 12 ? 'AM' : 'PM');
  return `${((h + 11) % 12) + 1}:${pad(mi)} ${suffix}`;
}

export function fmtCountdown(ms) {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return hh > 0 ? `${hh}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`;
}

// ---- Hijri (Umm al-Qura, computed by the browser; local moon sighting may differ) ----
const hijriFmtCache = new Map();
function hijriFmt(loc, opts) {
  const k = loc + JSON.stringify(opts);
  if (!hijriFmtCache.has(k)) {
    try { hijriFmtCache.set(k, new Intl.DateTimeFormat(`${loc}-u-ca-islamic-umalqura`, { ...opts, timeZone: 'UTC' })); }
    catch { hijriFmtCache.set(k, new Intl.DateTimeFormat(`${loc}-u-ca-islamic`, { ...opts, timeZone: 'UTC' })); }
  }
  return hijriFmtCache.get(k);
}
function calcHijri(k) {
  const adj = addDays(k, state.prefs.hijriAdjust || 0);
  const p = {};
  for (const { type, value } of hijriFmt('en', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(utcNoon(adj))) p[type] = value;
  return { d: parseInt(p.day, 10), m: parseInt(p.month, 10), y: parseInt(p.year, 10) };
}
let liveStarts = cache.get('hijri-live')?.starts || {};
export const setLiveStarts = (s) => { liveStarts = s; };
/** Month starts in force: the live calendar (unless switched off or shifted by hand), then the user's own dates on top. */
const starts = () => ({ ...(state.prefs.hijriLive && !state.prefs.hijriAdjust ? liveStarts : {}), ...state.prefs.hijriStarts });

/** Hijri date for a day: calculated, then corrected by the live calendar and by any month start the user set. */
export function hijri(k) {
  const c = calcHijri(k), set = starts();
  if (!Object.keys(set).length) return c;
  const day = (from) => Math.min(30, diffDays(from, k) + 1);
  const own = set[`${c.y}-${c.m}`], ny = c.m === 12 ? c.y + 1 : c.y, nm = c.m === 12 ? 1 : c.m + 1, next = set[`${ny}-${nm}`];
  if (next && k >= next) return { d: day(next), m: nm, y: ny };
  const start = addDays(k, 1 - c.d);
  if (own && k < own) { // the new month has not begun here yet
    const e = addDays(start, -1), p = calcHijri(e);
    return { d: day(set[`${p.y}-${p.m}`] || addDays(e, 1 - p.d)), m: p.m, y: p.y };
  }
  return own ? { ...c, d: day(own) } : c;
}
/** First day of a month before the user's own choice: live if known, otherwise calculated. Near `k`. */
export function calcStart(y, m, k) {
  if (state.prefs.hijriLive && !state.prefs.hijriAdjust && liveStarts[`${y}-${m}`]) return liveStarts[`${y}-${m}`];
  for (let i = -40; i <= 40; i++) { const x = addDays(k, i), c = calcHijri(x); if (c.y === y && c.m === m && c.d === 1) return x; } return null; }
export const HIJRI_MONTHS_EN = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'];
export const HIJRI_MONTHS_AR = ['مُحَرَّم', 'صَفَر', 'رَبِيع الأوَّل', 'رَبِيع الآخِر', 'جُمَادَى الأُولَى', 'جُمَادَى الآخِرَة', 'رَجَب', 'شَعْبَان', 'رَمَضَان', 'شَوَّال', 'ذُو القَعْدَة', 'ذُو الحِجَّة'];
export function fmtHijri(k) {
  const { d, m, y } = hijri(k);
  return lang() === 'ar'
    ? `${d.toLocaleString('ar')} ${HIJRI_MONTHS_AR[m - 1]} ${y.toLocaleString('ar', { useGrouping: false })} هـ`
    : `${d} ${HIJRI_MONTHS_EN[m - 1]} ${y} AH`;
}
/** Find the Gregorian key on/after `fromKey` where the Hijri date equals (m, d). Searches ~400 days. */
export function findHijri(m, d, fromKey = todayKey(), span = 400) {
  for (let i = 0; i <= span; i++) {
    const k = addDays(fromKey, i);
    const hd = hijri(k);
    if (hd.m === m && hd.d === d) return k;
  }
  return null;
}
