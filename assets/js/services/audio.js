// Reciters and offline recitation. Streaming: Islamic Network's audio service. Saving: EveryAyah, which publishes the same
// files and lets a browser store them (tools and tests compare the two). Files are real MP3s in this app's own Cache Storage.
import { deviceGet, deviceSet } from '../core/db.js';
import * as Q from './quran.js';

export const AUDIO_CACHE = 'deenora-audio-v1';
export const RECITERS = [
  { id: 'ar.alafasy', name: 'Mishary Rashid Alafasy', rate: 128, dir: 'Alafasy_128kbps' },
  { id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', rate: 128, dir: 'Husary_128kbps' },
  { id: 'ar.minshawi', name: 'Muhammad Siddiq Al-Minshawi', rate: 128, dir: 'Minshawy_Murattal_128kbps' },
  { id: 'ar.abdulbasitmurattal', name: 'Abdul Basit Abdus-Samad', rate: 192, dir: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'ar.abdurrahmaansudais', name: 'Abdurrahman As-Sudais', rate: 192, dir: 'Abdurrahmaan_As-Sudais_192kbps' },
  { id: 'ar.hudhaify', name: 'Ali Al-Hudhaify', rate: 128, dir: 'Hudhaify_128kbps' },
  { id: 'ar.shaatree', name: 'Abu Bakr Ash-Shaatree', rate: 128, dir: 'Abu_Bakr_Ash-Shaatree_128kbps' },
];
const p3 = (n) => String(n).padStart(3, '0');
export const savedURL = (r, g) => { const x = Q.ref(g); return `https://everyayah.com/data/${r.dir}/${p3(x.s)}${p3(x.a)}.mp3`; };

// What is on this device: 'reciter|surah' -> { n: verses saved, bytes, at }
let index = null; const jobs = new Map(), subs = new Set();
export const onDownloads = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const tell = () => subs.forEach((f) => f());
export async function downloads() { return (index ||= (await deviceGet('audio')) || {}); }
export const job = (r, s) => jobs.get(`${r.id}|${s}`);
export const jobsNow = () => [...jobs.values()];
/** Saves one surah. Resolves 'done', 'stopped', 'full' (no space) or 'failed'; verses already saved are kept and not fetched again. */
export async function download(r, s) {
  const k = `${r.id}|${s}`; if (jobs.has(k)) return 'busy';
  await Q.meta(); await downloads(); const [a, b] = Q.surahSpan(s), total = b - a + 1, j = { r, s, total, n: 0, bytes: 0, ctrl: new AbortController() }; jobs.set(k, j); tell();
  const store = await caches.open(AUDIO_CACHE), queue = Array.from({ length: total }, (_, i) => a + i); let end = 'done';
  const worker = async () => { while (queue.length && end === 'done') { const g = queue.shift(), url = savedURL(r, g);
    try {
      let size; const hit = await store.match(url);
      if (hit) size = (await hit.blob()).size;
      else { const res = await fetch(url, { signal: j.ctrl.signal }); if (!res.ok) throw new Error('audio ' + res.status); const body = await res.blob(); size = body.size; if (size < 500) throw new Error('empty'); await store.put(url, new Response(body, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(size) } })); }
      j.n++; j.bytes += size; tell();
    } catch (e) { if (end === 'done') end = j.ctrl.signal.aborted ? 'stopped' : e.name === 'QuotaExceededError' ? 'full' : 'failed'; } } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  jobs.delete(k); if (j.n) index[k] = { n: j.n, bytes: j.bytes, at: Date.now() }; await deviceSet('audio', index); tell();
  return end;
}
export const cancel = (r, s) => job(r, s)?.ctrl.abort();
export async function remove(r, s) { await Q.meta(); await downloads(); const store = await caches.open(AUDIO_CACHE), [a, b] = Q.surahSpan(s); for (let g = a; g <= b; g++) await store.delete(savedURL(r, g)); delete index[`${r.id}|${s}`]; await deviceSet('audio', index); tell(); }
export async function removeAll() { jobs.forEach((j) => j.ctrl.abort()); await caches.delete(AUDIO_CACHE); index = {}; await deviceSet('audio', index); tell(); }
export const mb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(b >= 1e8 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1000)) + ' KB');
