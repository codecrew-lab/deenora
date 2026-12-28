import { h, icon, uid } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, weekday, fmtDate } from '../core/time.js';
import { emptyState, haptic, modal } from '../core/ui.js';
import { pageHead, live, formModal, removeWithUndo, monthCalendar, stat, dowName, segmented } from '../core/widgets.js';
import { paused, openItems } from '../core/pause.js';
import { hiddenNote } from './paused.js';
import { habitDue, habitRate, habitStreak, habitWeekCount, weekDays } from '../services/metrics.js';

const IDEAS = ['water', 'exercise', 'read', 'study', 'sleep', 'walk', 'skill', 'quran', 'morning', 'evening', 'screen'];
export const catName = (c) => { const k = 'hcat.' + c.toLowerCase(); const x = t(k); return x === k ? c : x; };
export function toggleHabit(hb, day, after) { update((s) => { const x = s.habits.find((y) => y.id === hb.id); if (x.done[day]) delete x.done[day]; else x.done[day] = true; }); haptic(); after?.(); }
export function habitCheck(hb, day, after) { const on = !!hb.done[day]; return h('button', { class: 'habit-check', 'aria-pressed': String(on), 'aria-label': `${hb.name}: ${t(on ? 'habit.done' : 'habit.mark')}`, onclick: () => toggleHabit(hb, day, after) }, icon('check')); }
const freqText = (hb) => (hb.freq.type === 'daily' ? t('habit.daily') : hb.freq.type === 'days' ? hb.freq.days.map((d) => dowName(d)).join(', ') : t('habit.weeklyN', { n: hb.freq.times }));

async function habitForm(e, after, preset) {
  const open = openItems(state.habitCats.map((cat) => ({ cat }))).map((x) => x.cat), cats = open.map((c) => ({ value: c, label: catName(c) }));
  const v = await formModal({ title: t(e ? 'common.edit' : 'habit.new'), fields: [{ k: 'name', label: t('common.name'), value: e?.name || preset, required: true }, { k: 'cat', label: t('common.category'), type: 'select', value: e?.cat || open[0], options: cats }, { k: 'newCat', label: t('habit.newCat') }, { k: 'type', label: t('habit.freq'), type: 'select', value: e?.freq.type || 'daily', options: ['daily', 'days', 'weekly'].map((x) => ({ value: x, label: t('habit.f.' + x) })) }, { k: 'days', label: t('habit.days'), type: 'days', value: e?.freq.days || [1, 3, 5] }, { k: 'times', label: t('habit.times'), type: 'number', min: 1, max: 7, step: 1, value: e?.freq.times || 3 }, { k: 'remind', label: t('habit.remind'), type: 'time', value: e?.remind, hint: t('rem.openOnly') }],
    validate: (x) => (x.type === 'days' && !x.days.length ? t('habit.pickDay') : null), onDelete: e && (() => removeWithUndo((s) => s.habits, e.id, after)) });
  if (!v) return;
  const freq = v.type === 'days' ? { type: 'days', days: v.days } : v.type === 'weekly' ? { type: 'weekly', times: Math.round(v.times || 1) } : { type: 'daily' };
  update((s) => { const cat = v.newCat || v.cat; if (!s.habitCats.includes(cat)) s.habitCats.push(cat); const rec = { name: v.name, cat, freq, remind: v.remind || null }; if (e) Object.assign(s.habits.find((x) => x.id === e.id), rec); else s.habits.push({ id: uid(), ...rec, done: {}, created: todayKey(), archived: false }); }); after?.();
}
function history(hb, after) {
  const cal = monthCalendar({ onPick: (k) => { toggleHabit(hb, k, after); cal.redraw(); info.refresh(); }, cell: (k, el) => { if (hb.done[k]) el.style.background = 'rgba(233,169,192,0.5)'; } });
  const info = live(() => { const r = habitRate(hb), st = habitStreak(hb); return h('div', { class: 'stats', style: { marginBottom: '16px' } }, stat(num(Object.keys(hb.done).length), t('habit.total')), stat(r == null ? '—' : num(r, { style: 'percent', maximumFractionDigits: 0 }), t('habit.rate')), st != null && stat(num(st), t('habit.streak'))); });
  modal({ title: hb.name, body: [info, cal, h('p', { class: 'faint', style: { marginTop: '12px', fontSize: '0.8rem' } }, t('habit.calHint'))] });
}
export async function render() {
  let filter = 'today';
  const body = live(() => {
    const k = todayKey(), mine = openItems(state.habits), hs = mine.filter((x) => (filter === 'archived' ? x.archived : !x.archived && (filter === 'all' || habitDue(x, k))));
    if (!hs.length) return [hiddenNote(state.habits), emptyState('check', t(filter === 'archived' ? 'habit.noArchived' : mine.length ? 'habit.noneToday' : 'habit.none'), mine.length ? '' : t('habit.noneText'), !mine.length && h('div', { class: 'chips', style: { justifyContent: 'center', marginTop: '10px' } }, IDEAS.filter((i) => !paused() || !['quran', 'morning', 'evening'].includes(i)).map((i) => h('button', { class: 'chip', onclick: () => habitForm(null, refresh, t('idea.' + i)) }, icon('plus', 'sm'), t('idea.' + i)))))];
    return [hiddenNote(state.habits), ...[...new Set(hs.map((x) => x.cat))].map((c) => h('section', {}, h('h2', { class: 'eyebrow', style: { margin: '14px 0 10px' } }, catName(c)), h('div', { class: 'grid g2' }, hs.filter((x) => x.cat === c).map((hb) => { const week = weekDays(k); return h('article', { class: 'card habit' }, h('div', { class: 'habit-top' }, !hb.archived && habitCheck(hb, k, refresh), h('div', { style: { flex: 1, minWidth: 0 } }, h('b', { style: { overflowWrap: 'anywhere' } }, hb.name), h('div', { class: 'faint', style: { fontSize: '0.8rem' } }, freqText(hb), hb.freq.type === 'weekly' && ` · ${num(habitWeekCount(hb, k))}/${num(hb.freq.times)}`)), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('habit.history')}: ${hb.name}`, onclick: () => history(hb, refresh) }, icon('calendar', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': `${t('common.edit')}: ${hb.name}`, onclick: () => habitForm(hb, refresh) }, icon('edit', 'sm')), h('button', { class: 'btn icon ghost sm', 'aria-label': t(hb.archived ? 'habit.restore' : 'habit.archive'), title: t(hb.archived ? 'habit.restore' : 'habit.archive'), onclick: () => { update((s) => { s.habits.find((x) => x.id === hb.id).archived = !hb.archived; }); refresh(); } }, icon(hb.archived ? 'undo' : 'download', 'sm'))), h('div', { class: 'week-strip', role: 'img', 'aria-label': t('habit.weekLabel', { n: habitWeekCount(hb, k) }) }, week.map((d) => h('span', { title: fmtDate(d), class: hb.done[d] ? 'on' : hb.freq.type === 'days' && !hb.freq.days.includes(weekday(d)) ? 'off' : '' })))); }))))];
  });
  function refresh() { body.refresh(); }
  return h('div', { class: 'page' }, pageHead(t('nav.habits'), t('habit.sub'), h('button', { class: 'btn primary', onclick: () => habitForm(null, refresh) }, icon('plus', 'sm'), t('habit.new'))), segmented(['today', 'all', 'archived'].map((x) => ({ value: x, label: t('habit.t.' + x) })), filter, (v) => { filter = v; refresh(); }, t('nav.habits')), body);
}
