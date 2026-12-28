// How Quran text is dressed: surah headers, verse markers and stopping signs.
// The characters themselves are never altered: everything here only wraps them in elements.
import { h, svg } from '../core/dom.js';
import { t, num } from '../core/i18n.js';

export const arDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
/** Stopping signs (waqf) as printed in the Madinah mushaf. */
export const STOPS = { '\u06D8': 'must', '\u06D7': 'better', '\u06DA': 'either', '\u06D6': 'go', '\u06D9': 'no', '\u06DB': 'pair', '\u06DC': 'breath' };
const SIGN = /[\u06D6-\u06DC]/;

/** Verse text as nodes. A stopping sign stays on the same line as its word. */
export function verseNodes(text) {
  const out = [], w = text.split(' ');
  for (let i = 0; i < w.length; i++) {
    const lead = out.length || i ? ' ' : '';
    if (w[i + 1] && w[i + 1].length === 1 && SIGN.test(w[i + 1])) { const k = STOPS[w[i + 1]]; out.push(lead, h('span', { class: 'nb' }, w[i], h('span', { class: 'wq ' + k, title: t('stop.' + k) }, ' ' + w[i + 1]))); i++; }
    else if (w[i] === '\u06DE' || w[i] === '\u06E9') out.push(lead, h('span', { class: 'wq', title: t(w[i] === '\u06E9' ? 'stop.sajdah' : 'stop.rub') }, w[i]));
    else out.push(lead + w[i]);
  }
  return out;
}
/** End-of-verse ornament with its number, kept with the last word. */
export const endMark = (n) => h('span', { class: 'end', 'aria-label': t('mushaf.verse', { n }) }, `\u00a0\u06DD${arDigits(n)}`);

function star(label, lang) {
  const s = svg('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' }), sq = { x: 13, y: 13, width: 38, height: 38, rx: 2 };
  s.append(svg('rect', sq), svg('rect', { ...sq, transform: 'rotate(45 32 32)' }), svg('circle', { cx: 32, cy: 32, r: 17.5 }), svg('circle', { cx: 32, cy: 32, r: 15, class: 'in' }));
  return h('span', { class: 'sh-star', 'aria-hidden': 'true' }, s, h('b', { lang: lang || null, class: String(label).length > 2 ? 'n3' : null }, label));
}
/** The framed title that opens every surah. x: { n, ar, en, meaning, type, count } */
export function surahHead(x, big = false) {
  return h('div', { class: 'surah-head' + (big ? ' big' : '') }, star(num(x.n)),
    h('div', { class: 'sh-mid' }, h('div', { class: 'sh-ar', lang: 'ar', dir: 'rtl' }, x.ar), h(big ? 'h1' : 'h2', { class: 'sh-en' }, x.en, x.meaning !== x.en && h('span', {}, x.meaning)), h('p', {}, `${t('quran.' + x.type.toLowerCase())} · ${t('quran.ayahs', { n: x.count })}`)),
    star(arDigits(x.n), 'ar'));
}
export const stopGuide = () => h('details', { class: 'card fold stop-guide' }, h('summary', {}, h('b', {}, t('stop.title'))),
  h('dl', {}, [...Object.entries(STOPS), ['\u06E9', 'sajdah'], ['\u06DE', 'rub']].map(([c, k]) => h('div', {}, h('dt', { lang: 'ar' }, k === 'sajdah' || k === 'rub' ? c : '\u00a0' + c), h('dd', {}, t('stop.' + k))))), h('p', { class: 'faint' }, t('stop.note')));
