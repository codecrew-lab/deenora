// Dua Library: categories, search, saved, collections, recent, detail with sources.
import { h, icon, clear, debounce, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, pushRecent } from '../core/store.js';
import { todayKey } from '../core/time.js';
import { bookmarkButton, copyText, shareText, emptyState, loader, notice, promptDialog, modal, toast } from '../core/ui.js';
import { pageHead, cardTitle } from '../core/widgets.js';
import { DUAS, DUA_CATEGORIES, DUA_GROUPS, duasIn, getDua, dailyDua, sunnahURL, quranURL } from '../data/duas.js';
import { getSurah, splitBasmala } from '../services/quran.js';
import { go } from '../core/nav.js';
import { duaArabic, duaRow, duaVerses } from './duaarabic.js';

export const normalise = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/['’‘ʿ`-]/g, '');
const haystack = new Map(DUAS.map((d) => [d.id, normalise([d.ti, d.tl, d.en, d.ar || '', d.ctx, d.src, d.c.join(' ')].join(' '))]));
export function searchDuas(q) {
  const words = normalise(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return DUAS.filter((d) => { const x = haystack.get(d.id) + ' ' + normalise(d.c.map((c) => t('cat.' + c)).join(' ')); return words.every((w) => x.includes(w)); })
    .sort((a, b) => normalise(b.ti).includes(words[0]) - normalise(a.ti).includes(words[0]));
}

/** Load the verses of a Quranic dua exactly as served by the Quran API. */
export async function loadVerses(d) {
  const out = [];
  for (const ref of d.q) {
    const [s, r] = ref.split(':'), [a, b = a] = r.split('-').map(Number);
    const sur = await getSurah(+s, state.prefs.translation);
    for (const x of sur.ayahs.filter((v) => v.n >= a && v.n <= b)) out.push({ s: +s, n: x.n, ar: splitBasmala(+s, x.n, x.ar).text, tr: x.tr, edition: sur.translationName });
  }
  return out;
}

export const typeBadge = (d) => h('span', { class: `badge ${{ q: 'quran', s: 'sunnah', o: 'other' }[d.ty]}` }, t('dua.type.' + d.ty));
const toggleSave = (id, on) => update((s) => { s.duas.saved = s.duas.saved.filter((x) => x !== id); if (on) s.duas.saved.unshift(id); });
export const saveButton = (d) => bookmarkButton({ on: state.duas.saved.includes(d.id), label: `${t('dua.save')}: ${d.ti}`, onToggle: (on) => { toggleSave(d.id, on); toast(t(on ? 'dua.savedMsg' : 'dua.unsavedMsg')); } });

export function duaItem(d) {
  return h('article', { class: 'card interactive dua-list-item', onclick: (e) => { if (!e.target.closest('button, a')) go('dua/' + d.id); } },
    h('div', { class: 'hstack between', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, h('h3', {}, h('a', { href: '#/dua/' + d.id, style: { color: 'inherit' } }, d.ti)), saveButton(d)),
    duaArabic(d), h('p', { class: 'muted clamp2' }, d.en), h('div', { class: 'hstack' }, typeBadge(d), h('small', { class: 'faint' }, d.src)));
}
const list = (ds) => h('div', { class: 'grid g2' }, ds.map(duaItem));

function collectionDialog(d) {
  const box = h('div', { class: 'rows' });
  const draw = () => clear(box).append(...state.duas.collections.map((c) => h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: c.ids.includes(d.id), onchange: (e) => update((s) => { const x = s.duas.collections.find((y) => y.id === c.id); x.ids = x.ids.filter((i) => i !== d.id); if (e.target.checked) x.ids.push(d.id); }) }), h('span', { class: 'grow' }, c.name), h('small', { class: 'faint' }, num(c.ids.length)))),
    h('button', { class: 'btn', style: { marginTop: '12px' }, onclick: async () => { const n = await promptDialog({ title: t('dua.newCollection'), label: t('common.name') }); if (n) { update((s) => s.duas.collections.push({ id: uid(), name: n, ids: [d.id] })); draw(); } } }, icon('plus', 'sm'), t('dua.newCollection')));
  draw();
  modal({ title: t('dua.collections'), body: box });
}

function detail(d) {
  update((s) => pushRecent(s.duas.recent, d.id), { silent: true });
  const text = h('div', { class: 'dua-card' });
  let arabic = d.ar || '', meaning = d.en;
  const paint = (verses) => {
    clear(text);
    if (verses) text.append(...verses.map((v) => h('div', { class: 'stack', style: { gap: '8px' } }, h('p', { class: 'ar quran-ar', lang: 'ar' }, v.ar), v.tr && h('p', { class: 'en', dir: 'ltr' }, v.tr, h('small', { class: 'faint' }, ` (${v.s}:${v.n})`)))), verses[0].edition ? h('small', { class: 'faint' }, t('dua.translationBy', { e: verses[0].edition })) : '');
    else if (d.ar) text.append(h('p', { class: 'ar', lang: 'ar' }, d.ar));
    text.append(h('div', {}, h('p', { class: 'label' }, t('dua.translit')), h('p', { class: 'tl', lang: 'ar-Latn', dir: 'ltr' }, d.tl)), h('div', {}, h('p', { class: 'label' }, t(d.ty === 'q' ? 'dua.brief' : 'dua.meaning')), h('p', { class: 'en', dir: 'ltr' }, d.en)));
  };
  if (d.ty === 'q') {
    text.append(loader());
    const load = () => loadVerses(d).then((v) => { arabic = v.map((x) => x.ar).join(' '); meaning = v.map((x) => x.tr).join(' '); paint(v); })
      .catch(() => duaVerses(d).then((v) => { arabic = v.map((x) => x.ar).join(' '); paint(v); })) // offline: the Arabic is in the app, with DEENORA's own summary of the meaning
      .catch(() => { paint(null); text.prepend(notice(t('dua.needOnline'), 'warn'), h('button', { class: 'btn', onclick: () => { clear(text).append(loader()); load(); } }, t('common.retry'))); });
    load();
  } else paint(null);
  const rel = [...new Set([...(d.rel || []), ...DUAS.filter((x) => x.id !== d.id && x.c[0] === d.c[0]).map((x) => x.id)])].map(getDua).filter(Boolean).slice(0, 4);
  const full = () => `${d.ti}\n\n${arabic}\n\n${meaning}\n\n${d.src}`;
  const needText = (fn) => () => (arabic ? fn() : toast(t('dua.needOnline')));
  return h('div', { class: 'page' }, h('div', { class: 'reader stack' },
    h('div', { class: 'page-head', style: { marginBottom: 0 } }, h('div', {}, h('div', { class: 'hstack' }, typeBadge(d), d.rep && h('span', { class: 'badge' }, t('dua.repeat', { n: d.rep }))), h('h1', { style: { marginTop: '10px' } }, d.ti))),
    h('section', { class: 'card e2' }, text, h('div', { class: 'dua-actions', style: { marginTop: '16px' } }, saveButton(d),
      h('button', { class: 'btn ghost sm', onclick: () => collectionDialog(d) }, icon('plus', 'sm'), t('dua.addTo')),
      h('button', { class: 'btn ghost sm', onclick: needText(() => copyText(arabic)) }, icon('copy', 'sm'), t('dua.copyAr')), h('button', { class: 'btn ghost sm', onclick: () => copyText(meaning) }, icon('copy', 'sm'), t('dua.copyTr')),
      h('button', { class: 'btn ghost sm', onclick: needText(() => shareText({ title: d.ti, text: full() })) }, icon('share', 'sm'), t('common.share')))),
    h('section', { class: 'card' }, h('h2', { style: { fontSize: '1rem', marginBottom: '8px' } }, t('dua.when')), h('p', { class: 'muted' }, d.ctx), d.ex && [h('h2', { style: { fontSize: '1rem', margin: '16px 0 8px' } }, t('dua.explain')), h('p', { class: 'muted' }, d.ex)]),
    h('div', { class: 'src-box' }, h('b', {}, t('dua.source')), h('span', {}, d.src), d.g && h('span', {}, `${t('dua.grading')}: ${d.g}`),
      d.ty === 'q' ? h('span', { class: 'hstack' }, d.q.map((r) => h('a', { href: quranURL(r), target: '_blank', rel: 'noopener' }, `quran.com ${r}`))) : d.h && h('a', { href: sunnahURL(d.h), target: '_blank', rel: 'noopener' }, t('dua.openSource')), h('small', { class: 'faint' }, t('dua.verify'))),
    h('div', { class: 'chips' }, d.c.map((c) => h('a', { class: 'chip', href: '#/duas/c/' + c }, t('cat.' + c)))),
    rel.length ? [h('h2', { style: { fontSize: '1.1rem' } }, t('dua.related')), list(rel)] : null));
}

export async function render({ route, params }) {
  if (route === 'dua') { const d = getDua(params[0]); if (d) return detail(d); }
  if (params[0] === 'c') {
    const c = DUA_CATEGORIES.find((x) => x.id === params[1]);
    if (c) { const ds = duasIn(c.id); return h('div', { class: 'page' }, pageHead(t('cat.' + c.id), t('dua.count', { n: ds.length }), h('a', { class: 'btn', href: '#/duas' }, t('dua.all'))), list(ds)); }
  }
  const body = h('div', { class: 'stack' });
  let tab = params[0] || 'browse';
  const views = {
    browse: () => [h('section', { class: 'card rose' }, cardTitle(t('dash.dua')), duaItem(dailyDua(todayKey()))), DUA_GROUPS.map((g) => h('section', {}, h('h2', { class: 'eyebrow', style: { margin: '10px 0' } }, t('group.' + g)), h('div', { class: 'cat-grid' }, DUA_CATEGORIES.filter((c) => c.group === g).map((c) => h('a', { class: 'cat-tile', href: '#/duas/c/' + c.id }, icon(c.icon), t('cat.' + c.id), h('small', {}, num(duasIn(c.id).length)))))))],
    saved: () => { const ds = state.duas.saved.map(getDua).filter(Boolean); return ds.length ? list(ds) : emptyState('bookmark', t('dua.noSaved'), t('dua.noSavedText')); },
    recent: () => { const ds = state.duas.recent.map(getDua).filter(Boolean); return ds.length ? list(ds) : emptyState('clock', t('dua.noRecent'), t('dua.noRecentText')); },
    collections: () => [h('button', { class: 'btn', style: { justifySelf: 'start' }, onclick: async () => { const n = await promptDialog({ title: t('dua.newCollection'), label: t('common.name') }); if (n) { update((s) => s.duas.collections.push({ id: uid(), name: n, ids: [] })); draw(); } } }, icon('plus', 'sm'), t('dua.newCollection')),
      state.duas.collections.length ? state.duas.collections.map((c) => h('section', { class: 'card' }, cardTitle(c.name, h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${c.name}`, onclick: async () => { const n = await promptDialog({ title: t('dua.rename'), label: t('common.name'), value: c.name }); if (n) { update((s) => { s.duas.collections.find((x) => x.id === c.id).name = n; }); draw(); } } }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${c.name}`, onclick: () => { const i = state.duas.collections.findIndex((x) => x.id === c.id); const [o] = state.duas.collections.slice(i, i + 1); update((s) => s.duas.collections.splice(i, 1)); draw(); toast(t('common.deleted'), { action: t('common.undo'), onAction: () => { update((s) => s.duas.collections.splice(i, 0, o)); draw(); } }); } }, icon('trash', 'sm'))),
        c.ids.length ? h('div', { class: 'rows' }, c.ids.map(getDua).filter(Boolean).map((d) => duaRow(d))) : h('p', { class: 'muted' }, t('dua.emptyCollection')))) : emptyState('bookmark', t('dua.noCollections'), t('dua.noCollectionsText'))],
  };
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const draw = (q = '') => {
    clear(tabs).append(...Object.keys(views).map((k) => h('button', { role: 'tab', 'aria-selected': String(!q && k === tab), onclick: () => { tab = k; input.value = ''; draw(); } }, t('dua.tab.' + k))));
    clear(body);
    if (q) { const r = searchDuas(q); body.append(h('p', { class: 'muted' }, t('dua.count', { n: r.length })), r.length ? list(r) : emptyState('search', t('search.none'), t('dua.noResults'))); } else body.append(...[views[tab]()].flat(3));
  };
  const input = h('input', { class: 'input', type: 'search', placeholder: t('dua.searchPh'), 'aria-label': t('dua.searchPh'), oninput: debounce(() => draw(input.value.trim()), 160) });
  if (!views[tab]) tab = 'browse';
  draw();
  return h('div', { class: 'page' }, pageHead(t('nav.duas'), t('dua.sub', { n: DUAS.length })), h('div', { class: 'search-box', style: { marginBottom: '14px' } }, icon('search'), input), tabs, body);
}
