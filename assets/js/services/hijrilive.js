// Live Hijri calendar: month starts from the High Judicial Council of Saudi Arabia calendar, served by AlAdhan.
// Checked every few hours while online and kept on the device. The service does not say when a date was confirmed
// by sighting, so the interface never claims that. Dates the user sets always win (core/time.js).
import { state, cache } from '../core/store.js';
import { hijri, todayKey, parseKey, setLiveStarts } from '../core/time.js';

const CK = 'hijri-live', EVERY = 6 * 3600e3;
export const liveInfo = () => cache.get(CK); // { at, starts: { 'year-month': day } }
let busy = null;

export async function refreshHijri(force = false) {
  if (!state.prefs.hijriLive || !navigator.onLine) return false;
  const old = liveInfo();
  if (!force && old && Date.now() - old.at < EVERY) return false;
  return (busy ||= (async () => {
    const before = hijri(todayKey()), { y, m } = parseKey(todayKey()), starts = {};
    // Last month to three ahead, so the current and the next Hijri months are always covered
    for (let i = -1; i <= 3; i++) {
      const d = new Date(Date.UTC(y, m - 1 + i, 1));
      const res = await fetch(`https://api.aladhan.com/v1/gToHCalendar/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}?calendarMethod=HJCoSA`);
      if (!res.ok) throw new Error('hijri ' + res.status);
      for (const x of (await res.json()).data) if (+x.hijri.day === 1) starts[`${+x.hijri.year}-${+x.hijri.month.number}`] = x.gregorian.date.split('-').reverse().join('-');
    }
    const ks = Object.values(starts).sort();
    // Only a sensible run of months (29 or 30 days each) is accepted
    if (ks.length < 3 || ks.some((k, i) => i && ![29, 30].includes(Math.round((Date.parse(k) - Date.parse(ks[i - 1])) / 864e5)))) throw new Error('hijri data');
    cache.set(CK, { at: Date.now(), starts }); setLiveStarts(starts);
    const now = hijri(todayKey());
    return JSON.stringify(old?.starts) !== JSON.stringify(starts) || now.d !== before.d;
  })().catch(() => false).finally(() => { busy = null; }));
}

export function startHijriLive() {
  const run = () => refreshHijri().then((changed) => { if (changed && !document.querySelector('.overlay, .focus-mode, .reader, .book-page') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) window.DEENORA?.refreshAll(); });
  run(); setInterval(run, 30 * 60e3); addEventListener('online', run);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
}
