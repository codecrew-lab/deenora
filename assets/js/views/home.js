// Home: what is next, and the way back to what was being done.
import { h, icon, clear } from '../core/dom.js';
import { t, num } from '../core/i18n.js';
import { state, PRAYERS } from '../core/store.js';
import { todayKey, fmtDate, fmtHijri, zoned, fmtCountdown } from '../core/time.js';
import { loader } from '../core/ui.js';
import { cardTitle, live } from '../core/widgets.js';
import * as M from '../services/metrics.js';
import * as Q from '../services/quran.js';
import * as H from '../services/hifz.js';
import { getSchedule } from '../services/prayer.js';
import { needCity, openCityDialog } from './onboarding.js';
import { timeStrip, sourceNote, polarNote } from './times.js';
import { setPrayer } from './salah.js';
import { setProgress } from './dhikr.js';
import { paused } from '../core/pause.js';
import { pausedCard } from './paused.js';

/** One tap records a prayer; tapping a recorded one opens the full tracker. */
const five = (k, after) => h('div', { class: 'five' }, PRAYERS.map((p) => { const s = state.prayers[k]?.[p]?.s; return h('button', { 'aria-label': `${t('prayer.' + p)}: ${t('status.' + (s || 'untracked'))}`, onclick: () => (s ? (location.hash = '#/salah') : setPrayer(k, p, 'done', after)) }, h('i', { class: 'pdot ' + (s || '') }), t('prayer.' + p)); }));

export async function render() {
  const k = todayKey(), hr = zoned().h, greet = hr < 4 ? 'night' : hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'; let id = 0, dead = false;
  const head = h('div', { class: 'page-head greet' }, h('div', {}, !paused() && h('p', { class: 'eyebrow' }, t('greet.salam')), h('h1', {}, state.profile.name ? t('greet.' + greet + '.name', { name: state.profile.name }) : t('greet.' + greet)), h('div', { class: 'dates' }, h('span', {}, icon('calendar', 'sm'), fmtDate(k)), !paused() && h('a', { href: '#/settings?open=nav.times' }, icon('moon', 'sm'), fmtHijri(k)), state.location && h('button', { class: 'hstack', style: { gap: '6px' }, onclick: () => openCityDialog(() => window.DEENORA.refreshAll()) }, icon('pin', 'sm'), state.location.name))));
  if (paused()) return h('div', { class: 'page narrow' }, head, pausedCard());
  await Q.meta();
  const next = h('section', { class: 'card hero-next full' }, loader());
  async function load() {
    clearInterval(id);
    if (!state.location) return next.replaceChildren(needCity(() => window.DEENORA.refreshAll()));
    try {
      const s = await getSchedule(); if (dead) return; if (!s.next) return next.replaceChildren(polarNote(s));
      const c = h('div', { class: 'count num', role: 'timer' }), tick = () => { const ms = s.next.at - Date.now(); if (ms <= 0) return load(); c.textContent = fmtCountdown(ms); }; tick(); id = setInterval(tick, 1000);
      next.replaceChildren(h('a', { class: 'top', href: '#/times', style: { color: 'inherit', textDecoration: 'none' } }, h('div', {}, h('p', { class: 'eyebrow' }, t('dash.next')), h('div', { class: 'name' }, t('prayer.' + s.next.key))), c), timeStrip(s), h('p', { class: 'faint', style: { fontSize: '0.76rem', marginTop: '10px' } }, sourceNote(s)));
    } catch { next.replaceChildren(h('div', { class: 'empty' }, icon('cloud'), h('p', {}, t('times.failed')), h('button', { class: 'btn', onclick: load }, t('common.retry')))); }
  }
  load();
  const l = state.quran.last, todo = H.today(k), open = todo.filter((x) => !x.done), link = (href, ic, a, b) => h('a', { class: 'linkrow', href }, icon(ic), h('span', { class: 'grow' }, h('b', {}, a), h('small', {}, b)), icon('chevR', 'sm'));
  const set = (s) => { const p = setProgress(s, k); return link('#/dhikr/' + s, s === 'morning' ? 'sunrise' : s === 'evening' ? 'moon' : 'salah', t('set2.' + s), p.done === p.total ? t('dhikr.setDone') : p.done ? t('dhikr.setPart', { a: p.done, b: p.total }) : t('dhikr.setN', { n: p.total })); };
  const sum = () => h('div', { class: 'sumline' }, [['#/salah', `${num(M.prayedOn(k))} / 5`, 'sum.prayers'], ['#/quran', num(M.quranOn(k)), 'sum.quran'], ['#/dhikr', num(M.dhikrOn(k)), 'sum.dhikr'], ['#/hifz', num(H.sessionsOn(k).length), 'sum.hifz']].map(([href, v, x]) => h('a', { href }, h('b', { class: 'num' }, v), h('small', {}, t(x)))));
  const day = live(() => [cardTitle(t('dash.summary')), sum()], 'section', { class: 'card full' });
  const today = live(() => [cardTitle(t('dash.todayPrayers'), h('a', { class: 'btn ghost sm', href: '#/salah' }, t('dash.openSalah'))), five(k, () => { today.refresh(); day.refresh(); }), h('p', { class: 'muted small', style: { marginTop: '12px' } }, t(M.prayedOn(k) === 5 ? 'dash.allPrayed' : 'dash.tapPrayer'))], 'section', { class: 'card' });
  const el = h('div', { class: 'page' }, head, h('div', { class: 'home' }, next, today, h('section', { class: 'card' }, cardTitle(t('nav.dhikr')), set('morning'), set('evening')),
    h('section', { class: 'card' }, cardTitle(t('nav.quran')), h('p', { class: 'display', style: { fontSize: '1.4rem' } }, l ? Q.surah(l.s).en : t('quran.start')), h('p', { class: 'muted small' }, l ? `${t('quran.atAyah', { a: l.a })} · ${t('mushaf.page', { n: Q.pageAt(Q.gid(l.s, l.a)) })}` : t('quran.startText')), h('div', { class: 'foot' }, h('a', { class: 'btn primary', href: l ? `#/quran/${l.s}?a=${l.a}` : '#/quran/1' }, t(l ? 'quran.resume' : 'quran.begin')))),
    h('section', { class: 'card' }, cardTitle(t('hifz.today')), todo.length ? [h('p', { class: 'display', style: { fontSize: '1.4rem' } }, open.length ? Q.label(...open[0].span) : t('hifz.allDone')), open.length ? h('p', { class: 'muted small' }, t('hifz.left', { n: open.length })) : null] : h('p', { class: 'muted' }, t(state.hifz.plans.length ? 'hifz.restToday' : 'hifz.homeNone')), h('div', { class: 'foot' }, h('a', { class: 'btn', href: open.length ? `#/hifz/work/${open[0].span.join('-')}/${open[0].plan.id}` : '#/hifz' }, t(open.length ? 'hifz.start' : 'hifz.openHifz')))), day));
  return { el, destroy: () => { dead = true; clearInterval(id); } };
}
