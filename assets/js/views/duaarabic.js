// The Arabic of a dua, for every place a dua is shown. Quranic duas take their verses from the verified
// Tanzil text inside the app (never retyped), so they also appear offline.
import { h, clear } from '../core/dom.js';
import { arabic, splitBasmala } from '../services/quran.js';
import { verseNodes, endMark } from './mushaf.js';

/** Verses of a Quranic dua: [{ s, n, ar }] */
export async function duaVerses(d) {
  const m = await arabic(), out = [];
  for (const ref of d.q) {
    const [s, r] = ref.split(':'), [a, b = a] = r.split('-').map(Number);
    for (let n = a; n <= b; n++) out.push({ s: +s, n, ar: splitBasmala(+s, n, m.get(`${s}:${n}`)).text });
  }
  return out;
}
/** size: '' (card), 'line' (one line in a list) */
export function duaArabic(d, size = '') {
  const p = h('p', { class: `ar dua-ar ${size}`.trim(), lang: 'ar', dir: 'rtl' }, d.ar || '\u00a0');
  if (!d.ar) { p.classList.add('from-quran'); duaVerses(d).then((vs) => { clear(p); vs.forEach((v) => p.append(...verseNodes(v.ar), endMark(v.n), ' ')); }).catch(() => p.remove()); }
  return p;
}
/** A list row: English title, its Arabic underneath */
export const duaRow = (d, ...rest) => h('a', { class: 'row dua-row', href: '#/dua/' + d.id }, h('span', { class: 'grow' }, d.ti, duaArabic(d, 'line')), rest);
