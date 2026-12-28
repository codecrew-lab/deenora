import { h, icon, uid } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, fmtHM, addDays } from '../core/time.js';
import { emptyState, haptic, toast } from '../core/ui.js';
import { pageHead, live, formModal, removeWithUndo, segmented, dowName } from '../core/widgets.js';
import { weekDays } from '../services/metrics.js';
import { weekday } from '../core/time.js';

export function toggleTask(x, after) { update((s) => { const y = s.tasks.find((z) => z.id === x.id); y.done = !y.done; y.doneAt = y.done ? Date.now() : null; y.doneDay = y.done ? todayKey() : null; }); haptic(); after?.(); }
export function addTask(v) { update((s) => s.tasks.push({ id: uid(), prio: 0, kind: 'task', list: '', notes: '', due: null, dueTime: null, done: false, doneAt: null, doneDay: null, remind: false, created: todayKey(), ...v })); }
export async function taskForm(e, after, due) {
  const v = await formModal({ title: t(e ? 'common.edit' : 'task.new'), fields: [{ k: 'title', label: t('task.title'), value: e?.title, required: true }, { k: 'prio', label: t('task.prio'), type: 'select', value: e?.prio ?? 0, options: [0, 1, 2].map((x) => ({ value: x, label: t('prio.' + x) })) }, { k: 'due', label: t('task.due'), type: 'date', value: e?.due || due }, { k: 'dueTime', label: t('task.time'), type: 'time', value: e?.dueTime }, { k: 'kind', label: t('task.kind'), type: 'select', value: e?.kind || 'task', options: ['task', 'study', 'reading'].map((x) => ({ value: x, label: t('kind.' + x) })) }, { k: 'list', label: t('task.list'), value: e?.list }, { k: 'remind', label: t('task.remind'), type: 'select', value: e?.remind ? 1 : 0, options: [{ value: 0, label: t('common.off') }, { value: 1, label: t('common.on') }], hint: t('rem.openOnly') }, { k: 'notes', label: t('common.note'), type: 'textarea', value: e?.notes }],
    validate: (x) => (+x.remind && !(x.due && x.dueTime) ? t('task.remindNeeds') : null), onDelete: e && (() => removeWithUndo((s) => s.tasks, e.id, after)) });
  if (!v) return;
  Object.assign(v, { prio: +v.prio, remind: !!+v.remind, due: v.due || null, dueTime: v.dueTime || null });
  if (e) update((s) => Object.assign(s.tasks.find((x) => x.id === e.id), v)); else { addTask(v); toast(t('common.saved')); }
  after?.();
}
export function taskRow(x, after) {
  const late = !x.done && x.due && x.due < todayKey();
  return h('div', { class: 'task' + (x.done ? ' done' : '') }, h('button', { class: 'tick', 'aria-pressed': String(x.done), 'aria-label': `${x.title}: ${t(x.done ? 'task.reopen' : 'task.complete')}`, onclick: () => toggleTask(x, after) }, icon('check', 'sm')),
    h('div', { class: 'grow' }, h('div', { class: 'ttl', dir: 'auto' }, x.title), h('div', { class: 'sub' }, x.prio > 0 && h('span', { class: 'prio-' + x.prio }, t('prio.' + x.prio)), x.due && h('span', {}, late ? t('task.carried', { d: fmtDate(x.due, { day: 'numeric', month: 'short' }) }) : x.due === todayKey() ? t('common.today') : fmtDate(x.due, { weekday: 'short', day: 'numeric', month: 'short' }), x.dueTime && ` ${fmtHM(x.dueTime)}`), x.kind !== 'task' && h('span', {}, t('kind.' + x.kind)), x.list && h('span', {}, x.list), x.remind && icon('bell', 'sm'))),
    h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${x.title}`, onclick: () => taskForm(x, after) }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${x.title}`, onclick: () => removeWithUndo((s) => s.tasks, x.id, after) }, icon('trash', 'sm')));
}
const sorter = (a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.dueTime || '99').localeCompare(b.dueTime || '99') || b.prio - a.prio;
export async function render() {
  let view = 'today', list = '';
  function refresh() { body.refresh(); }
  const input = h('input', { class: 'input', placeholder: t('task.quick'), 'aria-label': t('task.quick'), maxlength: 300 });
  const quick = h('form', { class: 'hstack', style: { flexWrap: 'nowrap', margin: '16px 0' }, onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) { input.focus(); return; } addTask({ title: v, due: view === 'upcoming' ? addDays(todayKey(), 1) : view === 'all' ? null : todayKey(), list }); input.value = ''; if (view === 'completed') view = 'today'; refresh(); } }, input, h('button', { class: 'btn primary', type: 'submit' }, icon('plus', 'sm'), t('common.add')));
  const body = live(() => {
    const k = todayKey(), lists = [...new Set(state.tasks.map((x) => x.list).filter(Boolean))], ts = state.tasks.filter((x) => !list || x.list === list);
    const chips = lists.length ? h('div', { class: 'chips scroll', style: { marginBottom: '12px' } }, ['', ...lists].map((l) => h('button', { class: 'chip', 'aria-pressed': String(l === list), onclick: () => { list = l; refresh(); } }, l || t('task.allLists')))) : null;
    const card = (xs, none) => h('section', { class: 'card' }, xs.length ? xs.map((x) => taskRow(x, refresh)) : emptyState('check', none, ''));
    if (view === 'week') return [chips, h('div', { class: 'grid g2' }, weekDays(k).map((d) => { const xs = ts.filter((x) => x.due === d).sort(sorter); return h('section', { class: 'card' }, h('div', { class: 'card-title' }, h('h3', {}, `${dowName(weekday(d), 'long')} · ${fmtDate(d, { day: 'numeric', month: 'short' })}`), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('task.new')}: ${fmtDate(d)}`, onclick: () => taskForm(null, refresh, d) }, icon('plus', 'sm'))), xs.length ? xs.map((x) => taskRow(x, refresh)) : h('p', { class: 'faint' }, t('task.free'))); }))];
    if (view === 'today') { const done = ts.filter((x) => x.done && x.doneDay === k); return [chips, card(ts.filter((x) => !x.done && x.due && x.due <= k).sort(sorter), t('task.noneToday')), done.length ? h('details', { class: 'card', style: { marginTop: '14px' } }, h('summary', {}, t('task.doneToday', { n: done.length })), done.map((x) => taskRow(x, refresh))) : null]; }
    if (view === 'upcoming') return [chips, card(ts.filter((x) => !x.done && x.due > k).sort(sorter), t('task.noneUpcoming'))];
    if (view === 'completed') return [chips, card(ts.filter((x) => x.done).sort((a, b) => b.doneAt - a.doneAt).slice(0, 100), t('task.noneDone'))];
    return [chips, card(ts.slice().sort((a, b) => a.done - b.done || sorter(a, b)), t('task.none'))];
  });
  return h('div', { class: 'page' }, pageHead(t('nav.tasks'), t('task.sub'), h('button', { class: 'btn', onclick: () => taskForm(null, refresh, todayKey()) }, icon('plus', 'sm'), t('task.new'))), segmented(['today', 'upcoming', 'week', 'completed', 'all'].map((x) => ({ value: x, label: t('task.v.' + x) })), view, (v) => { view = v; refresh(); }, t('nav.tasks')), quick, body);
}
