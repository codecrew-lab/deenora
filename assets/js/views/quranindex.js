// Finding a place in the Quran: surahs, juz, hizb, pages, bookmarks and notes, with search by name, number, Arabic or English.
// Used by the Quran page and by "Contents" inside the reader.
import { h, icon, clear, debounce } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { emptyState, loader } from '../core/ui.js';
import * as Q from '../services/quran.js';
import { normalise } from './duas.js';

export const placeHref = (g) => { const r = Q.ref(g); return `#/quran/${r.s}?a=${r.a}`; };
/** pick(g) opens a place; `start` is the tab shown first */
export function quranIndex(pick, start = 'surahs') {
  const body = h('div'), tabs = h('div', { class: 'tabs', role: 'tablist' }); let tab = start, run = 0;
  const num_ = (n, label, g) => h('button', { 'aria-label': label, onclick: () => pick(g) }, num(n));
  const sRow = (s) => h('button', { class: 'surah-row', 'data-s': s.n, onclick: () => pick(s.start + 1) }, h('span', { class: 'surah-no num' }, num(s.n)), h('span', {}, h('b', {}, s.en), h('small', {}, `${s.meaning} · ${t('quran.ayahs', { n: s.count })}`)), h('span', { class: 'ar-name', lang: 'ar' }, s.ar.replace(/^سُورَةُ\s*/, '')));
  const vRow = (g, text, tr) => h('button', { class: 'vhit', onclick: () => pick(g) }, h('small', {}, Q.label(g)), text && h('p', { class: 'quran-ar', lang: 'ar' }, text), tr && h('p', {}, tr));
  const views = {
    surahs: (m) => h('div', { class: 'surah-list' }, m.surahs.map(sRow)),
    juz: (m) => h('div', { class: 'surah-list' }, m.juz.map((g, i) => h('button', { class: 'surah-row', onclick: () => pick(g) }, h('span', { class: 'surah-no num' }, num(i + 1)), h('span', {}, h('b', {}, t('quran.juzN', { n: i + 1 })), h('small', {}, Q.label(g))), h('small', {}, t('mushaf.page', { n: Q.pageAt(g) }))))),
    hizb: (m) => h('div', { class: 'surah-list' }, Array.from({ length: 60 }, (_, i) => h('div', { class: 'row' }, h('span', { class: 'grow' }, h('b', {}, t('quran.hizbN', { n: i + 1 })), h('div', { class: 'sub' }, Q.label(m.quarters[i * 4]))), h('div', { class: 'hstack', style: { gap: '4px' } }, [0, 1, 2, 3].map((q) => h('button', { class: 'btn sm icon', 'aria-label': t('quran.quarterN', { n: i + 1, q: q + 1 }), onclick: () => pick(m.quarters[i * 4 + q]) }, ['1', '¼', '½', '¾'][q])))))),
    pages: () => { const n = h('input', { class: 'input num', type: 'number', min: 1, max: 604, inputmode: 'numeric', placeholder: '1–604', 'aria-label': t('mushaf.goPage') }); return [h('form', { class: 'hstack', style: { marginBottom: '14px', flexWrap: 'nowrap' }, onsubmit: (e) => { e.preventDefault(); const v = Math.min(604, Math.max(1, Math.round(+n.value || 1))); pick(Q.pageSpan(v)[0]); } }, n, h('button', { class: 'btn primary', type: 'submit' }, t('mushaf.goPage'))), h('div', { class: 'numgrid' }, Array.from({ length: 604 }, (_, i) => num_(i + 1, t('mushaf.page', { n: i + 1 }), Q.pageSpan(i + 1)[0])))]; },
    bookmarks: async () => { const bs = state.quran.bookmarks; if (!bs.length) return emptyState('bookmark', t('quran.noBookmarks'), t('quran.noBookmarksText')); const ar = await Q.arabic(); return h('div', {}, bs.map((b) => h('div', { class: 'hstack', style: { flexWrap: 'nowrap' } }, h('div', { class: 'grow' }, vRow(Q.gid(b.s, b.a), Q.splitBasmala(b.s, b.a, ar.get(`${b.s}:${b.a}`)).text)), h('button', { class: 'btn icon ghost', 'aria-label': `${t('common.delete')}: ${b.s}:${b.a}`, onclick: () => { toggleBookmark(Q.gid(b.s, b.a)); draw(); } }, icon('x', 'sm'))))); },
    notes: async () => { const ks = Object.keys(state.quran.notes); if (!ks.length) return emptyState('edit', t('quran.noNotes'), t('quran.noNotesText')); const ar = await Q.arabic(); return h('div', {}, ks.map((k) => { const [s, a] = k.split(':').map(Number); return vRow(Q.gid(s, a), Q.splitBasmala(s, a, ar.get(k)).text, state.quran.notes[k]); })); },
  };
  async function draw() {
    const mine = ++run, q = input.value.trim();
    clear(tabs).append(...Object.keys(views).map((k) => h('button', { role: 'tab', 'aria-selected': String(!q && k === tab), onclick: () => { tab = k; input.value = ''; draw(); } }, t('quran.tab.' + k))));
    try {
      const m = await Q.meta(); if (mine !== run) return;
      if (!q) { const v = await views[tab](m); if (mine === run) clear(body).append(...[v].flat()); return; }
      const r = q.match(/^(\d{1,3})\s*[:\s]\s*(\d{1,3})$/), n = normalise(q).replace(/^(surah|surat)\s+/, ''), flat = n.replace(/\s/g, '');
      const names = m.surahs.filter((s) => String(s.n) === q || normalise(s.en).replace(/\s/g, '').includes(flat) || normalise(s.meaning).includes(n) || Q.plain(s.ar).includes(Q.plain(q)));
      const top = h('div', { class: 'surah-list' }, r && +r[1] >= 1 && +r[1] <= 114 && +r[2] >= 1 && +r[2] <= Q.surah(+r[1]).count ? vRow(Q.gid(+r[1], +r[2])) : null, names.map(sRow)), more = h('div', {}, loader());
      clear(body).append(top, more);
      if (r || /^\d+$/.test(q)) { more.remove(); if (!top.children.length) body.append(emptyState('search', t('search.none'))); return; }
      try { const f = await Q.searchVerses(q, state.prefs.translation); if (mine !== run) return; clear(more).append(f.total ? h('p', { class: 'eyebrow', style: { margin: '18px 0 4px' } }, t('quran.inVerses', { n: f.total })) : names.length ? '' : emptyState('search', t('search.none'), t('quran.searchHint')), ...f.hits.map((x) => vRow(x.g, x.ar, x.tr)), f.total > f.hits.length ? h('p', { class: 'muted small', style: { padding: '12px 6px' } }, t('quran.firstN', { n: f.hits.length })) : ''); }
      catch { clear(more).append(h('p', { class: 'muted small' }, t('quran.searchOffline'))); }
    } catch { clear(body).append(emptyState('cloud', t('quran.failed'), t('quran.failedText'))); }
  }
  const input = h('input', { class: 'input', type: 'search', placeholder: t('quran.searchPh'), 'aria-label': t('quran.searchPh'), autocomplete: 'off', oninput: debounce(draw, 260) });
  draw();
  return h('div', {}, h('div', { class: 'search-box', style: { marginBottom: '10px' } }, icon('search'), input), tabs, body);
}
export const isMarked = (g) => { const r = Q.ref(g); return state.quran.bookmarks.some((b) => b.s === r.s && b.a === r.a); };
export function toggleBookmark(g) { const r = Q.ref(g), on = !isMarked(g); update((s) => { s.quran.bookmarks = s.quran.bookmarks.filter((b) => b.s !== r.s || b.a !== r.a); if (on) s.quran.bookmarks.unshift({ s: r.s, a: r.a, name: Q.surah(r.s).en, at: Date.now() }); }); return on; }
