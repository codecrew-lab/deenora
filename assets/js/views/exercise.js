import { h, icon, uid, barLine } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate } from '../core/time.js';
import { emptyState, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, entryRow, removeWithUndo, goalButton, trend, dayField, monthCalendar, stat } from '../core/widgets.js';
import { exerciseOn, fmtDur, weekDays, monthDays, sum } from '../services/metrics.js';

export const TYPES = ['walking', 'running', 'cycling', 'gym', 'strength', 'stretching', 'yoga', 'home', 'sports', 'custom'];
export const exName = (e) => (e.type === 'custom' && e.name) || t('ex.' + e.type);
export async function exerciseForm(e, after, day) {
  const v = await formModal({ title: t(e ? 'common.edit' : 'ex.add'), fields: [
    { k: 'type', label: t('ex.type'), type: 'select', value: e?.type || 'walking', options: TYPES.map((x) => ({ value: x, label: t('ex.' + x) })) }, { k: 'name', label: t('ex.name'), value: e?.name },
    { k: 'min', label: t('ex.min'), type: 'number', min: 1, max: 1440, value: e?.min, required: true }, { k: 'km', label: t('ex.km'), type: 'number', min: 0, max: 1000, value: e?.km },
    { k: 'intensity', label: t('ex.intensity'), type: 'select', value: e?.intensity || 2, options: [1, 2, 3].map((x) => ({ value: x, label: t('ex.i' + x) })) }, dayField(e?.day || day), { k: 'note', label: t('common.note'), type: 'textarea', value: e?.note }],
    onDelete: e && (() => removeWithUndo((s) => s.exercise, e.id, after)) });
  if (!v) return;
  v.intensity = +v.intensity; v.min = Math.round(v.min);
  update((s) => { if (e) Object.assign(s.exercise.find((x) => x.id === e.id), v); else s.exercise.push({ id: uid(), at: Date.now(), ...v }); });
  if (!e) toast(t('common.saved'));
  after?.();
}
export async function render() {
  let pick = null;
  const refresh = () => { top.refresh(); list.refresh(); tr.refresh(); cal.redraw(); };
  const top = live(() => { const w = sum(weekDays().map(exerciseOn)), g = state.prefs.moveWeekGoal, md = new Set(monthDays()), mo = state.exercise.filter((e) => md.has(e.day)); return [h('div', { class: 'stats' }, stat(fmtDur(w), t('ex.week')), stat(fmtDur(sum(mo.map((e) => e.min))), t('ex.month')), stat(num(mo.length), t('ex.sessions'))), h('p', { class: 'muted', style: { margin: '16px 0 8px' } }, t('live.of', { a: fmtDur(w), b: fmtDur(g) })), barLine(w / g)]; }, 'section', { class: 'card e2' });
  const list = live(() => { const es = state.exercise.filter((e) => !pick || e.day === pick).sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at).slice(0, 30); return [cardTitle(pick ? fmtDate(pick, { day: 'numeric', month: 'long' }) : t('ex.history'), pick && h('button', { class: 'btn sm', onclick: () => { pick = null; list.refresh(); } }, t('common.showAll'))), es.length ? es.map((e) => entryRow({ ic: 'chart', title: exName(e), sub: [fmtDate(e.day, { day: 'numeric', month: 'short' }), fmtDur(e.min), e.km && `${num(e.km)} ${t('unit.km')}`, t('ex.i' + e.intensity), e.note].filter(Boolean).join(' · '), onEdit: () => exerciseForm(e, refresh), onDelete: () => removeWithUndo((s) => s.exercise, e.id, refresh) })) : emptyState('chart', t('ex.none'), t('ex.noneText'))]; }, 'section', { class: 'card' });
  const tr = trend(t('ex.minutes'), (k) => exerciseOn(k) || null, { fmt: (v) => num(Math.round(v)) });
  const cal = monthCalendar({ onPick: (k) => { pick = k; list.refresh(); }, cell: (k, el) => { const n = exerciseOn(k); if (n) el.style.background = `rgba(233,169,192,${0.15 + 0.4 * Math.min(1, n / 60)})`; } });
  return h('div', { class: 'page' }, pageHead(t('nav.exercise'), t('ex.sub'), goalButton(t('ex.weekGoal'), () => state.prefs.moveWeekGoal, (v) => { update((s) => { s.prefs.moveWeekGoal = Math.round(v); }); refresh(); }, { max: 10000, unit: t('unit.min') }), h('button', { class: 'btn primary', onclick: () => exerciseForm(null, refresh, pick) }, icon('plus', 'sm'), t('ex.add'))),
    h('div', { class: 'grid g2', style: { alignItems: 'start' } }, top, tr, list, h('section', { class: 'card' }, cardTitle(t('ex.calendar')), cal)), h('p', { class: 'faint', style: { marginTop: '16px', fontSize: '0.85rem' } }, t('ex.noCalories')));
}
