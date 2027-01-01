// How Quran text is dressed: verses, verse numbers, surah headers, stopping signs and tajweed colours.
// The characters themselves are never altered: everything here only wraps them in elements or paints over them.
import { h, svg } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import * as Q from '../services/quran.js';

export const arDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
/** Stopping signs (waqf) as printed in the Madinah mushaf. */
export const STOPS = { '\u06D8': 'must', '\u06D7': 'better', '\u06DA': 'either', '\u06D6': 'go', '\u06D9': 'no', '\u06DB': 'pair', '\u06DC': 'breath' };
const isSign = (w) => w && w.length === 1 && /[\u06D6-\u06DC]/.test(w), isMark = (w) => w === '\u06DE' || w === '\u06E9';

// Tajweed colours are painted with the browser's highlight layer, so letters stay joined and the text is not cut up.
const HL = globalThis.Highlight && CSS.highlights ? Object.fromEntries(['g', 'k', 'd', 'i', 'q'].map((r) => { const x = new Highlight(); CSS.highlights.set('tj-' + r, x); return [r, x]; })) : null;
export const canColour = !!HL;
const painted = new WeakMap();

/** One verse. Words carry data-i (their place in the verse); opt: { tj: tajweed map or null, pill: show the verse number } */
export function verseEl(g, map, { tj = null, pill = true, marked = false } = {}) {
  const { s, a } = Q.ref(g), { text, cut } = Q.splitBasmala(s, a, map.get(`${s}:${a}`)), w = text.split(' ');
  const el = h('span', { class: 'v', 'data-g': g }), at = []; let pos = cut, wi = 0, last = null;
  const put = (box, str) => { const n = document.createTextNode(str); at.push([pos, n]); pos += str.length; box.append(n); };
  for (let i = 0; i < w.length; i++) {
    if (i) put(el, ' ');
    if (isMark(w[i])) { last = h('span', { class: 'wq', title: t(w[i] === '\u06E9' ? 'stop.sajdah' : 'stop.rub') }); put(last, w[i]); el.append(last); continue; }
    const word = Q.isWord(w[i]), box = h('span', { class: word ? 'w' : null, 'data-i': word ? wi++ : null }); put(box, w[i]); last = box;
    if (isSign(w[i + 1])) { const k = STOPS[w[++i]], sign = h('span', { class: 'wq', title: t('stop.' + k) }); put(sign, ' ' + w[i]); last = h('span', { class: 'nb' }, box, sign); }
    el.append(last);
  }
  if (pill) { const p = h('span', { class: 'vn' + (marked ? ' bk' : ''), 'aria-label': t('mushaf.verse', { n: a }) }, num(a)); if (last.className === 'nb') last.append(p); else { const nb = h('span', { class: 'nb' }); last.replaceWith(nb); nb.append(last, p); } }
  const marks = HL && tj?.get(`${s}:${a}`);
  if (marks) painted.set(el, marks.filter(([st]) => st >= cut).map(([st, en, r]) => { const find = (x) => { let k = at.length - 1; while (at[k][0] > x) k--; return [at[k][1], x - at[k][0]]; }, R = new Range(), [n1, o1] = find(st), [n2, o2] = find(en - 1); R.setStart(n1, o1); R.setEnd(n2, o2 + 1); HL[r].add(R); return [r, R]; }));
  return el;
}
/** Before verses leave the page: their colours go with them */
export function release(root) { if (HL) root.querySelectorAll('.v').forEach((v) => painted.get(v)?.forEach(([r, R]) => HL[r].delete(R))); }

/** Short verse text for duas and lists */
export function verseNodes(text) {
  const out = [], w = text.split(' ');
  for (let i = 0; i < w.length; i++) {
    const lead = i ? ' ' : '';
    if (isSign(w[i + 1])) { out.push(lead, h('span', { class: 'nb' }, w[i], h('span', { class: 'wq', title: t('stop.' + STOPS[w[i + 1]]) }, ' ' + w[i + 1]))); i++; } else if (isMark(w[i])) out.push(lead, h('span', { class: 'wq' }, w[i])); else out.push(lead + w[i]);
  }
  return out;
}
/** End-of-verse ornament with its number, kept with the last word. */
export const endMark = (n) => h('span', { class: 'end', 'aria-label': t('mushaf.verse', { n }) }, `\u00a0\u06DD${arDigits(n)}`);

function star(label, lang) {
  const s = svg('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' }), sq = { x: 13, y: 13, width: 38, height: 38, rx: 2 };
  s.append(svg('rect', sq), svg('rect', { ...sq, transform: 'rotate(45 32 32)' }), svg('circle', { cx: 32, cy: 32, r: 16, class: 'in' }));
  return h('span', { class: 'sh-star', 'aria-hidden': 'true' }, s, h('b', { lang: lang || null, class: String(label).length > 2 ? 'n3' : null }, label));
}
/** The title that opens every surah */
export const surahHead = (x) => h('div', { class: 'surah-head' }, star(num(x.n)),
  h('div', {}, h('div', { class: 'sh-ar', lang: 'ar', dir: 'rtl' }, x.ar), h('h2', { class: 'sh-en' }, x.en, x.meaning !== x.en && h('span', {}, x.meaning)), h('p', {}, `${t('quran.' + x.type.toLowerCase())} · ${t('quran.ayahs', { n: x.count })}`)), star(arDigits(x.n), 'ar'));
