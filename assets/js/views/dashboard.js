// Home: a customisable set of cards. Hidden cards are not computed.
import { h, icon, ring, barLine } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, update, PRAYERS } from '../core/store.js';
import { todayKey, fmtDate, fmtHijri, zoned, fmtCountdown, weekday } from '../core/time.js';
import { modal, loader } from '../core/ui.js';
import { cardTitle, live, barChart, dowName, lastDays, switchEl } from '../core/widgets.js';
import * as M from '../services/metrics.js';
import { getSchedule } from '../services/prayer.js';
import { needCity } from './onboarding.js';
import { timeStrip, sourceNote, polarNote } from './times.js';
import { setPrayer } from './salah.js';
import { addWater } from './water.js';
import { moodPicker } from './mood.js';
import { habitCheck } from './habits.js';
import { taskRow, taskForm } from './tasks.js';
import { saveButton, typeBadge } from './duas.js';
import { duaArabic } from './duaarabic.js';
import { dailyDua } from '../data/duas.js';
import { brandMark } from '../core/dom.js';
import { widgetPaused, routePaused, openItems, paused } from '../core/pause.js';
import { pausedCard } from './paused.js';

export const metric = (label, value, p, href) => h('a', { class: 'metric', href, style: { color: 'inherit', textDecoration: 'none' } }, h('div', { class: 'grow' }, h('div', {}, h('span', {}, label), h('span', { class: 'num' }, value)), barLine(p)));
/** Tap cycles untracked → prayed; tapping a recorded prayer opens the full tracker. */
export const fivePrayers = (k, after) => h('div', { class: 'mini-five' }, PRAYERS.map((p) => { const s = state.prayers[k]?.[p]?.s; return h('button', { 'aria-label': `${t('prayer.' + p)}: ${t('status.' + (s || 'untracked'))}`, onclick: () => (s ? (location.hash = '#/salah') : setPrayer(k, p, 'done', after)) }, h('i', { class: 'pdot ' + (s || '') }), t('prayer.' + p)); }));
const more = (r) => h('a', { class: 'btn icon ghost sm', href: '#/' + r, 'aria-label': t('nav.' + r) }, icon('chevR', 'sm flip-rtl'));

export async function render() {
  const k = todayKey(), P = state.prefs, timers = [];
  let rerender = () => {};
  const C = {
    next: () => { const el = h('section', { class: 'card rose e2 w8' }, loader()); const load = async () => { if (!state.location) { el.replaceChildren(needCity(() => rerender())); return; } try { const s = await getSchedule(); if (!s.next) { el.replaceChildren(polarNote(s)); return; } const c = h('div', { class: 'count num', role: 'timer' }); const tk = () => { const ms = s.next.at - Date.now(); if (ms <= 0) { clearInterval(id); return load(); } c.textContent = fmtCountdown(ms); }; const id = setInterval(tk, 1000); timers.push(id); tk(); el.replaceChildren(h('div', { class: 'next-card', style: { minHeight: 0 } }, h('div', {}, h('p', { class: 'eyebrow' }, t('dash.next')), h('div', { class: 'name' }, t('prayer.' + s.next.key)), c), brandMark('arch-mini')), timeStrip(s), h('p', { class: 'faint', style: { fontSize: '0.75rem', marginTop: '10px' } }, sourceNote(s))); } catch { el.replaceChildren(h('div', { class: 'empty' }, icon('cloud'), h('p', {}, t('times.failed')), h('button', { class: 'btn', onclick: load }, t('common.retry')))); } }; load(); return el; },
    today: () => live(() => [cardTitle(t('dash.todayPrayers'), more('salah')), h('p', { class: 'display num', style: { fontSize: '2.2rem' } }, `${num(M.prayedOn(k))} / ${num(5)}`), h('p', { class: 'muted home-hint' }, t(M.prayedOn(k) === 5 ? 'dash.allPrayed' : 'dash.tapPrayer')), h('div', { class: 'home-foot' }, fivePrayers(k, function r() { this_.refresh(); }))], 'section', { class: 'card' }),
    lifestyle: () => h('section', { class: 'card' }, cardTitle(t('dash.lifestyle'), more('myday')), metric(t('nav.water'), M.fmtWater(M.waterOn(k)), M.waterOn(k) / P.waterGoal, '#/water'), metric(t('nav.walking'), num(M.stepsOn(k)), M.stepsOn(k) / P.stepGoal, '#/walking'), metric(t('kind.reading'), M.fmtDur(M.sessionsOn(k, 'reading')), M.sessionsOn(k, 'reading') / P.readGoalMin, '#/reading')),
    water: () => { const el = live(() => [cardTitle(t('nav.water'), more('water')), h('div', { class: 'hstack', style: { flexWrap: 'nowrap', marginBottom: '14px' } }, ring(M.waterOn(k) / P.waterGoal, num(M.waterOn(k) / P.waterGoal, { style: 'percent', maximumFractionDigits: 0 }), 76, 7), h('div', {}, h('b', { class: 'num' }, M.fmtWater(M.waterOn(k))), h('div', { class: 'muted' }, t('dash.ofGoal', { g: M.fmtWater(P.waterGoal) })))), h('div', { class: 'home-foot even' }, P.cupPresets.slice(0, 3).map((ml) => h('button', { class: 'btn sm', onclick: () => addWater(ml, el.refresh) }, `+${M.fmtWater(ml)}`)))], 'section', { class: 'card' }); return el; },
    move: () => { const w = M.sum(M.weekDays(k).map(M.exerciseOn)); return h('section', { class: 'card' }, cardTitle(t('nav.exercise'), more('exercise')), h('p', { class: 'display num', style: { fontSize: '2.2rem' } }, M.fmtDur(w)), h('p', { class: 'muted', style: { marginBottom: '12px' } }, t('dash.weekOf', { g: M.fmtDur(P.moveWeekGoal) })), barLine(w / P.moveWeekGoal)); },
    sleep: () => { const s = M.sleepOn(k); return h('section', { class: 'card' }, cardTitle(t('nav.sleep'), more('sleep')), h('p', { class: 'display num', style: { fontSize: '2.2rem' } }, M.fmtDur(s)), s == null ? h('a', { href: '#/sleep' }, t('sleep.add')) : h('p', { class: 'muted' }, t('sleep.goalLine', { g: M.fmtDur(P.sleepGoal * 60) }))); },
    mood: () => { const el = live(() => [cardTitle(t('mood.ask'), more('mood')), moodPicker(() => el.refresh())], 'section', { class: 'card' }); return el; },
    habits: () => { const el = live(() => { const { due, done } = M.habitsOn(k); return [cardTitle(t('nav.habits'), due.length ? h('span', { class: 'badge' }, `${num(done)}/${num(due.length)}`) : null, more('habits')), due.length ? due.slice(0, 4).map((x) => h('div', { class: 'habit-top', style: { padding: '6px 0' } }, habitCheck(x, k, () => el.refresh()), h('span', { style: { flex: 1, minWidth: 0 } }, x.name))) : h('p', { class: 'muted' }, t('habit.dashNone'))]; }, 'section', { class: 'card' }); return el; },
    tasks: () => { const el = live(() => { const xs = M.tasksFor(k); return [cardTitle(t('dash.tasks'), xs.length > 0 && h('button', { class: 'btn icon ghost sm', 'aria-label': t('task.new'), onclick: () => taskForm(null, () => el.refresh(), k) }, icon('plus', 'sm')), more('tasks')), xs.length ? xs.slice(0, 4).map((x) => taskRow(x, () => el.refresh())) : [h('p', { class: 'muted' }, t('task.noneToday')), h('div', { class: 'home-foot' }, h('button', { class: 'btn', onclick: () => taskForm(null, () => el.refresh(), k) }, icon('plus', 'sm'), t('dash.addTask')))]]; }, 'section', { class: 'card' }); return el; },
    goals: () => { const gs = openItems(state.goals).filter((g) => g.status === 'active'); return h('section', { class: 'card' }, cardTitle(t('nav.goals'), more('goals')), gs.length ? gs.slice(0, 3).map((g) => { const p = M.goalProgress(g); return metric(g.title, num(Math.min(1, p / g.target), { style: 'percent', maximumFractionDigits: 0 }), p / g.target, '#/goals'); }) : h('p', { class: 'muted' }, t('goal.none.active'))); },
    quran: () => { const l = state.quran.last, n = M.quranOn(k); return h('section', { class: 'card' }, cardTitle(t('nav.quran'), more('quran')), h('p', { class: 'muted', style: { marginBottom: '8px' } }, t('quran.goalLine', { a: n, b: P.goals.quranAyahs })), barLine(n / P.goals.quranAyahs), h('div', { class: 'home-foot' }, h('a', { class: 'btn', href: l ? `#/quran/${l.s}?a=${l.a}` : '#/quran/1' }, l ? t('live.resume', { s: l.name, a: l.a }) : t('quran.start')))); },
    dhikr: () => h('section', { class: 'card' }, cardTitle(t('nav.dhikr'), more('dhikr')), h('div', { class: 'hstack' }, ring(M.dhikrOn(k) / P.goals.dhikr, num(M.dhikrOn(k)), 76, 7), h('a', { class: 'btn', href: '#/dhikr' }, t('dhikr.open')))),
    dua: () => { const d = dailyDua(k); return h('section', { class: 'card w8 home-dua' }, cardTitle(t('dash.dua'), saveButton(d), more('duas')), h('h3', {}, h('a', { href: '#/dua/' + d.id }, d.ti)), duaArabic(d), h('p', { class: 'muted' }, d.en), h('div', { class: 'home-foot hstack' }, typeBadge(d), h('small', { class: 'faint' }, d.src))); },
    week: () => h('section', { class: 'card w6' }, cardTitle(t('dash.week')), barChart(lastDays(7).map((d) => ({ label: dowName(weekday(d)), value: M.prayersOn(d).some(Boolean) ? M.prayedOn(d) : null })), { label: t('dash.week'), height: 120 })),
    quick: () => h('section', { class: 'card w12' }, cardTitle(t('dash.quick')), h('div', { class: 'tiles' }, [['qibla', 'qibla'], ['duas', 'duas'], ['ramadan', 'moon'], ['learn', 'book'], ['routines', 'clock'], ['insights', 'chart']].filter(([r]) => !routePaused(r)).map(([r, ic]) => h('a', { class: 'tile', href: '#/' + r }, icon(ic), h('b', {}, t('nav.' + r)))))),
  };
  let this_;
  const build = (id) => { const el = C[id](); if (id === 'today') this_ = el; return el; };
  const grid = h('div', { class: 'dash' });
  rerender = () => { timers.splice(0).forEach(clearInterval); const show = P.dashboard.filter((x) => !P.hidden.includes(x)); grid.replaceChildren(...(paused() && show.some(widgetPaused) ? [pausedCard()] : []), ...show.filter((x) => !widgetPaused(x)).map(build)); };
  rerender();
  const customise = () => { const ul = live(() => P.dashboard.map((id, i) => {
    if (widgetPaused(id)) return null; const mv = (d) => { update((s) => { const a = s.prefs.dashboard; a.splice(i + d, 0, a.splice(i, 1)[0]); }); ul.refresh(); rerender(); }; const name = t('sec.' + id); return h('li', {}, h('span', { class: 'grow' }, name), h('button', { class: 'btn icon ghost sm', disabled: i === 0, 'aria-label': `${t('common.up')}: ${name}`, onclick: () => mv(-1) }, icon('up', 'sm')), h('button', { class: 'btn icon ghost sm', disabled: i === P.dashboard.length - 1, 'aria-label': `${t('common.down')}: ${name}`, onclick: () => mv(1) }, icon('down', 'sm')), switchEl(!P.hidden.includes(id), name, (on) => { update((s) => { s.prefs.hidden = s.prefs.hidden.filter((x) => x !== id); if (!on) s.prefs.hidden.push(id); }); rerender(); })); }), 'ul', { class: 'sortable' }); modal({ title: t('dash.customise'), body: ul }); };
  const hr = zoned().h, greet = hr < 4 ? 'night' : hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
  return { el: h('div', { class: 'page' }, h('div', { class: 'page-head greet' }, h('div', {}, !paused() && h('p', { class: 'eyebrow' }, t('greet.salam')), h('h1', {}, state.profile.name ? t('greet.' + greet + '.name', { name: state.profile.name }) : t('greet.' + greet)), h('div', { class: 'dates' }, h('span', {}, icon('calendar', 'sm'), fmtDate(k)), !paused() && h('span', {}, icon('moon', 'sm'), fmtHijri(k)), state.location && h('span', {}, icon('pin', 'sm'), state.location.name))), h('button', { class: 'btn home-custom', 'aria-label': t('dash.customise'), onclick: customise }, icon('grid', 'sm'), h('span', {}, t('dash.customise')))), grid), destroy: () => timers.forEach(clearInterval) };
}
