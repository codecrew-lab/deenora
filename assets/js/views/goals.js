import { h, icon, uid, ring } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, diffDays } from '../core/time.js';
import { emptyState } from '../core/ui.js';
import { pageHead, live, formModal, removeWithUndo, segmented } from '../core/widgets.js';
import { paused, openItems } from '../core/pause.js';
import { hiddenNote } from './paused.js';
import { goalProgress, GOAL_LINKS } from '../services/metrics.js';

const CATS = ['spiritual', 'fitness', 'hydration', 'sleep', 'reading', 'learning', 'productivity', 'personal', 'custom'];
async function goalForm(e, after) {
  const v = await formModal({ title: t(e ? 'common.edit' : 'goal.new'), fields: [{ k: 'title', label: t('goal.title'), value: e?.title, required: true }, { k: 'desc', label: t('goal.desc'), type: 'textarea', value: e?.desc }, { k: 'cat', label: t('common.category'), type: 'select', value: e?.cat || (paused() ? 'personal' : 'spiritual'), options: CATS.filter((x) => !paused() || x !== 'spiritual').map((x) => ({ value: x, label: t('gcat.' + x) })) }, { k: 'link', label: t('goal.link'), type: 'select', value: e?.link || '', options: [{ value: '', label: t('goal.manual') }, ...openItems(Object.keys(GOAL_LINKS).map((link) => ({ link }))).map((x) => x.link).map((x) => ({ value: x, label: t('glink.' + x) }))], hint: t('goal.linkHint') }, { k: 'target', label: t('goal.target'), type: 'number', min: 0.01, max: 1e9, value: e?.target, required: true }, { k: 'unit', label: t('goal.unit'), value: e?.unit, placeholder: t('goal.unitPh') }, { k: 'start', label: t('goal.start'), type: 'date', value: e?.start || todayKey(), required: true }, { k: 'end', label: t('goal.end'), type: 'date', value: e?.end }],
    validate: (x) => (x.end && x.end < x.start ? t('goal.badDates') : null), onDelete: e && (() => removeWithUndo((s) => s.goals, e.id, after)) });
  if (!v) return;
  update((s) => { if (e) Object.assign(s.goals.find((x) => x.id === e.id), v); else s.goals.push({ id: uid(), progress: 0, status: 'active', created: todayKey(), ...v }); }); after?.();
}
export const goalUnit = (g) => g.unit || (g.link ? t('glink.unit.' + g.link) : '');
export function goalCard(g, after) {
  const p = goalProgress(g), r = p / g.target, left = g.end && diffDays(todayKey(), g.end), set = (fn) => { update((s) => fn(s.goals.find((x) => x.id === g.id))); after(); };
  const add = async () => { const v = await formModal({ title: g.title, fields: [{ k: 'p', label: t('goal.current'), type: 'number', min: 0, max: 1e9, value: g.progress || 0, required: true }] }); if (v) set((x) => { x.progress = v.p; }); };
  return h('article', { class: 'card', style: { opacity: g.status === 'paused' ? 0.65 : 1 } }, h('div', { class: 'hstack', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, ring(r, num(Math.min(r, 1), { style: 'percent', maximumFractionDigits: 0 }), 76, 7), h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'goal-top' }, h('span', { class: 'badge' }, t('gcat.' + g.cat)), h('span', { style: { display: 'flex' } }, h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${g.title}`, onclick: () => goalForm(g, after) }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${g.title}`, onclick: () => removeWithUndo((s) => s.goals, g.id, after) }, icon('trash', 'sm')))), h('h3', { style: { fontSize: '1.05rem', margin: '8px 0 4px', overflowWrap: 'anywhere' } }, g.title), g.desc && h('p', { class: 'muted', style: { fontSize: '0.85rem' } }, g.desc), h('p', { class: 'num', style: { fontSize: '0.85rem', marginTop: '6px' } }, `${num(+p.toFixed(2))} / ${num(g.target)} ${goalUnit(g)}`), h('p', { class: 'faint', style: { fontSize: '0.78rem' } }, [g.link && t('goal.auto', { s: t('glink.' + g.link) }), g.end && (left >= 0 ? t('goal.left', { n: left }) : t('goal.ended', { d: fmtDate(g.end, { day: 'numeric', month: 'short' }) }))].filter(Boolean).join(' · ')))),
    h('div', { class: 'hstack', style: { marginTop: '14px', gap: '6px' } }, !g.link && g.status === 'active' && h('button', { class: 'btn sm', onclick: add }, t('goal.updateBtn')), g.status !== 'done' && h('button', { class: 'btn sm ghost', onclick: () => set((x) => { x.status = x.status === 'paused' ? 'active' : 'paused'; }) }, t(g.status === 'paused' ? 'goal.resume' : 'goal.pause')), h('button', { class: `btn sm ${r >= 1 && g.status !== 'done' ? 'primary' : 'ghost'}`, onclick: () => set((x) => { x.status = x.status === 'done' ? 'active' : 'done'; }) }, t(g.status === 'done' ? 'task.reopen' : 'goal.finish'))));
}
export async function render() {
  let st = 'active';
  function refresh() { body.refresh(); }
  const body = live(() => { const all = state.goals.filter((g) => g.status === st), gs = openItems(all); return [hiddenNote(all), gs.length ? h('div', { class: 'grid g2' }, gs.map((g) => goalCard(g, refresh))) : emptyState('target', t('goal.none.' + st), st === 'active' ? t('goal.noneText') : '')]; }, 'div', { style: { marginTop: '16px' } });
  return h('div', { class: 'page' }, pageHead(t('nav.goals'), t('goal.sub'), h('button', { class: 'btn primary', onclick: () => goalForm(null, refresh) }, icon('plus', 'sm'), t('goal.new'))), segmented(['active', 'paused', 'done'].map((x) => ({ value: x, label: t('goal.s.' + x) })), st, (v) => { st = v; refresh(); }, t('common.status')), body);
}
