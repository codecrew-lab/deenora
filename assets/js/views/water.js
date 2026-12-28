import { h, svg, icon, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, zoned, pad, fmtHM } from '../core/time.js';
import { haptic, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, entryRow, removeWithUndo, goalButton, trend, dayField, segmented, monthCalendar } from '../core/widgets.js';
import { waterOn, fmtWater, toMl, fromMl } from '../services/metrics.js';

export const timeOf = (e) => { if (!e.at || todayKey() === undefined) return ''; const z = zoned(new Date(e.at)); return `${z.y}-${pad(z.m)}-${pad(z.d)}` === e.day ? `${pad(z.h)}:${pad(z.mi)}` : ''; };
export function addWater(ml, after, day = todayKey()) {
  const e = { id: uid(), day, at: Date.now(), ml };
  update((s) => s.water.push(e)); haptic(); after?.();
  toast(t('water.added', { a: fmtWater(ml) }), { action: t('common.undo'), onAction: () => { update((s) => { s.water = s.water.filter((x) => x.id !== e.id); }); after?.(); } });
}
const maxIn = () => fromMl(5000);
export const customWater = async (after) => { const v = await formModal({ title: t('water.custom'), fields: [{ k: 'v', label: `${t('common.amount')} (${t('unit.' + state.prefs.waterUnit)})`, type: 'number', min: 0.01, max: maxIn(), required: true }, dayField()] }); if (v) addWater(toMl(v.v), after, v.day); };

function glass() {
  const wave = 'M-20 0C0 -7 20 7 40 0S80 -7 100 0S140 7 160 0S200 -7 220 0V220H-20Z';
  const level = svg('g', { class: 'level' }, svg('path', { d: wave, fill: 'url(#roseGrad)', opacity: 0.45, transform: 'translate(-14 -5)' }), svg('path', { d: wave, fill: 'url(#roseGrad)', opacity: 0.85 }));
  const s = svg('svg', { viewBox: '0 0 160 220', 'aria-hidden': 'true' }, svg('defs', {}, svg('clipPath', { id: 'gl' }, svg('path', { d: 'M18 10H142L128 198a14 14 0 0 1-14 12H46a14 14 0 0 1-14-12Z' }))), svg('g', { 'clip-path': 'url(#gl)' }, svg('rect', { width: 160, height: 220, fill: 'var(--glass-bg)' }), level), svg('path', { d: 'M18 10H142L128 198a14 14 0 0 1-14 12H46a14 14 0 0 1-14-12Z', fill: 'none', stroke: 'var(--glass-border-strong)', 'stroke-width': 2 }), svg('path', { d: 'M32 26L42 176', stroke: 'var(--glass-highlight)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
  return { el: h('div', { class: 'water-vis' }, s), set: (p) => { level.style.transform = `translateY(${212 - Math.min(1, p) * 188}px)`; } };
}

export async function render() {
  const g = glass(), refresh = () => { paint(); top.refresh(); log.refresh(); tr.refresh(); cal.redraw(); };
  const paint = () => g.set(waterOn(todayKey()) / state.prefs.waterGoal);
  const top = live(() => { const n = waterOn(todayKey()), goal = state.prefs.waterGoal; return [h('div', { class: 'water-num', role: 'status' }, h('b', { class: 'num' }, fmtWater(n)), h('div', { class: 'muted' }, t('water.of', { g: fmtWater(goal), p: num(n / goal, { style: 'percent', maximumFractionDigits: 0 }) }))),
    h('div', { class: 'presets', style: { margin: '18px 0 10px' } }, state.prefs.cupPresets.map((ml, i) => h('button', { class: 'btn', onclick: () => addWater(ml, refresh) }, `+${fmtWater(ml)}`, h('small', {}, t('water.preset.' + i))))),
    h('div', { class: 'hstack', style: { justifyContent: 'center' } }, h('button', { class: 'btn ghost', onclick: () => customWater(refresh) }, icon('plus', 'sm'), t('water.custom')), h('button', { class: 'btn ghost', onclick: async () => { const v = await formModal({ title: t('water.presets'), fields: state.prefs.cupPresets.map((ml, i) => ({ k: 'p' + i, label: `${t('water.preset.' + i)} (${t('unit.' + state.prefs.waterUnit)})`, type: 'number', min: 0.01, max: maxIn(), value: fromMl(ml), required: true })) }); if (v) { update((s) => { s.prefs.cupPresets = Object.values(v).map((x) => toMl(x)); }); refresh(); } } }, icon('edit', 'sm'), t('water.presets')))]; });
  const log = live(() => { const es = state.water.slice().sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at).slice(0, 12); return es.length ? es.map((e) => entryRow({ ic: 'leaf', title: fmtWater(e.ml), sub: [e.day === todayKey() ? t('common.today') : fmtDate(e.day, { day: 'numeric', month: 'short' }), timeOf(e) && fmtHM(timeOf(e))].filter(Boolean).join(' · '),
    onEdit: async () => { const v = await formModal({ title: t('common.edit'), fields: [{ k: 'v', label: `${t('common.amount')} (${t('unit.' + state.prefs.waterUnit)})`, type: 'number', min: 0.01, max: maxIn(), value: fromMl(e.ml), required: true }, dayField(e.day)] }); if (v) { update((s) => Object.assign(s.water.find((x) => x.id === e.id), { ml: toMl(v.v), day: v.day })); refresh(); } }, onDelete: () => removeWithUndo((s) => s.water, e.id, refresh) })) : h('p', { class: 'muted' }, t('common.nothingYet')); });
  const tr = trend(t('water.history'), (k) => waterOn(k) || null, { goal: () => state.prefs.waterGoal, fmt: (v) => num(+fromMl(v, state.prefs.waterUnit === 'ml' ? 'l' : state.prefs.waterUnit), { maximumFractionDigits: 1 }) + (state.prefs.waterUnit === 'oz' ? '' : 'L') });
  const cal = monthCalendar({ cell: (k, el) => { const n = waterOn(k); if (n) { el.style.background = `rgba(233,169,192,${0.1 + 0.45 * Math.min(1, n / state.prefs.waterGoal)})`; el.title = fmtWater(n); } } });
  paint();
  return h('div', { class: 'page' }, pageHead(t('nav.water'), t('water.sub'), segmented(['ml', 'l', 'oz'].map((u) => ({ value: u, label: t('unit.' + u) })), state.prefs.waterUnit, (u) => { update((s) => { s.prefs.waterUnit = u; }); refresh(); }, t('water.unit')), goalButton(t('water.goal'), () => fromMl(state.prefs.waterGoal), (v) => { update((s) => { s.prefs.waterGoal = toMl(v); }); refresh(); }, { min: 0.1, max: fromMl(15000), unit: t('unit.' + state.prefs.waterUnit), hint: t('water.note') })),
    h('div', { class: 'grid g2' }, h('section', { class: 'card e2' }, g.el, top), h('section', { class: 'card' }, cardTitle(t('common.recent')), log), tr, h('section', { class: 'card' }, cardTitle(t('common.month')), cal)), h('p', { class: 'faint', style: { marginTop: '16px', fontSize: '0.85rem' } }, t('water.note')));
}
