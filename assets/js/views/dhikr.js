// Digital tasbih with targets, history, custom dhikr, remembrance sets and a full-screen counter.
import { h, icon, svg, uid, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, weekday, fmtDate } from '../core/time.js';
import { haptic, tick, confirmDialog, toast, emptyState } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, barChart, lastDays, dowName, switchEl, removeWithUndo } from '../core/widgets.js';
import { ADHKAR, ADHKAR_SETS } from '../data/adhkar.js';
import { getDua } from '../data/duas.js';
import { duaRow } from './duaarabic.js';
import { paused } from '../core/pause.js';
import { pausedNote } from './paused.js';
import { barLine } from '../core/dom.js';
import { dhikrOn } from '../services/metrics.js';

const all = () => [...ADHKAR, ...state.dhikr.custom];
const active = () => all().find((x) => x.id === state.dhikr.active) || ADHKAR[0];

export async function render() {
  let focus = null;
  const R = 48, C = 2 * Math.PI * R;
  function orb() {
    const d = active(), n = state.dhikr.counts[d.id] || 0;
    const count = h('span', { class: 'count num' }, num(n)), of = h('span', { class: 'of' });
    const bar = svg('circle', { cx: 50, cy: 50, r: R, stroke: 'url(#roseGrad)', 'stroke-linecap': 'round', 'stroke-dasharray': C });
    const b = h('button', { class: 'tap-orb', 'aria-label': t('dhikr.tap', { d: d.tl }) }, svg('svg', { class: 'prog', viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('circle', { cx: 50, cy: 50, r: R, stroke: 'var(--untracked)' }), bar), h('span', { style: { display: 'grid', justifyItems: 'center' } }, count, of));
    const paint = () => {
      const c = state.dhikr.counts[d.id] || 0, inRound = c === 0 ? 0 : ((c - 1) % d.target) + 1;
      count.textContent = num(c); of.textContent = t('dhikr.of', { a: inRound, b: d.target, r: Math.floor(c / d.target) });
      bar.setAttribute('stroke-dashoffset', C * (1 - inRound / d.target));
    };
    paint();
    // Counting updates only these nodes; the rest of the page refreshes when idle.
    b.addEventListener('click', () => {
      const k = todayKey();
      update((s) => { s.dhikr.counts[d.id] = (s.dhikr.counts[d.id] || 0) + 1; s.dhikr.log[k] = (s.dhikr.log[k] || 0) + 1; }, { silent: true });
      paint(); tick();
      if (state.dhikr.counts[d.id] % d.target === 0) { haptic([30, 40, 30]); tick(1180); b.classList.remove('done-burst'); void b.offsetWidth; b.classList.add('done-burst'); } else haptic(10);
      clearTimeout(idle); idle = setTimeout(() => side.refresh(), 500);
    });
    return b;
  }
  let idle;
  const reset = async () => {
    const d = active(), n = state.dhikr.counts[d.id] || 0;
    if (!n || !(await confirmDialog({ title: t('dhikr.resetTitle'), message: t('dhikr.resetText', { n }), confirm: t('dhikr.reset') }))) return;
    update((s) => { s.dhikr.history.unshift({ id: uid(), d: d.id, name: d.tl, n, day: todayKey(), at: Date.now() }); s.dhikr.history.length = Math.min(s.dhikr.history.length, 300); s.dhikr.counts[d.id] = 0; });
    counter.refresh(); side.refresh(); if (focus) openFocus();
  };
  function closeFocus() { focus?.remove(); focus = null; document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); counter.refresh(); side.refresh(); }
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) closeFocus(); };
  function openFocus() {
    if (!focus) { focus = h('div', { class: 'focus-mode', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('dhikr.focus') }); document.body.append(focus); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', onKey); }
    const o = orb();
    clear(focus).append(h('button', { class: 'btn icon close', 'aria-label': t('common.close'), onclick: closeFocus }, icon('x')), h('div', { class: 'tasbih' }, active().ar && h('p', { class: 'ar', lang: 'ar' }, active().ar), h('p', { class: 'muted' }, active().en || active().tl), o, h('button', { class: 'btn ghost', onclick: reset }, icon('refresh', 'sm'), t('dhikr.reset'))));
    o.focus();
  }
  const customForm = async (d) => {
    const v = await formModal({ title: t(d ? 'dhikr.editCustom' : 'dhikr.addCustom'), fields: [{ k: 'tl', label: t('common.name'), value: d?.tl, required: true }, { k: 'ar', label: t('dhikr.arabic'), value: d?.ar, hint: t('dhikr.arabicHint') }, { k: 'target', label: t('dhikr.target'), type: 'number', min: 1, max: 10000, step: 1, value: d?.target || 33, required: true }],
      onDelete: d && (() => { removeWithUndo((s) => s.dhikr.custom, d.id, () => { counter.refresh(); side.refresh(); }); }) });
    if (!v) return;
    v.target = Math.round(v.target);
    update((s) => { if (d) Object.assign(s.dhikr.custom.find((x) => x.id === d.id), v); else { const id = 'c' + uid(); s.dhikr.custom.push({ id, ...v, en: '', src: '' }); s.dhikr.active = id; } });
    counter.refresh(); side.refresh();
  };
  const counter = live(() => {
    const d = active(), mine = state.dhikr.custom.includes(d);
    return [h('label', { class: 'sr-only', for: 'dk' }, t('dhikr.choose')), h('select', { class: 'select', id: 'dk', onchange: (e) => { update((s) => { s.dhikr.active = e.target.value; }); counter.refresh(); } }, all().map((x) => h('option', { value: x.id, selected: x.id === d.id }, x.ar && x.ar.length < 48 ? `${x.tl}  ·  \u2067${x.ar}\u2069` : x.tl))),
      h('div', { class: 'tasbih' }, d.ar && h('p', { class: 'ar', lang: 'ar' }, d.ar), h('p', { class: 'muted' }, d.en), orb(), h('div', { class: 'hstack' }, h('button', { class: 'btn', onclick: openFocus }, icon('expand', 'sm'), t('dhikr.focus')), h('button', { class: 'btn ghost', onclick: reset }, icon('refresh', 'sm'), t('dhikr.reset')), mine && h('button', { class: 'btn ghost', onclick: () => customForm(d) }, icon('edit', 'sm'), t('common.edit'))), d.src ? h('small', { class: 'faint' }, d.src) : mine && h('small', { class: 'faint' }, t('dhikr.personal')))];
  }, 'section', { class: 'card e2' });
  const side = live(() => { const n = dhikrOn(todayKey()), g = state.prefs.goals.dhikr; return [
    h('section', { class: 'card' }, cardTitle(t('dhikr.today'), h('button', { class: 'btn sm', onclick: async () => { const v = await formModal({ title: t('dhikr.goal'), fields: [{ k: 'g', label: t('dhikr.goal'), type: 'number', min: 1, max: 100000, value: g, required: true }] }); if (v) { update((s) => { s.prefs.goals.dhikr = Math.round(v.g); }); side.refresh(); } } }, t('dhikr.goal'))), h('p', { style: { marginBottom: '10px' } }, t('live.of', { a: num(n), b: num(g) })), barLine(n / g), h('div', { style: { marginTop: '14px' } }, barChart(lastDays(7).map((k) => ({ label: dowName(weekday(k)), value: state.dhikr.log[k] ?? null })), { goal: g, height: 110, label: t('dhikr.week') }))),
    h('section', { class: 'card' }, ['sound', 'haptics'].map((k) => h('div', { class: 'set-row' }, h('div', { class: 'grow' }, t('set.' + k), k === 'haptics' && !navigator.vibrate && h('div', { class: 'sub' }, t('set.noHaptics'))), switchEl(state.prefs[k], t('set.' + k), (on) => { update((s) => { s.prefs[k] = on; }); if (on) (k === 'sound' ? tick() : haptic(20)); })))),
    h('section', { class: 'card' }, cardTitle(t('dhikr.history')), state.dhikr.history.length ? h('div', { class: 'rows' }, state.dhikr.history.slice(0, 8).map((x) => h('div', { class: 'row' }, h('span', { class: 'grow' }, x.name, ((a) => a?.ar && h('p', { class: 'ar dua-ar line', lang: 'ar', dir: 'rtl' }, a.ar))(all().find((y) => y.id === x.d))), h('b', { class: 'num' }, num(x.n)), h('small', { class: 'faint' }, fmtDate(x.day, { day: 'numeric', month: 'short' }))))) : h('p', { class: 'muted' }, t('dhikr.noHistory')))]; }, 'div', { class: 'stack' });
  return { el: h('div', { class: 'page' }, pageHead(t('nav.dhikr'), t('dhikr.sub'), h('button', { class: 'btn', onclick: () => customForm() }, icon('plus', 'sm'), t('dhikr.addCustom'))), h('div', { class: 'grid g2' }, counter, side),
    h('h2', { class: 'eyebrow', style: { margin: '28px 0 12px' } }, t('dhikr.sets')), paused() ? pausedNote() : h('div', { class: 'grid g2' }, Object.entries(ADHKAR_SETS).map(([k, ids]) => h('details', { class: 'card' }, h('summary', { class: 'hstack between' }, h('b', {}, t('set2.' + k)), h('span', { class: 'badge' }, num(ids.length))), h('div', { class: 'rows', style: { marginTop: '10px' } }, ids.map(getDua).map((d) => duaRow(d, d.rep && h('span', { class: 'badge' }, `×${num(d.rep)}`)))))))), destroy: () => { clearTimeout(idle); if (focus) closeFocus(); } };
}
