import { h, icon, ring } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate } from '../core/time.js';
import { notice, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, entryRow, goalButton, trend, dayField, monthCalendar } from '../core/widgets.js';
import { stepsOn } from '../services/metrics.js';

/** One record per day. "Add" adds to the day's total; "edit" replaces it. */
export async function stepsForm(day, after, edit = false) {
  const cur = state.steps[day];
  const v = await formModal({ title: t(edit ? 'walk.edit' : 'walk.add'), fields: [{ k: 'steps', label: t('walk.steps'), type: 'number', min: edit ? 0 : 1, max: 200000, step: 1, value: edit ? cur?.steps : null, required: true }, { k: 'km', label: t('walk.km'), type: 'number', min: 0, max: 300, value: edit ? cur?.km : null }, ...(edit ? [] : [dayField(day)])] });
  if (!v) return;
  const k = edit ? day : v.day;
  update((s) => { const c = s.steps[k]; const km = edit ? v.km : (c?.km || 0) + (v.km || 0); s.steps[k] = { steps: Math.round(edit ? v.steps : (c?.steps || 0) + v.steps), src: 'manual', ...(km ? { km: +km.toFixed(2) } : {}) }; });
  toast(t('common.saved')); after?.();
}
export async function render() {
  const refresh = () => { top.refresh(); list.refresh(); tr.refresh(); cal.redraw(); };
  const top = live(() => { const n = stepsOn(todayKey()), g = state.prefs.stepGoal; return h('div', { style: { display: 'grid', justifyItems: 'center', gap: '16px', textAlign: 'center' } }, ring(n / g, num(n), 190, 12), h('p', { class: 'muted' }, t('walk.of', { g })), state.steps[todayKey()]?.km && h('p', {}, `${num(state.steps[todayKey()].km)} ${t('unit.km')}`), h('div', { class: 'hstack' }, h('button', { class: 'btn primary', onclick: () => stepsForm(todayKey(), refresh) }, icon('plus', 'sm'), t('walk.add')), state.steps[todayKey()] && h('button', { class: 'btn', onclick: () => stepsForm(todayKey(), refresh, true) }, t('walk.edit')))); }, 'section', { class: 'card e2' });
  const list = live(() => { const ks = Object.keys(state.steps).sort().reverse().slice(0, 12); return [cardTitle(t('walk.history')), ks.length ? ks.map((k) => entryRow({ ic: 'explore', title: t('live.steps', { n: state.steps[k].steps }), sub: [fmtDate(k, { day: 'numeric', month: 'long' }), state.steps[k].km && `${num(state.steps[k].km)} ${t('unit.km')}`, t('common.manual')].filter(Boolean).join(' · '), onEdit: () => stepsForm(k, refresh, true), onDelete: () => { const old = state.steps[k]; update((s) => { delete s.steps[k]; }); refresh(); toast(t('common.deleted'), { action: t('common.undo'), onAction: () => { update((s) => { s.steps[k] = old; }); refresh(); } }); } })) : h('p', { class: 'muted' }, t('common.nothingYet'))]; }, 'section', { class: 'card' });
  const tr = trend(t('nav.walking'), (k) => stepsOn(k) || null, { goal: () => state.prefs.stepGoal, fmt: (v) => num(Math.round(v)) });
  const cal = monthCalendar({ onPick: (k) => stepsForm(k, refresh, true), cell: (k, el) => { const n = stepsOn(k); if (n) { el.style.background = `rgba(233,169,192,${0.12 + 0.43 * Math.min(1, n / state.prefs.stepGoal)})`; el.title = num(n); } } });
  return h('div', { class: 'page' }, pageHead(t('nav.walking'), t('walk.sub'), goalButton(t('walk.goal'), () => state.prefs.stepGoal, (v) => { update((s) => { s.prefs.stepGoal = Math.round(v); }); refresh(); }, { min: 100 })), h('div', { style: { marginBottom: '16px' } }, notice(t('walk.honest'))), h('div', { class: 'grid g2', style: { alignItems: 'start' } }, top, tr, list, h('section', { class: 'card' }, cardTitle(t('common.month')), cal)));
}
