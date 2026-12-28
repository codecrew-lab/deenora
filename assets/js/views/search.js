import { h, icon, clear, debounce } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, pushRecent } from '../core/store.js';
import { emptyState } from '../core/ui.js';
import { pageHead } from '../core/widgets.js';
import { duaArabic } from './duaarabic.js';
import { paused } from '../core/pause.js';
import { globalSearch, KINDS } from '../services/search.js';

const IDEAS = ['anxiety', 'travel', 'forgiveness', 'parents', 'sleep', 'wudu', 'rain'];
export async function render() {
  let filter = 'all', seq = 0;
  const out = h('div', { class: 'search-results', 'aria-live': 'polite' });
  const save = (q) => { if (q.length > 1) update((s) => pushRecent(s.search.recent, q, 8), { silent: true }); };
  const input = h('input', { class: 'input', type: 'search', placeholder: t(paused() ? 'search.placeholderShort' : 'search.placeholder'), 'aria-label': t('nav.search'), autocomplete: 'off' });
  const use = (q) => { input.value = q; run(); };
  async function run() {
    const q = input.value.trim(), mine = ++seq;
    if (!q) { clear(out); if (paused()) return; out.append(state.search.recent.length ? h('section', {}, h('div', { class: 'hstack between' }, h('h3', {}, t('search.recent')), h('button', { class: 'btn ghost sm', onclick: () => { update((s) => { s.search.recent = []; }); run(); } }, t('search.clear'))), h('div', { class: 'chips' }, state.search.recent.map((r) => h('button', { class: 'chip', onclick: () => use(r) }, icon('clock', 'sm'), r)))) : '', h('section', {}, h('h3', {}, t('search.try')), h('div', { class: 'chips' }, IDEAS.map((i) => h('button', { class: 'chip', onclick: () => use(t('cat.' + i)) }, t('cat.' + i)))))); return; }
    const r = await globalSearch(q);
    if (mine !== seq) return;
    const kinds = KINDS.filter((k) => r[k]?.length);
    if (filter !== 'all' && !kinds.includes(filter)) filter = 'all';
    clear(out);
    if (!kinds.length) { out.append(emptyState('search', t('search.none'), t('search.noneText', { q }))); return; }
    out.append(h('div', { class: 'chips scroll' }, ['all', ...kinds].map((k) => h('button', { class: 'chip', 'aria-pressed': String(k === filter), onclick: () => { filter = k; run(); } }, t('search.k.' + k), k !== 'all' && h('span', { class: 'chip-n num' }, num(r[k].length))))));
    for (const k of kinds) if (filter === 'all' || filter === k) out.append(h('section', {}, h('h3', {}, t('search.k.' + k)), r[k].slice(0, filter === k ? 100 : 5).map((x) => h('a', { class: 'hit', href: x.href, onclick: () => { save(q); if (x.dhikr) update((s) => { s.dhikr.active = x.dhikr; }); } }, icon(x.icon), h('span', { style: { minWidth: 0, flex: 1 } }, h('span', { dir: 'auto' }, x.title), x.dua ? duaArabic(x.dua, 'line') : x.ar && h('p', { class: 'ar dua-ar line', lang: 'ar', dir: 'rtl' }, x.ar), x.sub && h('div', { class: 's', dir: 'auto' }, x.sub)))), filter === 'all' && r[k].length > 5 && h('button', { class: 'btn ghost sm', onclick: () => { filter = k; run(); } }, t('search.more', { n: r[k].length - 5 }))));
  }
  input.addEventListener('input', debounce(run, 140));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { save(input.value.trim()); out.querySelector('a.hit')?.focus(); } });
  await run(); setTimeout(() => input.focus(), 60);
  return h('div', { class: 'page', style: { maxWidth: '820px' } }, pageHead(t('nav.search')), h('div', { class: 'search-box', style: { marginBottom: '16px' } }, icon('search'), input), out);
}
