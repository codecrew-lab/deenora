import { h, svg, icon, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, fmtHM, addDays, weekday } from '../core/time.js';
import { emptyState, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, entryRow, removeWithUndo, goalButton, trend, stat, lastDays, dowName } from '../core/widgets.js';
import { sleepOn, sleepMin, fmtDur, avg } from '../services/metrics.js';

export async function sleepForm(e, after) {
  const today = todayKey();
  const v = await formModal({ title: t(e ? 'common.edit' : 'sleep.add'), fields: [{ k: 'day', label: t('sleep.wakeDay'), type: 'date', value: e?.day || today, max: today, required: true }, { k: 'bed', label: t('sleep.bed'), type: 'time', value: e?.bed.slice(11) || '22:30', required: true }, { k: 'wake', label: t('sleep.wake'), type: 'time', value: e?.wake.slice(11) || '06:00', required: true }, { k: 'note', label: t('common.note'), type: 'textarea', value: e?.note }],
    validate: (x) => (x.bed === x.wake ? t('sleep.same') : null), onDelete: e && (() => removeWithUndo((s) => s.sleep, e.id, after)) });
  if (!v) return;
  // A bedtime later than the wake time belongs to the evening before.
  const rec = { day: v.day, wake: `${v.day}T${v.wake}`, bed: `${v.bed > v.wake ? addDays(v.day, -1) : v.day}T${v.bed}`, note: v.note, src: 'manual' };
  update((s) => { if (e) Object.assign(s.sleep.find((x) => x.id === e.id), rec); else s.sleep.push({ id: uid(), ...rec }); });
  if (!e) toast(t('common.saved')); after?.();
}
/** Bars from bedtime to wake time on a 18:00 → 18:00 axis. */
function pattern() {
  const days = lastDays(7), W = 420, L = 44, rowH = 24, s = svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${7 * rowH + 20}`, role: 'img', 'aria-label': t('sleep.pattern') + ': ' + days.map((k) => `${dowName(weekday(k))} ${sleepOn(k) == null ? t('common.noRecord') : fmtDur(sleepOn(k))}`).join(', ') });
  const x = (min) => L + (min / 1440) * (W - L);
  [0, 6, 12, 18].forEach((hh) => { s.append(svg('line', { x1: x(hh * 60), x2: x(hh * 60), y1: 0, y2: 7 * rowH, stroke: 'var(--glass-border)' })); const tx = svg('text', { x: x(hh * 60) + 2, y: 7 * rowH + 14 }); tx.textContent = fmtHM(`${String((18 + hh) % 24).padStart(2, '0')}:00`); s.append(tx); });
  days.forEach((k, i) => { const tx = svg('text', { x: 0, y: i * rowH + 16 }); tx.textContent = dowName(weekday(k)); s.append(tx); const zero = Date.parse(addDays(k, -1) + 'T18:00:00Z'); for (const e of state.sleep.filter((z) => z.day === k)) { const a = Math.max(0, (Date.parse(e.bed + ':00Z') - zero) / 60000), b = Math.min(1440, (Date.parse(e.wake + ':00Z') - zero) / 60000); if (b > a) s.append(svg('rect', { x: x(a), y: i * rowH + 5, width: x(b) - x(a), height: 14, rx: 7, fill: 'var(--rose)' })); } });
  return s;
}
export async function render() {
  const refresh = () => { top.refresh(); list.refresh(); tr.refresh(); pat.refresh(); };
  const top = live(() => { const w = lastDays(7), a = avg(w.map(sleepOn)), main = w.map((k) => state.sleep.filter((e) => e.day === k).sort((x, y) => sleepMin(y) - sleepMin(x))[0]).filter(Boolean); const beds = main.map((e) => (Date.parse(e.bed + ':00Z') - Date.parse(addDays(e.day, -1) + 'T12:00:00Z')) / 60000); const spread = beds.length > 1 ? Math.max(...beds) - Math.min(...beds) : null;
    return [h('div', { class: 'stats' }, stat(fmtDur(sleepOn(todayKey())), t('sleep.last')), stat(fmtDur(a), t('sleep.avg')), stat(spread == null ? '—' : fmtDur(spread), t('sleep.spread'))), h('p', { class: 'muted', style: { marginTop: '16px' } }, t('sleep.goalLine', { g: fmtDur(state.prefs.sleepGoal * 60) }))]; }, 'section', { class: 'card e2' });
  const pat = live(() => [cardTitle(t('sleep.pattern')), pattern()], 'section', { class: 'card' });
  const list = live(() => { const es = state.sleep.slice().sort((a, b) => b.wake.localeCompare(a.wake)).slice(0, 20); return [cardTitle(t('sleep.history')), es.length ? es.map((e) => entryRow({ ic: 'moon', title: fmtDur(sleepMin(e)), sub: [fmtDate(e.day, { day: 'numeric', month: 'short' }), `${fmtHM(e.bed.slice(11))} – ${fmtHM(e.wake.slice(11))}`, t('common.manual'), e.note].filter(Boolean).join(' · '), onEdit: () => sleepForm(e, refresh), onDelete: () => removeWithUndo((s) => s.sleep, e.id, refresh) })) : emptyState('moon', t('sleep.none'), t('sleep.noneText'))]; }, 'section', { class: 'card' });
  const tr = trend(t('sleep.duration'), sleepOn, { goal: () => state.prefs.sleepGoal * 60, fmt: (v) => num(v / 60, { maximumFractionDigits: 1 }) + t('unit.hShort') });
  return h('div', { class: 'page' }, pageHead(t('nav.sleep'), t('sleep.sub'), goalButton(t('sleep.goal'), () => state.prefs.sleepGoal, (v) => { update((s) => { s.prefs.sleepGoal = v; }); refresh(); }, { min: 1, max: 16, unit: t('unit.hours') }), h('button', { class: 'btn primary', onclick: () => sleepForm(null, refresh) }, icon('plus', 'sm'), t('sleep.add'))), h('div', { class: 'grid g2', style: { alignItems: 'start' } }, top, pat, tr, list), h('p', { class: 'faint', style: { marginTop: '16px', fontSize: '0.85rem' } }, t('sleep.note')));
}
