// One recitation player for the whole app. It keeps playing while other pages are opened and with the screen off where the
// phone allows it. Downloaded verses are used first; otherwise the verse streams.
import { state, update } from '../core/store.js';
import * as Q from './quran.js';
import { AUDIO_CACHE, savedURL, RECITERS } from './audio.js';

export const P = { on: false, paused: false, loading: false, g: 0, from: 0, to: 0, each: 1, loops: 1, said: 0, round: 1, rate: 1, error: false };
const el = new Audio(), subs = new Set(); let token = 0, blob = null;
el.preload = 'auto';
export const onPlayer = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const tell = () => subs.forEach((f) => f(P));
export const reciter = () => RECITERS.find((r) => r.id === state.prefs.reciter) || RECITERS[0];

async function source(r, g) {
  try { const hit = await (await caches.open(AUDIO_CACHE)).match(savedURL(r, g)); if (hit) { const b = await hit.blob(); return (blob = URL.createObjectURL(b)); } } catch { /* stream it */ }
  return `https://cdn.islamic.network/quran/audio/${r.rate}/${r.id}/${g}.mp3`;
}
async function start(g) {
  const mine = ++token; P.g = g; P.on = true; P.paused = false; P.loading = true; P.error = false; tell();
  const old = blob; blob = null; const src = await source(reciter(), g); if (mine !== token) { if (src.startsWith('blob:')) URL.revokeObjectURL(src); return; }
  el.src = src; el.playbackRate = P.rate; if (old) URL.revokeObjectURL(old);
  try { await el.play(); } catch (e) { if (mine === token && e.name !== 'AbortError') { P.paused = true; P.loading = false; P.error = e.name !== 'NotAllowedError'; tell(); } }
  if (mine === token) { media(); ahead(g); }
}
/** Ask for the next verse early so there is no gap */
function ahead(g) { const n = g + 1; if (P.each === 1 && n <= P.to && navigator.onLine) { const a = new Audio(); a.preload = 'auto'; source(reciter(), n).then((s) => { if (!s.startsWith('blob:')) a.src = s; else URL.revokeObjectURL(s); }); } }
el.addEventListener('playing', () => { P.loading = false; P.paused = false; P.error = false; tell(); });
el.addEventListener('waiting', () => { P.loading = true; tell(); });
el.addEventListener('pause', () => { if (P.on && !el.ended) { P.paused = true; tell(); } });
el.addEventListener('error', () => { if (P.on && el.getAttribute('src')) { P.loading = false; P.paused = true; P.error = true; tell(); } });
el.addEventListener('ended', () => {
  if (++P.said < P.each) { el.currentTime = 0; el.play().catch(() => {}); tell(); return; }
  P.said = 0;
  if (P.g < P.to) return start(P.g + 1);
  if (P.round < P.loops) { P.round++; return start(P.from); }
  stop();
});
/** each: times to repeat every ayah; loops: times to repeat the whole range */
export async function play({ from, to = from, at = from, each = 1, loops = 1 }) { await Q.meta(); Object.assign(P, { from, to, each, loops, said: 0, round: 1 }); return start(at); }
export function stop() { token++; P.on = false; P.paused = false; P.loading = false; P.g = 0; el.pause(); el.removeAttribute('src'); if (blob) { URL.revokeObjectURL(blob); blob = null; } if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; tell(); }
export function toggle() { if (!P.on) return; if (P.paused) { if (P.error) return start(P.g); el.play().catch(() => {}); } else el.pause(); }
export function skip(d) { const g = P.g + d; if (P.on && g >= P.from && g <= P.to) { P.said = 0; start(g); } }
export function setRate(r) { P.rate = r; el.playbackRate = r; tell(); }
export function setReciter(id) { update((s) => { s.prefs.reciter = id; }); if (P.on) start(P.g); else tell(); }
export function setRepeat(each, loops) { P.each = each; P.loops = loops; P.said = 0; P.round = 1; tell(); }
function media() {
  if (!('mediaSession' in navigator)) return; const m = navigator.mediaSession;
  m.metadata = new MediaMetadata({ title: Q.label(P.g), artist: reciter().name, album: 'DEENORA', artwork: [{ src: new URL('assets/img/icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] }); m.playbackState = 'playing';
  for (const [k, f] of [['play', toggle], ['pause', toggle], ['stop', stop], ['previoustrack', () => skip(-1)], ['nexttrack', () => skip(1)]]) try { m.setActionHandler(k, f); } catch { /* not offered here */ }
}
