// The one "Aa" panel for both ways of reading, so the page itself holds only the Quran.
import { h, icon } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { modal } from '../core/ui.js';
import * as Q from '../services/quran.js';
import { stopGuide } from './mushaf.js';

/** rows: extra controls for this view. onSize runs after the Arabic size changes. */
export function readOptions({ rows = [], onSize, swap }) {
  const val = h('b', { class: 'num', 'aria-live': 'polite' });
  const paint = () => { val.textContent = num(state.prefs.arabicScale, { style: 'percent' }); };
  const size = (d) => { update((s) => { s.prefs.arabicScale = Math.min(1.8, Math.max(0.7, +(s.prefs.arabicScale + d).toFixed(1))); }); document.documentElement.style.setProperty('--arabic-scale', state.prefs.arabicScale); paint(); onSize?.(); };
  paint();
  const m = modal({ title: t('room.options'), body: h('div', { class: 'read-opts' },
    h('div', { class: 'ro-row' }, h('span', { class: 'grow' }, t('set.arabicSize')), h('button', { class: 'btn icon sm', 'aria-label': t('quran.smaller'), onclick: () => size(-0.1) }, 'A−'), val, h('button', { class: 'btn icon sm', 'aria-label': t('quran.larger'), onclick: () => size(0.1) }, 'A+')),
    rows.map((r) => r(() => m.close())),
    h('a', { class: 'btn', href: swap.href, onclick: () => m.close() }, icon('quran', 'sm'), swap.label),
    stopGuide(), h('p', { class: 'faint' }, t('quran.credit', { t: Q.edition(state.prefs.translation).name }))) });
  return m;
}
/** The bar slides away while reading on and returns on scrolling back. Returns a stop function. */
export function quietBar(bar) {
  let y = scrollY;
  const on = () => { const d = scrollY - y; if (Math.abs(d) < 8) return; y = scrollY; bar.classList.toggle('away', d > 0 && y > 120 && !bar.contains(document.activeElement)); };
  addEventListener('scroll', on, { passive: true }); return () => removeEventListener('scroll', on);
}
