import { h, svg, icon, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, fmtDate, weekday, parseKey, fmtHM } from '../core/time.js';
import { emptyState, toast, haptic } from '../core/ui.js';
import { pageHead, cardTitle, live, formModal, entryRow, removeWithUndo, dayField, lineChart, lastDays, dowName, segmented } from '../core/widgets.js';
import { paused } from '../core/pause.js';
import { moodOn } from '../services/metrics.js';
import { timeOf } from './water.js';

export function face(n) {
  const mouth = ['M11 24c2-4 10-4 12 0', 'M12 23c2-2 8-2 10 0', 'M12 22h10', 'M12 21c2 2.5 8 2.5 10 0', 'M10.5 20c2 6 11 6 13 0'][n - 1];
  return svg('svg', { class: 'mood-face', viewBox: '0 0 34 34', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'aria-hidden': 'true' }, svg('circle', { cx: 17, cy: 17, r: 14 }), svg('path', { d: 'M12.5 13v1.5M21.5 13v1.5' }), svg('path', { d: mouth }));
}
/** Five faces. Choosing one saves a check-in straight away; tapping again the same day edits it. */
export function moodPicker(after) {
  const last = () => state.mood.filter((m) => m.day === todayKey()).sort((a, b) => b.at - a.at)[0];
  const cur = last()?.mood;
  return h('div', { class: 'moods', role: 'group', 'aria-label': t('mood.ask') }, [1, 2, 3, 4, 5].map((n) => h('button', { 'aria-pressed': String(cur === n), onclick: () => { const l = last(); update((s) => { if (l) Object.assign(s.mood.find((m) => m.id === l.id), { mood: n, at: Date.now() }); else s.mood.push({ id: uid(), day: todayKey(), at: Date.now(), mood: n, stress: null, note: '' }); }); haptic(); toast(t('mood.saved')); after?.(); } }, face(n), t('mood.' + n))));
}
async function moodForm(e, after) {
  const v = await formModal({ title: t(e ? 'common.edit' : 'mood.checkin'), fields: [{ k: 'mood', label: t('mood.ask'), type: 'select', value: e?.mood || 3, options: [1, 2, 3, 4, 5].map((n) => ({ value: n, label: t('mood.' + n) })) }, { k: 'stress', label: t('mood.stress'), type: 'select', value: e?.stress ?? '', options: [{ value: '', label: '—' }, ...[0, 1, 2, 3].map((n) => ({ value: n, label: t('stress.' + n) }))] }, dayField(e?.day), { k: 'note', label: t('common.note'), type: 'textarea', value: e?.note }], onDelete: e && (() => removeWithUndo((s) => s.mood, e.id, after)) });
  if (!v) return;
  v.mood = +v.mood; v.stress = v.stress === '' ? null : +v.stress;
  update((s) => { if (e) Object.assign(s.mood.find((x) => x.id === e.id), v); else s.mood.push({ id: uid(), at: Date.now(), ...v }); }); after?.();
}
export async function journalForm(e, after, kind = 'journal') {
  const v = await formModal({ title: t(e ? 'common.edit' : 'journal.new'), fields: [{ k: 'kind', label: t('journal.kind'), type: 'select', value: e?.kind || kind, options: ['journal', 'gratitude', 'reflection'].map((x) => ({ value: x, label: t('journal.' + x) })) }, { k: 'text', label: t('journal.text'), type: 'textarea', value: e?.text, required: true, placeholder: t(paused() && (e?.kind || kind) === 'gratitude' ? 'pause.gratitude' : 'journal.ph.' + (e?.kind || kind)) }, dayField(e?.day)], onDelete: e && (() => removeWithUndo((s) => s.journal, e.id, after)) });
  if (!v) return;
  update((s) => { if (e) Object.assign(s.journal.find((x) => x.id === e.id), v); else s.journal.push({ id: uid(), at: Date.now(), ...v }); }); if (!e) toast(t('common.saved')); after?.();
}
export async function render() {
  let filter = 'all', n = 7;
  function refresh() { pick.refresh(); chart.refresh(); moods.refresh(); jr.refresh(); }
  const pick = live(() => { const l = state.mood.filter((m) => m.day === todayKey()).sort((a, b) => b.at - a.at)[0]; return [cardTitle(t('mood.ask')), moodPicker(refresh), h('div', { class: 'hstack', style: { marginTop: '14px' } }, h('button', { class: 'btn sm', onclick: () => moodForm(l, refresh) }, icon('edit', 'sm'), t('mood.details')), h('button', { class: 'btn ghost sm', onclick: () => moodForm(null, refresh) }, icon('plus', 'sm'), t('mood.another')))]; }, 'section', { class: 'card e2' });
  const chart = live(() => [cardTitle(t('mood.history'), segmented([{ value: 7, label: t('range.7') }, { value: 30, label: t('range.30') }], n, (v) => { n = v; chart.refresh(); }, t('mood.history'))), lineChart(lastDays(n).map((k) => ({ label: n === 7 ? dowName(weekday(k)) : num(parseKey(k).d), value: moodOn(k) })), { label: t('mood.history'), fmt: (v) => t('mood.' + Math.round(v)) }), h('p', { class: 'faint', style: { fontSize: '0.8rem' } }, t('mood.gaps'))], 'section', { class: 'card' });
  const moods = live(() => { const es = state.mood.slice().sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at).slice(0, 12); return [cardTitle(t('mood.checkins')), es.length ? es.map((e) => entryRow({ ic: 'heart', title: t('mood.' + e.mood), sub: [fmtDate(e.day, { day: 'numeric', month: 'short' }), timeOf(e) && fmtHM(timeOf(e)), e.stress != null && `${t('mood.stress')}: ${t('stress.' + e.stress)}`, e.note].filter(Boolean).join(' · '), onEdit: () => moodForm(e, refresh), onDelete: () => removeWithUndo((s) => s.mood, e.id, refresh) })) : h('p', { class: 'muted' }, t('common.nothingYet'))]; }, 'section', { class: 'card' });
  const jr = live(() => { const es = state.journal.filter((e) => filter === 'all' || e.kind === filter).sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at).slice(0, 40); return [cardTitle(t('journal.title'), h('button', { class: 'btn sm primary', onclick: () => journalForm(null, refresh, filter === 'all' ? 'journal' : filter) }, icon('plus', 'sm'), t('journal.new'))), segmented(['all', 'journal', 'gratitude', 'reflection'].map((x) => ({ value: x, label: t('journal.' + x) })), filter, (v) => { filter = v; jr.refresh(); }, t('journal.kind')),
    es.length ? es.map((e) => h('div', { class: 'entry', style: { alignItems: 'flex-start' } }, h('div', { class: 'grow' }, h('div', { class: 's' }, `${t('journal.' + e.kind)} · ${fmtDate(e.day)}`), h('p', { dir: 'auto', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: '4px' } }, e.text)), h('div', { class: 'acts' }, h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.edit'), onclick: () => journalForm(e, refresh) }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': t('common.delete'), onclick: () => removeWithUndo((s) => s.journal, e.id, refresh) }, icon('trash', 'sm'))))) : emptyState('journal', t('journal.none'), t('journal.noneText'))]; }, 'section', { class: 'card' });
  return h('div', { class: 'page' }, pageHead(t('nav.mood'), t('mood.sub')), h('div', { class: 'grid g2' }, pick, chart, jr, moods), h('p', { class: 'faint', style: { marginTop: '16px', fontSize: '0.85rem' } }, t('mood.note')));
}
