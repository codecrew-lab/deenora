// My Day: four independent areas and a timeline of the day. There is deliberately no combined score.
import { h, icon } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, PRAYERS } from '../core/store.js';
import { todayKey, addDays, fmtDate, fmtHijri, fmtHM } from '../core/time.js';
import { pageHead, live } from '../core/widgets.js';
import * as M from '../services/metrics.js';
import { getDay } from '../services/prayer.js';
import { metric, fivePrayers } from './dashboard.js';
import { timeOf, addWater, customWater } from './water.js';
import { exerciseForm, exName } from './exercise.js';
import { stepsForm } from './walking.js';
import { sleepForm } from './sleep.js';
import { moodPicker, journalForm } from './mood.js';
import { habitCheck } from './habits.js';
import { taskRow, taskForm } from './tasks.js';
import { sessionForm } from './reading.js';
import { routineTime } from './routines.js';
import { paused } from '../core/pause.js';
import { pausedNote } from './paused.js';

export async function render() {
  let k = todayKey(), times = null;
  const P = state.prefs, isToday = () => k === todayKey();
  const load = () => { times = null; body.refresh(); if (state.location) { const d = k; getDay(d).then((x) => { if (d === k) { times = x.times; body.refresh(); } }).catch(() => {}); } };
  const events = () => {
    const ev = [], add = (hm, ic, text, done, href) => ev.push({ hm, ic, text, done, href });
    if (!paused()) PRAYERS.forEach((p, i) => { const s = M.prayersOn(k)[i]; if (times?.[p] || s) add(times?.[p], 'salah', `${t('prayer.' + p)}${s ? ' · ' + t('status.' + s) : ''}`, !!s, 'salah'); });
    state.sleep.filter((e) => e.day === k).forEach((e) => add(e.wake.slice(11), 'moon', t('day.woke', { d: M.fmtDur(M.sleepMin(e)) }), true, 'sleep'));
    state.exercise.filter((e) => e.day === k).forEach((e) => add(timeOf(e), 'chart', `${exName(e)} · ${M.fmtDur(e.min)}`, true, 'exercise'));
    state.mood.filter((e) => e.day === k).forEach((e) => add(timeOf(e), 'heart', `${t('nav.mood')}: ${t('mood.' + e.mood)}`, true, 'mood'));
    state.journal.filter((e) => e.day === k).forEach((e) => add(timeOf(e), 'journal', t('journal.' + e.kind), true, 'mood'));
    state.sessions.filter((e) => e.day === k).forEach((e) => add(timeOf(e), 'book', `${t('kind.' + e.kind)} · ${M.fmtDur(e.min)}`, true, 'reading'));
    state.tasks.filter((x) => x.due === k && x.dueTime).forEach((x) => add(x.dueTime, 'edit', x.title, x.done, 'tasks'));
    state.routines.forEach((r) => { const hm = routineTime(r, times); if (hm && r.items.length) add(hm, 'clock', `${r.name} · ${num((r.log[k] || []).length)}/${num(r.items.length)}`, r.items.every((i) => r.log[k]?.includes(i.id)), 'routines'); });
    const by = {}; state.water.filter((e) => e.day === k).forEach((e) => { const p = part(timeOf(e)); (by[p] ||= { ml: 0, hm: timeOf(e) }).ml += e.ml; });
    Object.values(by).forEach((w) => add(w.hm, 'leaf', t('day.water', { a: M.fmtWater(w.ml) }), true, 'water'));
    return ev;
  };
  const part = (hm) => (!hm ? 'any' : hm < '12:00' ? 'morning' : hm < '17:00' ? 'afternoon' : 'evening');
  const body = live(() => {
    const r = () => body.refresh(), today = isToday(), hb = M.habitsOn(k), ev = events(), sl = M.sleepOn(k), ex = M.exerciseOn(k), ts = today ? M.tasksFor(k) : state.tasks.filter((x) => x.due === k && !x.done), rd = M.sessionsOn(k, 'reading'), st = M.sessionsOn(k, 'study');
    const area = (id, ic, sub, ...c) => h('section', { class: 'card' }, h('div', { class: 'area-head' }, h('span', { class: 'ic' }, icon(ic)), h('h2', {}, t('area.' + id)), sub && h('span', { class: 'badge' }, sub)), c);
    const btn = (label, fn) => h('button', { class: 'btn sm', onclick: fn }, icon('plus', 'sm'), label);
    const logged = [ex > 0, M.waterOn(k) > 0, M.stepsOn(k) > 0, sl != null].filter(Boolean).length;
    const parts = [!paused() && M.prayedOn(k) && t('sum.prayers', { n: M.prayedOn(k) }), !paused() && M.quranOn(k) && t('sum.quran', { n: M.quranOn(k) }), M.waterOn(k) && t('day.water', { a: M.fmtWater(M.waterOn(k)) }), ex && t('sum.moved', { d: M.fmtDur(ex) }), hb.done && t('sum.habits', { n: hb.done }), M.tasksDoneOn(k) && t('sum.tasks', { n: M.tasksDoneOn(k) })].filter(Boolean);
    return [h('div', { class: 'card rose', style: { marginBottom: '16px' } }, h('div', { class: 'hstack between', style: { flexWrap: 'nowrap' } }, h('button', { class: 'btn icon ghost', 'aria-label': t('common.prevDay'), onclick: () => { k = addDays(k, -1); load(); } }, icon('chevL', 'sm flip-rtl')), h('div', { style: { textAlign: 'center' } }, h('b', {}, today ? t('common.today') : fmtDate(k)), h('div', { class: 'faint', style: { fontSize: '0.8rem' } }, today ? `${fmtDate(k, { day: 'numeric', month: 'long' })}${paused() ? '' : ' · '}` : '', !paused() && fmtHijri(k))), h('button', { class: 'btn icon ghost', 'aria-label': t('common.nextDay'), disabled: today, onclick: () => { k = addDays(k, 1); load(); } }, icon('chevR', 'sm flip-rtl'))), h('p', { class: 'muted', style: { textAlign: 'center', marginTop: '10px' } }, parts.length ? t('day.summary', { list: parts.join(' · ') }) : t(today ? 'day.fresh' : 'day.noRecords'))),
      h('div', { class: 'grid g2' },
        area('spiritual', 'salah', paused() ? null : `${num(M.prayedOn(k))}/${num(5)}`, paused() ? pausedNote() : fivePrayers(k, r), !paused() && h('div', { style: { marginTop: '10px' } }, metric(t('nav.quran'), t('quran.goalLine', { a: M.quranOn(k), b: P.goals.quranAyahs }), M.quranOn(k) / P.goals.quranAyahs, '#/quran'), metric(t('nav.dhikr'), t('live.of', { a: num(M.dhikrOn(k)), b: num(P.goals.dhikr) }), M.dhikrOn(k) / P.goals.dhikr, '#/dhikr'))),
        area('physical', 'heart', logged ? t('day.logged', { n: logged }) : null, metric(t('nav.water'), t('live.of', { a: M.fmtWater(M.waterOn(k)), b: M.fmtWater(P.waterGoal) }), M.waterOn(k) / P.waterGoal, '#/water'), metric(t('nav.walking'), t('live.of', { a: num(M.stepsOn(k)), b: num(P.stepGoal) }), M.stepsOn(k) / P.stepGoal, '#/walking'), metric(t('nav.exercise'), M.fmtDur(ex), (ex * 7) / P.moveWeekGoal, '#/exercise'), metric(t('nav.sleep'), M.fmtDur(sl), (sl || 0) / (P.sleepGoal * 60), '#/sleep'), h('div', { class: 'hstack', style: { gap: '6px', marginTop: '10px' } }, today ? h('button', { class: 'btn sm', onclick: () => addWater(P.cupPresets[1], r) }, `+${M.fmtWater(P.cupPresets[1])}`) : btn(t('nav.water'), () => customWater(r)), btn(t('nav.exercise'), () => exerciseForm(null, r, k)), btn(t('nav.walking'), () => stepsForm(k, r)), btn(t('nav.sleep'), () => sleepForm(null, r)))),
        area('mental', 'sparkle', null, today ? moodPicker(r) : h('p', { class: 'muted' }, M.moodOn(k) == null ? t('common.noRecord') : t('mood.' + Math.round(M.moodOn(k)))), h('p', { class: 'muted', style: { margin: '12px 0', fontSize: '0.85rem' } }, t('day.entries', { n: M.journalOn(k) })), today && h('div', { class: 'hstack', style: { gap: '6px' } }, ['gratitude', 'journal', 'reflection'].map((x) => btn(t('journal.' + x), () => journalForm(null, r, x))))),
        area('productivity', 'target', hb.due.length ? t('day.habits', { a: hb.done, b: hb.due.length }) : null, metric(t('kind.reading'), M.fmtDur(rd), rd / P.readGoalMin, '#/reading'), metric(t('kind.study'), M.fmtDur(st), st / P.studyGoalMin, '#/reading'), hb.due.map((x) => h('div', { class: 'habit-top', style: { padding: '5px 0' } }, habitCheck(x, k, r), h('span', { style: { flex: 1, minWidth: 0 } }, x.name))), ts.slice(0, 5).map((x) => taskRow(x, r)), h('div', { class: 'hstack', style: { gap: '6px', marginTop: '10px' } }, btn(t('kind.task'), () => taskForm(null, r, k)), today && btn(t('kind.reading'), () => sessionForm('reading', null, r)), today && btn(t('kind.study'), () => sessionForm('study', null, r))))),
      h('section', { class: 'card', style: { marginTop: '16px' } }, h('div', { class: 'card-title' }, h('h2', {}, t('day.timeline'))), h('div', { class: 'daytl' }, [['morning', 'sunrise'], ['afternoon', 'sun'], ['evening', 'moon'], ['any', 'clock']].map(([p, ic]) => { const xs = ev.filter((e) => part(e.hm) === p).sort((a, b) => (a.hm || '').localeCompare(b.hm || '')); return p === 'any' && !xs.length ? null : h('div', { class: 'part' }, h('h3', {}, icon(ic, 'sm'), t('part.' + p)), h('div', { class: 'items' }, xs.length ? xs.map((e) => h('a', { class: 'tl-item' + (e.done ? ' done' : ''), href: '#/' + e.href, style: { color: 'inherit' } }, h('time', { class: 'num' }, e.hm ? fmtHM(e.hm) : ''), icon(e.ic), h('span', { class: 'grow' }, e.text), e.done && icon('check'))) : h('p', { class: 'faint', style: { fontSize: '0.85rem' } }, t('day.nothing')))); })))];
  });
  load();
  return h('div', { class: 'page' }, pageHead(t('nav.myday'), t('day.sub'), h('a', { class: 'btn', href: '#/insights' }, icon('chart', 'sm'), t('nav.insights'))), body);
}
