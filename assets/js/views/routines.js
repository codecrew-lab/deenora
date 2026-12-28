import { h, icon, uid, barLine } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, PRAYERS } from '../core/store.js';
import { todayKey, fmtHM, pad } from '../core/time.js';
import { emptyState, haptic } from '../core/ui.js';
import { pageHead, live, formModal, removeWithUndo, lastDays, cardTitle } from '../core/widgets.js';
import { getDay } from '../services/prayer.js';
import { paused } from '../core/pause.js';
import { fmtDur, sum } from '../services/metrics.js';

const KINDS = ['morning', 'evening', 'sleep', 'study', 'workout', 'custom'];
/** 'HH:MM' for a routine, or null. Prayer anchors need a timetable; nothing is guessed. */
export function routineTime(r, times) {
  if (!r.anchor) return r.time || null;
  if (!times?.[r.anchor]) return null;
  const [hh, mm] = times[r.anchor].split(':').map(Number), m = (hh * 60 + mm + (r.offset || 0) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
async function routineForm(e, after) {
  // In menstruation mode a routine tied to a prayer keeps its place, without prayer names on the screen
  const off = paused(), tied = off && e?.anchor;
  const v = await formModal({ title: t(e ? 'common.edit' : 'routine.new'), fields: [{ k: 'kind', label: t('routine.kind'), type: 'select', value: e?.kind || 'morning', options: KINDS.map((x) => ({ value: x, label: t('routine.k.' + x) })) }, { k: 'name', label: t('common.name'), value: e?.name, placeholder: t('routine.namePh') }, ...(off ? [] : [{ k: 'anchor', label: t('routine.anchor'), type: 'select', value: e?.anchor || '', options: [{ value: '', label: t('routine.noAnchor') }, ...PRAYERS.map((p) => ({ value: p, label: t('prayer.' + p) }))] }, { k: 'offset', label: t('routine.offset'), type: 'number', min: -300, max: 300, step: 5, value: e?.offset || 0, hint: t('routine.offsetHint') }]), !tied && { k: 'time', label: t('routine.time'), type: 'time', value: e?.time }].filter(Boolean), onDelete: e && (() => removeWithUndo((s) => s.routines, e.id, after)) });
  if (!v) return;
  if (tied) Object.assign(v, { anchor: e.anchor, offset: e.offset });
  const rec = { kind: v.kind, name: v.name || t('routine.k.' + v.kind), anchor: v.anchor || null, offset: v.anchor ? Math.round(v.offset || 0) : 0, time: v.anchor ? null : v.time || null };
  update((s) => { if (e) Object.assign(s.routines.find((x) => x.id === e.id), rec); else s.routines.push({ id: uid(), ...rec, items: [], log: {} }); }); after?.();
}
export async function render() {
  let times = null;
  function refresh() { body.refresh(); }
  const edit = (id, fn) => { update((s) => fn(s.routines.find((x) => x.id === id))); refresh(); };
  const itemForm = async (r, it) => { const v = await formModal({ title: t(it ? 'common.edit' : 'routine.addItem'), fields: [{ k: 'text', label: t('routine.activity'), value: it?.text, required: true }, { k: 'min', label: t('ex.min'), type: 'number', min: 0, max: 600, value: it?.min }] }); if (v) edit(r.id, (x) => { if (it) Object.assign(x.items.find((y) => y.id === it.id), v); else x.items.push({ id: uid(), ...v }); }); };
  const body = live(() => { const k = todayKey(); return state.routines.length ? h('div', { class: 'grid g2' }, state.routines.map((r) => {
    const log = (r.log[k] || []).filter((id) => r.items.some((i) => i.id === id)), tm = routineTime(r, times), full = lastDays(7).filter((d) => r.items.length && r.items.every((i) => r.log[d]?.includes(i.id))).length;
    return h('article', { class: 'card' }, cardTitle(r.name, h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${r.name}`, onclick: () => routineForm(r, refresh) }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${r.name}`, onclick: () => removeWithUndo((s) => s.routines, r.id, refresh) }, icon('trash', 'sm'))),
      h('p', { class: 'muted', style: { fontSize: '0.85rem', marginBottom: '10px' } }, [tm && fmtHM(tm), !paused() && r.anchor && t(r.offset > 0 ? 'routine.after' : r.offset < 0 ? 'routine.before' : 'routine.at', { n: Math.abs(r.offset), p: t('prayer.' + r.anchor) }), r.anchor && !tm && t('routine.needCity'), fmtDur(sum(r.items.map((i) => i.min)))].filter(Boolean).join(' · ')), r.items.length ? barLine(log.length / r.items.length) : null,
      r.items.map((it, i) => h('div', { class: 'routine-item' }, h('button', { class: 'habit-check', style: { width: '32px', height: '32px', borderRadius: '10px' }, 'aria-pressed': String(log.includes(it.id)), 'aria-label': it.text, onclick: () => { haptic(); edit(r.id, (x) => { const l = (x.log[k] ||= []); const j = l.indexOf(it.id); if (j >= 0) l.splice(j, 1); else l.push(it.id); }); } }, icon('check', 'sm')), h('span', { class: 'grow' }, it.text, it.min ? h('small', { class: 'faint' }, ` · ${fmtDur(it.min)}`) : null),
        h('button', { class: 'btn icon ghost sm', disabled: i === 0, 'aria-label': `${t('common.up')}: ${it.text}`, onclick: () => edit(r.id, (x) => { x.items.splice(i - 1, 0, x.items.splice(i, 1)[0]); }) }, icon('up', 'sm')), h('button', { class: 'btn icon ghost sm', disabled: i === r.items.length - 1, 'aria-label': `${t('common.down')}: ${it.text}`, onclick: () => edit(r.id, (x) => { x.items.splice(i + 1, 0, x.items.splice(i, 1)[0]); }) }, icon('down', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${it.text}`, onclick: () => itemForm(r, it) }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.delete')}: ${it.text}`, onclick: () => removeWithUndo((s) => s.routines.find((x) => x.id === r.id).items, it.id, refresh) }, icon('x', 'sm')))),
      h('div', { class: 'hstack between', style: { marginTop: '12px' } }, h('button', { class: 'btn sm', onclick: () => itemForm(r) }, icon('plus', 'sm'), t('routine.addItem')), h('small', { class: 'faint' }, t('routine.week', { n: num(full) })))); })) : emptyState('clock', t('routine.none'), t(paused() ? 'pause.routineNone' : 'routine.noneText')); });
  if (state.location) getDay(todayKey()).then((d) => { times = d.times; refresh(); }).catch(() => {});
  return h('div', { class: 'page' }, pageHead(t('nav.routines'), t(paused() ? 'pause.routineSub' : 'routine.sub'), h('button', { class: 'btn primary', onclick: () => routineForm(null, refresh) }, icon('plus', 'sm'), t('routine.new'))), body);
}
