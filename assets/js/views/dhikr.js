// Dhikr: morning, evening, after-prayer and bedtime sets, and a tasbih with targets, history and a full-screen mode.
import { h, icon, svg, uid, clear, barLine } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, addDays } from '../core/time.js';
import { haptic, tick, confirmDialog, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, switchEl, removeWithUndo } from '../core/widgets.js';
import { ADHKAR, ADHKAR_SETS } from '../data/adhkar.js';
import { getDua } from '../data/duas.js';
import { duaArabic } from './duaarabic.js';
import { dhikrOn } from '../services/metrics.js';
import { keepAwake } from '../core/awake.js';

const all = () => [...ADHKAR, ...state.dhikr.custom];
const active = () => all().find((x) => x.id === state.dhikr.active) || ADHKAR[0];
/** One entry of a set: a dua from the library, or a dhikr with its own count: ['tahlil', 1] */
const entry = (x) => { const [id, n] = [x].flat(), d = getDua(id); if (d) return { id, d, n: n || d.rep || 1, title: d.ti, src: d.src, href: '#/dua/' + id }; const a = ADHKAR.find((y) => y.id === id); return { id, d: a, n: n || a.target, title: a.tl, src: a.src }; };
export function setProgress(s, k = todayKey()) { const xs = ADHKAR_SETS[s].map(entry), c = state.dhikr.sets[k]?.[s] || {}; return { total: xs.length, done: xs.filter((x) => (c[x.id] || 0) >= x.n).length }; }
/** Counts `d` more of an entry; false when it was already complete */
function count(s, x, d = 1) { const k = todayKey(), have = state.dhikr.sets[k]?.[s]?.[x.id] || 0; if (d > 0 && have >= x.n) return false; update((st) => { const day = (st.dhikr.sets[k] ||= {}), c = (day[s] ||= {}); if (d > 0) { c[x.id] = have + d; st.dhikr.log[k] = (st.dhikr.log[k] || 0) + d; } else { st.dhikr.log[k] = Math.max(0, (st.dhikr.log[k] || 0) - have); delete c[x.id]; } const old = addDays(k, -60); for (const q of Object.keys(st.dhikr.sets)) if (q < old) delete st.dhikr.sets[q]; }, { silent: true }); return true; }

function setPage(s) {
  const xs = ADHKAR_SETS[s].map(entry), P = state.prefs; let focus = null, at = 0;
  const have = (x) => state.dhikr.sets[todayKey()]?.[s]?.[x.id] || 0, fin = (x) => have(x) >= x.n;
  const words = (x) => [duaArabic(x.d), P.adhkar.tl && h('p', { class: 'tl', lang: 'ar-Latn' }, x.d.tl), P.adhkar.en && h('p', { class: 'en' }, x.d.en)];
  const label = (x) => (fin(x) ? [icon('check', 'sm'), t('dhikr.done')] : x.n > 1 ? `${num(have(x))} / ${num(x.n)}` : t('dhikr.said'));
  const say = (x) => { if (!count(s, x)) return false; tick(); haptic(fin(x) ? [25, 40, 25] : 10); prog.refresh(); return true; };
  const prog = live(() => { const p = setProgress(s); return [barLine(p.done / p.total), h('b', { class: 'num small' }, t('live.of', { a: num(p.done), b: num(p.total) })), h('button', { class: 'btn sm', onclick: () => openFocus() }, icon('expand', 'sm'), t('dhikr.focusShort'))]; }, 'div', { class: 'set-prog', role: 'status' });
  const list = live(() => xs.map((x) => { const card = h('article', { class: 'card adh' + (fin(x) ? ' fin' : '') }), b = h('button', { class: 'btn tapn' + (fin(x) ? ' fin' : ' primary'), 'aria-label': `${x.title}: ${have(x)} / ${x.n}`, onclick: () => { if (say(x)) { clear(b).append(...[label(x)].flat()); b.setAttribute('aria-label', `${x.title}: ${have(x)} / ${x.n}`); if (fin(x)) { card.classList.add('fin'); b.className = 'btn tapn fin'; const n = card.nextElementSibling; if (n) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); } } } }, label(x));
    card.append(...[h('h3', {}, x.href ? h('a', { href: x.href, style: { color: 'inherit' } }, x.title) : x.title), words(x), h('div', { class: 'foot' }, h('small', {}, x.src), have(x) > 0 && h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('dhikr.again')}: ${x.title}`, onclick: () => { count(s, x, -1); list.refresh(); prog.refresh(); } }, icon('undo', 'sm')), b)].flat().filter(Boolean)); return card; }), 'div', { class: 'stack' });
  const onKey = (e) => { if (e.key === 'Escape') closeFocus(); };
  function closeFocus() { focus?.remove(); focus = null; document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); keepAwake(false, 'dhikr'); list.refresh(); }
  function openFocus() {
    at = Math.max(0, xs.findIndex((x) => !fin(x))); focus = h('div', { class: 'focus-mode', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('set2.' + s) }); document.body.append(focus); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', onKey); keepAwake(true, 'dhikr');
    const draw = () => { const x = xs[at]; const b = h('button', { class: 'btn lg tapn' + (fin(x) ? ' fin' : ' primary'), onclick: () => { if (!say(x)) return at < xs.length - 1 && (at++, draw()); clear(b).append(...[label(x)].flat()); if (fin(x)) { b.className = 'btn lg tapn fin'; setTimeout(() => { if (focus && xs[at] === x) { if (at < xs.length - 1) { at++; draw(); } else if (setProgress(s).done === xs.length) { toast(t('dhikr.setDone')); closeFocus(); } } }, 500); } } }, label(x));
      clear(focus).append(h('button', { class: 'btn icon close', 'aria-label': t('common.close'), onclick: closeFocus }, icon('x')), h('div', { class: 'item adh' }, h('p', { class: 'eyebrow num' }, t('live.of', { a: num(at + 1), b: num(xs.length) })), h('h3', {}, x.title), ...words(x).filter(Boolean), b, h('div', { class: 'hstack' }, h('button', { class: 'btn ghost', disabled: !at, onclick: () => { at--; draw(); } }, t('dhikr.prev')), h('button', { class: 'btn ghost', disabled: at === xs.length - 1, onclick: () => { at++; draw(); } }, t('dhikr.next'))), h('small', { class: 'faint' }, x.src))); b.focus({ preventScroll: true }); }; draw();
  }
  const chip = (k, l) => h('button', { class: 'chip', 'aria-pressed': String(P.adhkar[k]), onclick: (e) => { update((st) => { st.prefs.adhkar[k] = !st.prefs.adhkar[k]; }); e.target.setAttribute('aria-pressed', String(P.adhkar[k])); list.refresh(); } }, l);
  return { el: h('div', { class: 'page narrow' }, pageHead(t('set2.' + s), t('setWhen.' + s), h('div', { class: 'chips' }, chip('tl', t('dua.translit')), chip('en', t('dua.meaning')))), prog, list), destroy: () => { if (focus) closeFocus(); } };
}

export async function render({ params }) {
  if (ADHKAR_SETS[params[0]]) return setPage(params[0]);
  let focus = null, idle; const R = 48, C = 2 * Math.PI * R;
  function orb() {
    const d = active(), count = h('span', { class: 'count num' }), of = h('span', { class: 'of' });
    const bar = svg('circle', { cx: 50, cy: 50, r: R, stroke: 'var(--gold)', 'stroke-linecap': 'round', 'stroke-dasharray': C });
    const b = h('button', { class: 'tap-orb', 'aria-label': t('dhikr.tap', { d: d.tl }) }, svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('circle', { cx: 50, cy: 50, r: R, stroke: 'var(--untracked)' }), bar), h('span', { style: { display: 'grid', justifyItems: 'center' } }, count, of));
    const paint = () => { const c = state.dhikr.counts[d.id] || 0, round = c === 0 ? 0 : ((c - 1) % d.target) + 1; count.textContent = num(c); of.textContent = t('dhikr.of', { a: round, b: d.target, r: Math.floor(c / d.target) }); bar.setAttribute('stroke-dashoffset', C * (1 - round / d.target)); };
    paint();
    // Counting updates only these nodes; the rest of the page refreshes when idle.
    b.addEventListener('click', () => { const k = todayKey(); update((s) => { s.dhikr.counts[d.id] = (s.dhikr.counts[d.id] || 0) + 1; s.dhikr.log[k] = (s.dhikr.log[k] || 0) + 1; }, { silent: true }); paint(); tick(); if (state.dhikr.counts[d.id] % d.target === 0) { haptic([30, 40, 30]); tick(1180); } else haptic(10); clearTimeout(idle); idle = setTimeout(() => side.refresh(), 600); });
    return b;
  }
  const reset = async () => { const d = active(), n = state.dhikr.counts[d.id] || 0; if (!n || !(await confirmDialog({ title: t('dhikr.resetTitle'), message: t('dhikr.resetText', { n }), confirm: t('dhikr.reset') }))) return; update((s) => { s.dhikr.history.unshift({ id: uid(), d: d.id, name: d.tl, n, day: todayKey(), at: Date.now() }); s.dhikr.history.length = Math.min(s.dhikr.history.length, 300); s.dhikr.counts[d.id] = 0; }); counter.refresh(); side.refresh(); if (focus) openFocus(); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) closeFocus(); };
  function closeFocus() { focus?.remove(); focus = null; document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); keepAwake(false, 'dhikr'); counter.refresh(); side.refresh(); }
  function openFocus() {
    if (!focus) { focus = h('div', { class: 'focus-mode', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('dhikr.focus') }); document.body.append(focus); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', onKey); keepAwake(true, 'dhikr'); }
    const o = orb(); clear(focus).append(h('button', { class: 'btn icon close', 'aria-label': t('common.close'), onclick: closeFocus }, icon('x')), h('div', { class: 'tasbih' }, active().ar && h('p', { class: 'ar', lang: 'ar' }, active().ar), h('p', { class: 'muted' }, active().en || active().tl), o, h('button', { class: 'btn ghost', onclick: reset }, icon('refresh', 'sm'), t('dhikr.reset')))); o.focus();
  }
  const customForm = async (d) => {
    const v = await formModal({ title: t(d ? 'dhikr.editCustom' : 'dhikr.addCustom'), fields: [{ k: 'tl', label: t('common.name'), value: d?.tl, required: true }, { k: 'ar', label: t('dhikr.arabic'), value: d?.ar, hint: t('dhikr.arabicHint') }, { k: 'target', label: t('dhikr.target'), type: 'number', min: 1, max: 10000, step: 1, value: d?.target || 33, required: true }], onDelete: d && (() => { removeWithUndo((s) => s.dhikr.custom, d.id, () => { counter.refresh(); side.refresh(); }); }) });
    if (!v) return; v.target = Math.round(v.target);
    update((s) => { if (d) Object.assign(s.dhikr.custom.find((x) => x.id === d.id), v); else { const id = 'c' + uid(); s.dhikr.custom.push({ id, ...v, en: '', src: '' }); s.dhikr.active = id; } }); counter.refresh(); side.refresh();
  };
  const counter = live(() => { const d = active(), mine = state.dhikr.custom.includes(d);
    return [cardTitle(t('dhikr.tasbih'), h('button', { class: 'btn sm', onclick: () => customForm() }, icon('plus', 'sm'), t('dhikr.addCustom'))), h('label', { class: 'sr-only', for: 'dk' }, t('dhikr.choose')), h('select', { class: 'select', id: 'dk', onchange: (e) => { update((s) => { s.dhikr.active = e.target.value; }); counter.refresh(); } }, all().map((x) => h('option', { value: x.id, selected: x.id === d.id }, x.ar && x.ar.length < 48 ? `${x.tl}  ·  \u2067${x.ar}\u2069` : x.tl))),
      h('div', { class: 'tasbih' }, d.ar && h('p', { class: 'ar', lang: 'ar' }, d.ar), h('p', { class: 'muted' }, d.en), orb(), h('div', { class: 'hstack', style: { justifyContent: 'center' } }, h('button', { class: 'btn', onclick: openFocus }, icon('expand', 'sm'), t('dhikr.focus')), h('button', { class: 'btn ghost', onclick: reset }, icon('refresh', 'sm'), t('dhikr.reset')), mine && h('button', { class: 'btn ghost', onclick: () => customForm(d) }, icon('edit', 'sm'), t('common.edit'))), d.src ? h('small', { class: 'faint' }, d.src) : mine && h('small', { class: 'faint' }, t('dhikr.personal')))]; }, 'section', { class: 'card' });
  const side = live(() => [cardTitle(t('dhikr.today'), h('b', { class: 'num display', style: { fontSize: '1.5rem' } }, num(dhikrOn(todayKey())))), ['sound', 'haptics'].map((k) => h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('set.' + k), k === 'haptics' && !navigator.vibrate && h('div', { class: 'sub' }, t('set.noHaptics'))), switchEl(state.prefs[k], t('set.' + k), (on) => { update((s) => { s.prefs[k] = on; }); if (on) (k === 'sound' ? tick() : haptic(20)); }))),
    h('h3', { style: { fontSize: '1rem', margin: '16px 0 4px', fontWeight: 600 } }, t('dhikr.history')), state.dhikr.history.length ? h('div', { class: 'rows' }, state.dhikr.history.slice(0, 8).map((x) => h('div', { class: 'row' }, h('span', { class: 'grow dk-done' }, x.name, ((a) => a?.ar && h('p', { class: 'ar dua-ar line', lang: 'ar', dir: 'rtl' }, a.ar))(all().find((y) => y.id === x.d))), h('b', { class: 'num' }, num(x.n)), h('small', { class: 'faint' }, fmtDate(x.day, { day: 'numeric', month: 'short' }))))) : h('p', { class: 'muted small' }, t('dhikr.noHistory'))], 'section', { class: 'card' });
  const sets = h('section', { class: 'card' }, cardTitle(t('dhikr.sets')), Object.keys(ADHKAR_SETS).map((s) => { const p = setProgress(s); return h('a', { class: 'linkrow', href: '#/dhikr/' + s }, icon({ morning: 'sunrise', evening: 'moon', sleep: 'moon' }[s] || 'salah'), h('span', { class: 'grow' }, h('b', {}, t('set2.' + s)), h('small', {}, p.done === p.total ? t('dhikr.setDone') : p.done ? t('dhikr.setPart', { a: p.done, b: p.total }) : t('dhikr.setN', { n: p.total }))), icon('chevR', 'sm')); }), h('a', { class: 'linkrow', href: '#/duas' }, icon('duas'), h('span', { class: 'grow' }, h('b', {}, t('nav.duas')), h('small', {}, t('desc.duas'))), icon('chevR', 'sm')));
  return { el: h('div', { class: 'page' }, pageHead(t('nav.dhikr'), t('dhikr.sub')), h('div', { class: 'grid g2 dk-grid' }, sets, counter, side)), destroy: () => { clearTimeout(idle); if (focus) closeFocus(); } };
}
