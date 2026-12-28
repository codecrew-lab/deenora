import { h, icon, barLine } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update } from '../core/store.js';
import { todayKey, hijri, findHijri, calcStart, addDays, diffDays, fmtDate, fmtHM } from '../core/time.js';
import { notice, toast } from '../core/ui.js';
import { pageHead, cardTitle, live, segmented, stat } from '../core/widgets.js';
import { getDay } from '../services/prayer.js';
import { quranOn, sum } from '../services/metrics.js';
import { needCity } from './onboarding.js';
import { sourceNote, polarNote } from './times.js';
import { paused, PAUSES } from '../core/pause.js';
import { pausedNote } from './paused.js';
import { getDua } from '../data/duas.js';
import { duaRow } from './duaarabic.js';

const GOALS = ['quran', 'taraweeh', 'sadaqah', 'dua', 'dhikr'], DUAS_ = ['iftar', 'laylat-qadr', 'inni-saim', 'new-moon'];
export function ramadanInfo() {
  const today = todayKey(), hd = hijri(today);
  const start = hd.m === 9 ? addDays(today, 1 - hd.d) : findHijri(9, 1);
  const eid = findHijri(10, 1, start, 31);
  return { start, eid, len: diffDays(start, eid), year: hijri(start).y, now: hd.m === 9, n: hd.m === 9 ? hd.d : null };
}
/** The user's own mosque decides: set the first day of Ramadan and Eid; everything else follows. */
function moonCard(R) {
  const Y = R.year, sk = `${Y}-9`, ek = `${Y}-10`, set = state.prefs.hijriStarts, base = calcStart(Y, 9, R.start), calcEid = calcStart(Y, 10, R.eid);
  const fmt = (k) => fmtDate(k, { weekday: 'short', day: 'numeric', month: 'long' });
  const save = (start, eid) => { update((s) => { const m = s.prefs.hijriStarts; if (start === base && eid === calcEid) { delete m[sk]; delete m[ek]; } else { m[sk] = start; m[ek] = eid; } }); toast(t('common.saved')); window.DEENORA.refreshAll(); };
  const pick = (label, val, opts, fn) => h('label', { class: 'field' }, h('span', {}, label), h('select', { class: 'select', onchange: (e) => fn(e.target.value) }, opts.map((k) => h('option', { value: k, selected: k === val }, fmt(k) + (k === (label === t('ram.first') ? base : calcEid) ? ` (${t('ram.calculated')})` : '')))));
  const starts = [...new Set([-2, -1, 0, 1, 2].map((i) => addDays(base, i)).concat(R.start))].sort();
  return h('details', { class: 'card fold', open: !!(set[sk] || set[ek]), style: { marginBottom: '16px' } }, h('summary', {}, h('b', {}, t('ram.moonTitle')), h('span', { class: 'muted' }, t('ram.moonAsk'))), h('p', { class: 'muted', style: { marginBottom: '14px' } }, t('ram.moon')),
    h('div', { class: 'grid g2' }, pick(t('ram.first'), R.start, starts, (v) => save(v, [29, 30].includes(diffDays(v, calcEid)) ? calcEid : addDays(v, diffDays(v, calcEid) < 29 ? 29 : 30))),
      pick(t('ram.eid'), R.eid, [29, 30].map((x) => addDays(R.start, x)), (v) => save(R.start, v))), (set[sk] || set[ek]) && h('button', { class: 'btn sm', style: { marginTop: '14px' }, onclick: () => save(base, calcEid) }, t('ram.useCalc')));
}
export async function render() {
  const R = ramadanInfo(), today = todayKey(), Y = String(R.year);
  let n = R.n || 1;
  const rec = () => state.ramadan[Y] || { days: {}, notes: {}, goals: {} };
  const put = (fn) => { update((s) => { const r = (s.ramadan[Y] ||= {}); r.days ||= {}; r.notes ||= {}; r.goals ||= {}; fn(r); }); };
  const dayKey = () => addDays(R.start, n - 1);
  const times = h('div'), refresh = () => { day.refresh(); grid.refresh(); st.refresh(); };
  const loadTimes = () => { const k = dayKey(); times.replaceChildren(); if (!state.location) { times.append(needCity(loadTimes)); return; } getDay(k).then((d) => { if (k !== dayKey()) return; if (d.polar) { times.replaceChildren(polarNote(d)); return; } times.replaceChildren(h('div', { class: 'stats' }, stat(fmtHM(d.times.fajr), t('ram.suhoorEnds')), stat(fmtHM(d.times.maghrib), t('ram.iftar'))), h('p', { class: 'faint', style: { fontSize: '0.78rem', marginTop: '8px' } }, `${state.location.name} · `, sourceNote(d))); }).catch(() => times.replaceChildren(notice(t('times.failed'), 'warn'))); };
  const day = live(() => { const r = rec(), k = dayKey(), future = k > today; const note = h('textarea', { class: 'textarea', 'aria-label': t('ram.reflection'), placeholder: t('ram.reflectionPh'), disabled: future }, r.notes?.[k] || ''); const at = k; note.addEventListener('change', () => { put((x) => { if (note.value.trim()) x.notes[at] = note.value.trim(); else delete x.notes[at]; }); toast(t('common.saved')); });
    return [cardTitle(t('ram.dayN', { n }), h('span', { class: 'faint' }, fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' }))), future ? [paused() && PAUSES.fasting && pausedNote(), h('p', { class: 'muted' }, t('ram.future'))] : [paused() && PAUSES.fasting ? pausedNote() : segmented(['fasted', 'missed', 'excused', ''].map((v) => ({ value: v, label: t('fast.' + (v || 'none')) })), r.days?.[k] || '', (v) => { put((x) => { if (v) x.days[at] = v; else delete x.days[at]; }); grid.refresh(); st.refresh(); }, t('ram.fast')), h('p', { class: 'label', style: { margin: '18px 0 8px' } }, t('ram.goals')), h('div', { class: 'chips' }, GOALS.filter((g) => !paused() || !['quran', 'taraweeh', 'dua', 'dhikr'].includes(g)).map((g) => { const b = h('button', { class: 'chip', 'aria-pressed': String(!!r.goals?.[k]?.[g]), onclick: () => { put((x) => { const o = (x.goals[at] ||= {}); if (o[g]) delete o[g]; else o[g] = true; }); b.setAttribute('aria-pressed', String(!!rec().goals[at]?.[g])); } }, t('rgoal.' + g)); return b; })), h('label', { class: 'field', style: { marginTop: '18px' } }, h('span', {}, t('ram.reflection')), note)]]; }, 'section', { class: 'card e2' });
  const grid = live(() => { const r = rec(); return h('div', { class: 'cal' }, Array.from({ length: R.len }, (_, i) => { const k = addDays(R.start, i), s = r.days?.[k]; return h('button', { class: `day${k === today ? ' today' : ''}${i + 1 === n ? ' sel' : ''}${k > today ? ' future' : ''}`, 'aria-label': `${t('ram.dayN', { n: i + 1 })}, ${fmtDate(k)}${s ? ', ' + t('fast.' + s) : ''}`, onclick: () => { n = i + 1; loadTimes(); refresh(); } }, num(i + 1), h('span', { class: 'mini' }, h('i', { class: { fasted: 'done', excused: 'late', missed: 'missed' }[s] || '' }))); })); });
  const st = live(() => { const days = rec().days || {}, d = Array.from({ length: R.len }, (_, i) => days[addDays(R.start, i)]).filter(Boolean), c = (x) => d.filter((y) => y === x).length; const ay = sum(Array.from({ length: R.len }, (_, i) => quranOn(addDays(R.start, i)))); return [h('div', { class: 'stats' }, ['fasted', 'missed', 'excused'].map((x) => stat(num(c(x)), t('fast.' + x)))), !paused() && [h('p', { class: 'muted', style: { margin: '18px 0 8px' } }, t('ram.quran', { n: ay })), barLine(ay / 6236), h('a', { class: 'btn sm', href: '#/quran', style: { marginTop: '12px' } }, t('quran.resume'))]]; });
  loadTimes();
  const moon = moonCard(R);
  const left = R.now ? diffDays(today, R.eid) : diffDays(today, R.start);
  return h('div', { class: 'page' }, pageHead(t('nav.ramadan'), `${num(R.year, { useGrouping: false })} · ${fmtDate(R.start, { day: 'numeric', month: 'long' })} – ${fmtDate(addDays(R.eid, -1), { day: 'numeric', month: 'long', year: 'numeric' })}`),
    moon, h('div', { class: 'grid g2' }, h('section', { class: 'card rose' }, h('p', { class: 'eyebrow' }, t(R.now ? 'ram.toEid' : 'ram.toRamadan')), h('div', { class: 'display num', style: { fontSize: '3.4rem', lineHeight: 1.1, margin: '6px 0 16px' } }, t('ram.daysN', { n: left })), times), day, h('section', { class: 'card' }, cardTitle(t('ram.calendar')), grid), h('section', { class: 'card' }, cardTitle(t('common.statistics')), st), h('section', { class: 'card' }, cardTitle(t('ram.duas')), paused() ? pausedNote() : h('div', { class: 'rows' }, DUAS_.map(getDua).map((d) => duaRow(d))))));
}
