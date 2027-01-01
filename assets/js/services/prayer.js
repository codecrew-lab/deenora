// Prayer times. Source of truth: the AlAdhan API (api.aladhan.com), one request per month per
// setting, cached on the device. If the network fails and no cache exists, DEENORA calculates
// on-device with the same method parameters and labels the result clearly.
import { state, cache, PRAYERS } from '../core/store.js';
import { parseKey, keyOf, addDays, wallToInstant, tzOffsetMin, todayKey, hijri } from '../core/time.js';
import { compute, LOCAL_METHODS } from './praycalc.js';

export const METHODS = [
  { id: 3, name: 'Muslim World League', short: 'MWL' },
  { id: 2, name: 'Islamic Society of North America', short: 'ISNA' },
  { id: 5, name: 'Egyptian General Authority of Survey', short: 'Egypt' },
  { id: 4, name: 'Umm al-Qura University, Makkah', short: 'Umm al-Qura' },
  { id: 1, name: 'University of Islamic Sciences, Karachi', short: 'Karachi' },
  { id: 16, name: 'Dubai (UAE)', short: 'Dubai' },
  { id: 8, name: 'Gulf Region', short: 'Gulf' },
  { id: 9, name: 'Kuwait', short: 'Kuwait' },
  { id: 10, name: 'Qatar', short: 'Qatar' },
  { id: 11, name: 'Majlis Ugama Islam Singapura', short: 'Singapore' },
  { id: 17, name: 'JAKIM (Malaysia)', short: 'JAKIM' },
  { id: 20, name: 'Kemenag (Indonesia)', short: 'Kemenag' },
  { id: 13, name: 'Diyanet İşleri Başkanlığı (Türkiye)', short: 'Diyanet' },
  { id: 12, name: 'Union des Organisations Islamiques de France', short: 'UOIF' },
  { id: 14, name: 'Spiritual Administration of Muslims of Russia', short: 'Russia' },
  { id: 15, name: 'Moonsighting Committee Worldwide', short: 'Moonsighting' },
  { id: 7, name: 'Institute of Geophysics, University of Tehran', short: 'Tehran' },
  { id: 0, name: 'Shia Ithna-Ashari, Leva Institute, Qum', short: 'Jafari' },
  { id: 18, name: 'Tunisia', short: 'Tunisia' },
  { id: 19, name: 'Algeria', short: 'Algeria' },
  { id: 21, name: 'Morocco', short: 'Morocco' },
  { id: 22, name: 'Comunidade Islâmica de Lisboa', short: 'Portugal' },
  { id: 23, name: 'Ministry of Awqaf, Jordan', short: 'Jordan' },
];
export const methodName = (id) => METHODS.find((m) => m.id === id)?.name || 'Muslim World League';

/** A sensible starting suggestion by country. The user always sees it and can change it. */
const BY_COUNTRY = { SA: 4, AE: 16, KW: 9, QA: 10, BH: 8, OM: 8, EG: 5, SD: 5, LY: 5, PK: 1, IN: 1, BD: 1, AF: 1, US: 2, CA: 2, MY: 17, ID: 20, SG: 11, TR: 13, FR: 12, RU: 14, IR: 7, JO: 23, MA: 21, DZ: 19, TN: 18, PT: 22 };
export const suggestMethod = (cc) => BY_COUNTRY[cc] ?? 3;
export const activeMethod = () => state.prefs.method ?? suggestMethod(state.location?.cc);

const NAMES = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const clean = (v) => (v || '').slice(0, 5);

function settingsKey(loc) {
  return `${loc.lat},${loc.lng}:${activeMethod()}:${state.prefs.school}:${state.prefs.highLat}`;
}

const inflight = new Map();

/** A month with the user's own minute adjustments applied (the saved timetable is never changed) */
export async function getMonth(y, m) {
  const mo = await rawMonth(y, m), adj = state.prefs.adjust || {};
  if (!Object.values(adj).some(Boolean)) return mo;
  const move = (hm, n) => { if (!hm || !n) return hm; const [h, i] = hm.split(':').map(Number), x = (h * 60 + i + n + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  return { ...mo, adjusted: true, days: Object.fromEntries(Object.entries(mo.days).map(([k, d]) => [k, Object.fromEntries(Object.entries(d).map(([p, v]) => [p, move(v, adj[p])]))])) };
}
/** Month timetable: { days: { 'YYYY-MM-DD': {fajr,...} }, source, tz } */
async function rawMonth(y, m) {
  const loc = state.location;
  if (!loc) throw new Error('no-location');
  const ck = `pt:${settingsKey(loc)}:${y}-${m}`;
  const cached = cache.get(ck);
  if (cached) return { ...cached, source: cached.source === 'device' ? 'device' : 'cache' };
  if (inflight.has(ck)) return inflight.get(ck);
  const p = (async () => {
    try {
      if (!navigator.onLine) throw new Error('offline');
      const url = `https://api.aladhan.com/v1/calendar/${y}/${m}?latitude=${loc.lat}&longitude=${loc.lng}&method=${activeMethod()}&school=${state.prefs.school}&latitudeAdjustmentMethod=${state.prefs.highLat}`;
      const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch(url, { signal: ctrl.signal }); clearTimeout(to);
      if (!res.ok) throw new Error('aladhan ' + res.status);
      const json = await res.json();
      if (json.code !== 200 || !Array.isArray(json.data)) throw new Error('aladhan bad');
      const days = {};
      for (const d of json.data) {
        const [dd, mm, yy] = d.date.gregorian.date.split('-').map(Number);
        const tm = d.timings;
        days[keyOf(yy, mm, dd)] = { fajr: clean(tm.Fajr), sunrise: clean(tm.Sunrise), dhuhr: clean(tm.Dhuhr), asr: clean(tm.Asr), maghrib: clean(tm.Maghrib), isha: clean(tm.Isha), imsak: clean(tm.Imsak) };
      }
      const out = { days, tz: json.data[0]?.meta?.timezone || loc.tz, method: json.data[0]?.meta?.method?.name || methodName(activeMethod()), source: 'online' };
      cache.set(ck, out);
      return out;
    } catch (e) {
      const local = computeMonth(y, m, loc);
      if (local) return local;
      throw e;
    } finally { inflight.delete(ck); }
  })();
  inflight.set(ck, p);
  return p;
}

function computeMonth(y, m, loc) {
  const method = activeMethod();
  if (!LOCAL_METHODS[method]) return null;
  const days = {};
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (let d = 1; d <= n; d++) {
    const off = tzOffsetMin(loc.tz, new Date(Date.UTC(y, m - 1, d, 12))) / 60;
    const k = keyOf(y, m, d);
    const t = compute({ y, m, d, lat: loc.lat, lng: loc.lng, tzOffsetHours: off, method, school: state.prefs.school, highLat: state.prefs.highLat, ramadan: hijri(k).m === 9 });
    if (!t) return null;
    days[k] = t;
  }
  return { days, tz: loc.tz, method: methodName(method), source: 'device' };
}

/** 'night' when the sun stays down all day at this latitude, 'day' when it stays up, else null.
 *  On those days a timetable puts sunrise and Maghrib at the same minute, so DEENORA does not show one. */
export function polarOn(k, lat = state.location?.lat) {
  if (lat == null || Math.abs(lat) < 65) return null;
  const { y, m, d } = parseKey(k);
  const g = (2 * Math.PI / 365.25) * ((Date.UTC(y, m - 1, d, 12) - Date.UTC(2000, 0, 1, 12)) / 86400000);
  const L = 4.89497 + g + 0.033423 * Math.sin(6.24006 + g) + 0.000349 * Math.sin(2 * (6.24006 + g)); // sun's ecliptic longitude
  const dec = Math.asin(0.39778 * Math.sin(L)), ph = lat * Math.PI / 180;
  const cosH = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(ph) * Math.sin(dec)) / (Math.cos(ph) * Math.cos(dec));
  return cosH > 1 ? 'night' : cosH < -1 ? 'day' : null;
}

/** Times for a day. `times` is null on polar days: nothing is guessed. */
export async function getDay(k) {
  const { y, m } = parseKey(k);
  const month = await getMonth(y, m), polar = polarOn(k);
  return { times: polar ? null : month.days[k], polar, tz: month.tz, method: month.method, source: month.source };
}

const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
/** Real instants for a day's times. In northern summers Isha can fall after midnight and Fajr before it,
 *  so times are placed outward from Dhuhr. */
export function instantsFor(k, times, tz) {
  const at = (hm) => { const { y, m, d } = parseKey(k); const [hh, mi] = hm.split(':').map(Number); return wallToInstant(y, m, d, hh, mi, tz); };
  const D = 86400000, o = { dhuhr: at(times.dhuhr) };
  o.sunrise = at(times.sunrise); if (o.sunrise > o.dhuhr) o.sunrise -= D;
  o.fajr = at(times.fajr); if (o.fajr > o.sunrise) o.fajr -= D;
  let prev = o.dhuhr;
  for (const p of ['asr', 'maghrib', 'isha']) { o[p] = at(times[p]); if (o[p] < prev) o[p] += D; prev = o[p]; }
  return o;
}

/** Today + next prayer. Returns { dayKey, today, at, next: { key, at, day }, current, source, method, tz, polar }.
 *  On polar days `today` and `next` are null and `polar` says why. */
export async function getSchedule(now = Date.now()) {
  const tz = state.location?.tz;
  const z = todayKey(tz, new Date(now));
  const today = await getDay(z);
  const base = { dayKey: z, today: today.times, source: today.source, method: today.method, tz, polar: today.polar };
  if (today.polar) return { ...base, at: null, next: null, current: null };
  const events = []; let at = null;
  for (const n of [-1, 0, 1]) {
    const k = addDays(z, n), d = n ? await getDay(k).catch(() => null) : today;
    if (!d?.times) continue;
    const i = instantsFor(k, d.times, tz); if (!n) at = i;
    for (const p of ORDER) events.push({ key: p, at: i[p], day: k });
  }
  events.sort((a, b) => a.at - b.at);
  const next = events.find((e) => e.at > now) || null;
  const current = events.filter((e) => e.at <= now && e.key !== 'sunrise').pop()?.key || 'isha';
  return { ...base, at, next, current };
}

export const prayerLabelKey = (p) => `prayer.${p}`;
export { NAMES as PRAYER_NAMES, PRAYERS };
